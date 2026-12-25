import { describe, it, expect } from 'vitest'
import { findUnknownKeys } from '../../src/shared/utils/options'
import { customizeTheme } from '../../src/setup/customize-theme'
import { createInitThemeOptions } from '../../src/runtime/scripts/theme-init'
import { processTheme } from '../../src/shared/css'
import { loadTheme } from '../../src/shared/utils/load'
import { COOKIE_CONSENT_STORAGE_KEY, THEME_MODE_COOKIE, THEME_PREFERENCE_COOKIE, THEME_RESOLVED_COOKIE, themeClass } from '../../src/shared/constants'
import type { ModuleOptions } from '../../src/module'

const css = (options: ModuleOptions = {}) => processTheme(customizeTheme(loadTheme(), { cursor: true, scrollbar: true, typography: true, ...options }))

// Os nomes até a 1.5, que outros pacotes também usam: nenhum pode voltar à página
const OLD = [/--color-/, /--cursor-/, /--font-family-base/, /--font-size-base/, /data-theme/, /data-venix-/, /'\/fonts\//, /'\/images\//]

describe('nomes', () => {
  it('não deve escrever nenhum nome antigo no CSS', () => {
    const output = css()
    expect(output).toContain(':root[data-jade-theme=\'dark\']')
    for (const name of OLD) expect(output).not.toMatch(name)
  })

  it('deve pôr no <html> só o atributo e a classe com o prefixo', () => {
    expect(themeClass('halloween')).toBe('jade-theme-halloween')
    expect(createInitThemeOptions(true).attributes.theme).toBe('data-jade-theme')
  })

  // Mudar um destes faria cada visitante perder o tema ou o consentimento salvo
  it('nunca deve mudar os cookies nem a chave do consentimento', () => {
    expect([THEME_PREFERENCE_COOKIE, THEME_MODE_COOKIE, THEME_RESOLVED_COOKIE, COOKIE_CONSENT_STORAGE_KEY])
      .toEqual(['venix-theme-preference', 'venix-theme-mode', 'venix-theme-resolved', 'venix-cookie-consent'])
  })
})

describe('opções removidas', () => {
  it('deve dizer o que usar no lugar', () => {
    const [removed, unknown] = findUnknownKeys('cursor', { cursors: {}, themd: true, enabled: true }, ['enabled', 'themed'], { cursors: 'Use `defaultCursors`.' })
    expect(removed).toBe('`cursor.cursors` was removed in 2.0, so it is ignored. Use `defaultCursors`.')
    expect(unknown).toContain('`cursor.themd` is not an option')
  })
})

describe('vuetify0', () => {
  const output = css({ vuetify0: true })
  const block = (selector: string) => output.slice(output.indexOf(selector)).split('\n}')[0]!

  it('deve apontar as variáveis do Vuetify0 para os tokens em cada tema', () => {
    const light = block(':root[data-jade-theme=\'light\'] {')
    expect(light).toContain('--v0-primary: var(--jade-fill-primary);')
    expect(light).toContain('--v0-on-primary: var(--jade-on-primary);')
    expect(light).toContain('--v0-surface: var(--jade-bg-subtle);')
  })

  it('deve declará-las de novo no painel bold, para lerem as cores dele', () => {
    expect(block(':root[data-jade-theme=\'light\'] [data-jade-surface=\'bold\'] {')).toContain('--v0-primary: var(--jade-fill-primary);')
  })

  it('deve usar as cores do tema, com preto ou branco por cima, sem tokens', () => {
    const flat = css({ vuetify0: true, color: { themes: { own: { tokens: false, light: { primary: '#0B3D91', background: '#FFFFFF' } } } } })
    const own = flat.slice(flat.indexOf(':root[data-jade-theme=\'own-light\']')).split('\n}')[0]!
    expect(own).toContain('--v0-primary: var(--jade-primary);')
    expect(own).toContain('--v0-on-primary: #FFFFFF;')
    expect(own).toContain('--v0-on-background: #000000;')
    expect(own).toContain('--v0-surface: var(--jade-background);')
  })

  it('deve dar a mão de arrastar aos sliders, só com a opção', () => {
    expect(output).toContain('[role="slider"]')
    expect(css()).not.toContain('[role="slider"]')
    expect(css()).not.toContain('--v0-')
  })
})
