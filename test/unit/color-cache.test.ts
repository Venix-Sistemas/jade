import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, it, expect, vi } from 'vitest'
import type { ContrastLevel } from '../../src/shared/types'

const engine = vi.hoisted(() => ({ scales: 0 }))

// Conta as escalas que o motor precisa calcular: nenhuma quando tudo vem do cache
vi.mock('@adobe/leonardo-contrast-colors', async (importOriginal) => {
  const original = await importOriginal<typeof import('@adobe/leonardo-contrast-colors')>()
  return {
    ...original,
    createScale: (options: never) => {
      engine.scales++
      return original.createScale(options)
    },
  }
})

const folders: string[] = []
function app(): string {
  const folder = mkdtempSync(join(tmpdir(), 'jade-cache-'))
  folders.push(folder)
  return folder
}
const cacheFile = (root: string) => join(root, 'node_modules/.cache/jade/colors.json')

/** Um início do zero: módulos recarregados, sem nada em memória. */
async function start(root?: string, versions?: string) {
  vi.resetModules()
  engine.scales = 0
  const { openColorCache } = await import('../../src/setup/color-cache')
  const { processTheme } = await import('../../src/shared/css')
  const { collectTokens } = await import('../../src/shared/css/tokens')
  const { buildVuetifyThemes } = await import('../../src/shared/vuetify')
  const { colorTheme } = await import('./helpers/color-theme')

  const cache = root === undefined ? undefined : openColorCache(root, versions)
  const output = ([['AA', true], ['AAA', false]] as Array<[ContrastLevel, boolean]>).map(([contrast, highContrast]) => {
    const theme = colorTheme(contrast, highContrast)
    return {
      css: processTheme(theme),
      tokens: collectTokens(theme.colors.themes, contrast),
      vuetify: buildVuetifyThemes(theme.colors),
    }
  })
  cache?.save()
  return { output, scales: engine.scales }
}

describe('cache das cores em disco', () => {
  let uncached: Awaited<ReturnType<typeof start>>
  /** Um app com o cache já escrito. */
  let warm: string
  let written: string

  beforeAll(async () => {
    uncached = await start()
    warm = app()
    await start(warm)
    written = readFileSync(cacheFile(warm), 'utf8')
  })
  beforeEach(() => writeFileSync(cacheFile(warm), written))
  afterAll(() => folders.forEach(folder => rmSync(folder, { recursive: true, force: true })))

  it('deve gerar o mesmo CSS e os mesmos tokens com e sem cache', async () => {
    const root = app()
    const first = await start(root)
    expect(first.output).toEqual(uncached.output)
    expect(first.scales).toBeGreaterThan(0)

    const second = await start(root)
    expect(second.output).toEqual(uncached.output)
    expect(second.scales).toBe(0)
  })

  it('não deve regravar o arquivo quando nada novo foi calculado', async () => {
    const marked = `${written}\n`
    writeFileSync(cacheFile(warm), marked)
    await start(warm)
    expect(readFileSync(cacheFile(warm), 'utf8')).toBe(marked)
  })

  const entriesOf = (content: string) => JSON.parse(content) as { versions: string, checksum: string, entries: Array<[string, string]> }
  const broken: Array<[string, (content: string) => string]> = [
    ['vazio', () => ''],
    ['cortado no meio', content => content.slice(0, content.length / 2)],
    ['que não é JSON', () => '\u0000\u0001 nada'],
    ['com outro formato', () => '{"entries": 3}'],
    ['nulo', () => 'null'],
    ['com uma cor trocada', (content) => {
      const file = entriesOf(content)
      file.entries[0]![1] = '#123456'
      return JSON.stringify(file)
    }],
  ]

  it.each(broken)('deve recalcular e regravar um arquivo %s', async (_, damage) => {
    writeFileSync(cacheFile(warm), damage(written))
    const result = await start(warm)
    expect(result.output).toEqual(uncached.output)
    expect(result.scales).toBeGreaterThan(0)
    expect(entriesOf(readFileSync(cacheFile(warm), 'utf8'))).toEqual(entriesOf(written))
  })

  it('deve ignorar o cache de outras versões', async () => {
    const result = await start(warm, 'outras versões')
    expect(result.output).toEqual(uncached.output)
    expect(result.scales).toBeGreaterThan(0)
    expect(entriesOf(readFileSync(cacheFile(warm), 'utf8')).versions).toBe('outras versões')
  })

  it('não deve quebrar quando a pasta do cache não pode ser criada', async () => {
    const root = app()
    // Um arquivo no lugar da pasta
    writeFileSync(join(root, 'node_modules'), '')
    const result = await start(root)
    expect(result.output).toEqual(uncached.output)
  })

  it('não deve quebrar nem deixar temporário quando o arquivo não pode ser substituído', async () => {
    const root = app()
    // Uma pasta no lugar do arquivo: não lê nem renomeia por cima
    mkdirSync(join(cacheFile(root), 'ocupado'), { recursive: true })
    const result = await start(root)
    expect(result.output).toEqual(uncached.output)
    expect(readdirSync(dirname(cacheFile(root)))).toEqual(['colors.json'])
  })

  it('deve identificar as versões do módulo e das bibliotecas de cor', async () => {
    const { colorCacheVersions } = await import('../../src/setup/color-cache')
    const own = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string, dependencies: Record<string, string> }
    expect(JSON.parse(colorCacheVersions()!)).toMatchObject({
      jade: own.version,
      leonardo: own.dependencies['@adobe/leonardo-contrast-colors'],
      chroma: expect.stringMatching(/^\d+\.\d+\.\d+/),
    })
    expect(existsSync(cacheFile(warm))).toBe(true)
  })
})
