import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { Nuxt } from '@nuxt/schema'
import { needsRuntimeTokens, readsTokens } from '../../src/setup/runtime-tokens'

describe('readsTokens', () => {
  it.each([
    'const { theme, tokens } = useJade()',
    'const {\n  tokens: jadeTokens,\n} = useVenixTheme()',
    'const { tokens: { current } } = useJade()',
    'const { tokens } = useMyWrapper()',
    'useJade().tokens.current.value',
    '<p>{{ jade?.tokens.all }}</p>',
    'jade[\'tokens\']',
  ])('deve reconhecer a leitura: %s', (source) => {
    expect(readsTokens(source)).toBe(true)
  })

  it.each([
    'const { theme, mode } = useJade()',
    'export const themes = { brand: { tokens: true } }',
    '<p>Design tokens</p>',
    '<style>.card .tokens { color: red }</style>',
    // Tirar o bloco não pode juntar o que está em volta dele
    'useJade().to<style>.a { color: red }</style>kens',
  ])('não deve confundir com leitura: %s', (source) => {
    expect(readsTokens(source)).toBe(false)
  })
})

describe('needsRuntimeTokens', () => {
  const roots: string[] = []
  afterEach(() => roots.splice(0).forEach(root => rmSync(root, { recursive: true, force: true })))

  /** Um app com os arquivos dados, e o mínimo do Nuxt que a função lê. */
  const app = (files: Record<string, string>, dev = false) => {
    const root = mkdtempSync(join(tmpdir(), 'jade-tokens-'))
    roots.push(root)
    for (const [path, source] of Object.entries(files)) {
      mkdirSync(dirname(join(root, path)), { recursive: true })
      writeFileSync(join(root, path), source)
    }
    return { options: { dev, _layers: [{ config: { rootDir: root, srcDir: join(root, 'app') } }] } } as unknown as Nuxt
  }
  const READ = 'const { tokens } = useJade()'

  it('deve mandar quando algum arquivo do app lê os tokens', () => {
    expect(needsRuntimeTokens(app({ 'app/components/Chart.vue': READ }), 'auto')).toBe(true)
    // `server` só é ignorada no topo: mais fundo é um nome de pasta comum
    expect(needsRuntimeTokens(app({ 'app/components/server/Chart.vue': READ }), 'auto')).toBe(true)
  })

  it('não deve mandar sem leitura no app', () => {
    const nuxt = app({
      'app/app.vue': '<template><JadeThemeSwitcher /></template>',
      'nuxt.config.ts': 'export default { venixJade: { color: { themes: { a: { tokens: true } } } } }; useJade',
      'node_modules/pkg/index.js': READ,
      '.output/server/index.mjs': READ,
      'test/app.test.ts': READ,
    })
    expect(needsRuntimeTokens(nuxt, 'auto')).toBe(false)
  })

  it('deve mandar sempre em desenvolvimento, e obedecer a opção', () => {
    expect(needsRuntimeTokens(app({}, true), 'auto')).toBe(true)
    expect(needsRuntimeTokens(app({}), true)).toBe(true)
    expect(needsRuntimeTokens(app({ 'app/app.vue': READ }, true), false)).toBe(false)
  })
})
