import { describe, it, expect, vi, afterEach } from 'vitest'
import { createInitThemeOptions, renderInitThemeScript } from '../../src/runtime/scripts/theme-init'
import type { InitScriptSources } from '../../src/runtime/scripts/theme-init'
import { minifyInitScript } from '../../src/setup/init-script'
import { buildResolvedTheme } from '../../src/shared/utils/theme-config'
import { extractLocales } from '../../src/shared/utils/load'

// O script que vai em cada página é o minificado no setup do módulo: ele tem
// que fazer no `<html>` e nos cookies o mesmo que o original. Roda como o
// navegador o recebe, o que também pega um auxiliar que o minificador
// deixasse fora das funções.

const theme = buildResolvedTheme({ colorThemes: { semData: { dark: { primary: '#123456' } } } })
const options = createInitThemeOptions(false, 'primary', true, {
  forced: '', enabled: true, fallback: 'en-US', cookie: 'i18n_redirected', available: extractLocales(theme), base: '/',
})
const minified = await minifyInitScript()

function run(cookie: string, prefersDark: boolean, sources?: InitScriptSources) {
  const attributes: Record<string, string> = {}
  const classes: string[] = []
  const written: string[] = []
  const metas: Array<Record<string, string>> = []
  const document = {
    get cookie() { return cookie },
    set cookie(value: string) { written.push(value) },
    documentElement: {
      classList: { add: (name: string) => classes.push(name) },
      setAttribute: (name: string, value: string) => { attributes[name] = value },
    },
    createElement: () => {
      const meta: Record<string, string> = {}
      const setAttribute = (name: string, value: string) => {
        meta[name] = value
      }
      return { meta, setAttribute }
    },
    head: { appendChild: (element: { meta: Record<string, string> }) => metas.push(element.meta) },
  }
  const window: Record<string, unknown> = { matchMedia: (query: string) => ({ matches: query.includes('contrast') ? false : prefersDark }) }

  new Function('window', 'document', 'localStorage', 'location', 'navigator', renderInitThemeScript(theme, options, sources))(
    window, document, undefined, { pathname: '/' }, { language: 'pt-BR' },
  )
  return { attributes, classes, written, metas, initial: window.__VENIX_INITIAL_THEME__ }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('script anti-flash minificado', () => {
  it('é menor que o original', () => {
    const original = renderInitThemeScript(theme, options)
    const small = renderInitThemeScript(theme, options, minified)
    expect(small.length).toBeLessThan(original.length * 0.75)
  })

  it('não usa sintaxe mais nova que ES2019 nem fecha o <script>', () => {
    const code = minified.init + minified.resolver
    expect(code).not.toMatch(/\?\?|\?\.(?!\d)/)
    expect(code).not.toContain('</script')
  })

  const cookies = [
    '',
    'venix-theme-preference=system; venix-theme-mode=system',
    'venix-theme-preference=venix; venix-theme-mode=light',
    'venix-theme-preference=semData; venix-theme-mode=dark',
    'venix-theme-preference=natal; venix-theme-mode=system; venix-scrollbar=off; venix-cursor=off; venix-font=off',
    'venix-theme-preference=dark',
    'venix-theme-preference=inexistente; venix-theme-mode=roxo; i18n_redirected=en',
  ]

  it.each(['2026-02-15', '2026-04-05', '2026-06-12', '2026-10-31', '2026-12-25'])('faz o mesmo que o original em %s', (date) => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(`${date}T12:00:00`))
    for (const cookie of cookies) {
      for (const prefersDark of [true, false]) {
        const original = run(cookie, prefersDark)
        expect(original.initial).toBeTruthy()
        expect(run(cookie, prefersDark, minified)).toEqual(original)
      }
    }
  })
})
