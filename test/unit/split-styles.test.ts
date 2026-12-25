import { afterEach, describe, expect, it, vi } from 'vitest'
import { processTheme, generateDeferredCSS } from '../../src/shared/css'
import { createInitThemeOptions, renderInitThemeScript } from '../../src/runtime/scripts/theme-init'
import { customizeTheme } from '../../src/setup/customize-theme'
import { criticalThemes, themeFiles } from '../../src/setup/split-styles'
import { loadTheme } from '../../src/shared/utils/load'
import { buildResolvedTheme } from '../../src/shared/utils/theme-config'
import { pendingThemeStyles, themeStylesHref } from '../../src/shared/utils/theme-styles'

const defaults = { defaultColor: 'dark', themes: {}, seasonal: true, accessibility: true }
const theme = customizeTheme(loadTheme(), { color: true, cursor: true, typography: true })
const ids = (css: string) => new Set([...css.matchAll(/:root\[data-jade-theme='([^']+)'\]/g)].map(match => match[1]!))

describe('criticalThemes', () => {
  it('deve ser o claro e o escuro do tema padrão', () => {
    expect(criticalThemes(defaults).sort()).toEqual(['dark', 'light'])
    expect(criticalThemes({ ...defaults, defaultColor: 'system' }).sort()).toEqual(['dark', 'light'])
  })

  it('deve seguir o `defaultColor` do projeto', () => {
    const themes = { oceano: { translations: { 'en-US': 'Ocean' }, light: { primary: '#0B6E8A' }, dark: { primary: '#4FC3D9' } } }
    expect(criticalThemes({ ...defaults, themes, defaultColor: 'oceano' }).sort()).toEqual(['oceano-dark', 'oceano-light'])
  })
})

describe('themeFiles', () => {
  const critical = criticalThemes(defaults)
  const files = themeFiles(theme, critical)

  it('deve dar um arquivo a cada tema menos o padrão, com os dois modos', () => {
    expect(files.has('venix')).toBe(false)
    expect(files.get('christmas')!.sort()).toEqual(['christmas-dark', 'christmas-light'])
  })

  it('deve manter no principal um tema cujo nome não serve de arquivo', () => {
    const variants = { dark: 'x' }
    const groups = { 'a/b': { variants }, 'Mar': { variants }, 'mar': { variants } }
    expect(themeFiles({ colors: { groups } } as never, []).size).toBe(0)
  })

  it('deve ter cada variante em exatamente um arquivo', () => {
    const split = [...files.values()].flat()
    const main = processTheme(theme, id => !split.includes(id))
    expect([...ids(main)].sort()).toEqual([...critical].sort())
    const all = [...files.values()].flatMap(variants => [...ids(generateDeferredCSS(theme, id => variants.includes(id)))])
    expect([...ids(main), ...all].sort()).toEqual([...ids(processTheme(theme))].sort())
  })

  it('deve levar junto o cursor desenhado, sem as regras que são de todos', () => {
    const christmas = generateDeferredCSS(theme, id => files.get('christmas')!.includes(id))
    expect(christmas.match(/data:image\/svg\+xml/g)!.length).toBeGreaterThan(0)
    expect(christmas).not.toContain('data-jade-cursor')
    expect(christmas).not.toContain('@font-face')
    expect(processTheme(theme, id => critical.includes(id))).toContain('data-jade-cursor=\'off\'')
  })
})

describe('themeStylesHref', () => {
  const styles = { path: '/_jade/themes/abc/', critical: [] }

  it('deve ficar sob `app.baseURL`, ou `app.cdnURL` quando há', () => {
    expect(themeStylesHref(styles)).toBe(styles.path)
    expect(themeStylesHref(styles, { baseURL: '/site/' })).toBe(`/site${styles.path}`)
    expect(themeStylesHref(styles, { baseURL: '/site/', cdnURL: 'https://cdn.exemplo.com/' })).toBe(`https://cdn.exemplo.com${styles.path}`)
  })
})

describe('script do <head> com o CSS dividido', () => {
  const resolved = buildResolvedTheme({ defaultTheme: 'dark', colorThemes: {} })
  const options = createInitThemeOptions(false, null, null, { href: '/themes/', critical: ['dark', 'light'] })

  /** Roda o script com um documento falso e devolve o que ele escreveu na página e o `<link>` que achou depois. */
  const run = (cookie: string) => {
    const written: string[] = []
    const attributes: string[] = []
    const link: { onerror?: () => void, setAttribute: (name: string) => void } = { setAttribute: name => attributes.push(name) }
    const document = {
      cookie,
      write: (html: string) => written.push(html),
      querySelector: () => link,
      documentElement: { classList: { add: () => {} }, setAttribute: () => {} },
    }
    new Function('window', 'document', 'localStorage', renderInitThemeScript(resolved, options))({ matchMedia: () => ({ matches: false }) }, document, undefined)
    return { written, link, attributes }
  }

  it('não deve pedir arquivo nenhum para quem está no tema padrão', () => {
    expect(run('venix-theme-preference=venix; venix-theme-mode=light').written).toEqual([])
  })

  it('deve bloquear a tela até chegar o arquivo do tema escolhido, e só dele', () => {
    const { written } = run('venix-theme-preference=highContrast; venix-theme-mode=dark')
    expect(written).toHaveLength(1)
    expect(written[0]).toContain('<link rel="stylesheet" href="/themes/highContrast.css" data-jade-styles="highContrast">')
  })

  it('deve marcar o arquivo que falhar sem atributo de evento, que um CSP rigoroso bloqueia', () => {
    const { written, link, attributes } = run('venix-theme-preference=highContrast; venix-theme-mode=dark')
    expect(written[0]).not.toMatch(/\son\w+=/)
    link.onerror!()
    expect(attributes).toEqual(['data-jade-styles-failed'])
  })
})

describe('pendingThemeStyles', () => {
  const styles = { path: '/themes/', critical: ['dark', 'light'] }
  const groups = { christmas: { variants: { dark: 'christmas', light: 'christmas-light' } } }
  const pending = (id: string) => pendingThemeStyles(styles, '/themes/', id, groups)

  /** O mínimo do DOM que a função usa: um `<head>` com no máximo um `<link>`. */
  const dom = () => {
    const head: Array<Record<string, unknown>> = []
    vi.stubGlobal('document', {
      querySelector: () => head[0] ?? null,
      createElement: () => {
        const attributes = new Set<string>()
        const link: Record<string, unknown> = {
          sheet: null,
          setAttribute: (name: string) => attributes.add(name),
          hasAttribute: (name: string) => attributes.has(name),
          addEventListener: () => {},
          remove: () => head.splice(head.indexOf(link), 1),
        }
        return link
      },
      head: { prepend: (link: Record<string, unknown>) => head.unshift(link) },
    })
    return head
  }
  afterEach(() => vi.unstubAllGlobals())

  it('não deve pedir nada para um tema do CSS principal', () => {
    const head = dom()
    expect(pending('light')).toBeNull()
    expect(head).toEqual([])
  })

  it('deve pedir o arquivo do tema e esperar até ele chegar, para os dois modos', () => {
    const head = dom()
    expect(pending('christmas-light')).toBe(head[0])
    expect(head[0]!.href).toBe('/themes/christmas.css')
    head[0]!.sheet = {}
    expect(pending('christmas')).toBeNull()
    expect(head).toHaveLength(1)
  })

  it('deve pedir de novo um arquivo que falhou', () => {
    const head = dom()
    const first = pending('christmas') as unknown as Record<string, (name: string) => void>
    first.setAttribute!('data-jade-styles-failed')
    expect(pending('christmas')).not.toBe(first)
    expect(head).toHaveLength(1)
  })
})
