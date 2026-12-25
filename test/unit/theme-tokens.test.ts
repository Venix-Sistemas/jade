import { describe, it, expect } from 'vitest'
import { customizeTheme } from '../../src/setup/customize-theme'
import { buildVuetifyThemes } from '../../src/setup/register-vuetify'
import { processTheme } from '../../src/shared/css'
import { collectTokens, findTokenContrastIssues, findTokenOverrideIssues, generateTokens } from '../../src/shared/css/tokens'
import { loadTheme } from '../../src/shared/utils/load'
import { chromaOf } from '../../src/shared/utils/oklab'
import type { ModuleOptions } from '../../src/module'
import type { ColorOptions } from '../../src/shared/types'
import { defaultColorOptions, findColorOptionIssues } from '../../src/setup/color-options'
import { resolveFeatureOption } from '../../src/shared/utils/options'

// Todo tema tem os tokens semânticos, os do projeto também.

const base = loadTheme()
const customize = (options: ModuleOptions = {}) => customizeTheme(base, options)
const BUILT_IN = [...['highContrast', 'protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia', 'photophobia', 'dyslexia'].flatMap(name => [`${name}-light`, `${name}-dark`]), 'light', 'dark', 'neutral-light', 'neutral-dark', 'carnival-light', 'carnival-dark', 'easter-light', 'easter-dark', 'valentines-light', 'valentines-dark', 'christmas-light', 'christmas-dark', 'halloween-light', 'halloween-dark']
const OWN = { light: { primary: '#1D4ED8', background: '#FFFFFF' } }

describe('tokens em todos os temas', () => {
  const theme = customize()

  it('deve escrever os tokens, sem as variáveis de cor da 1.x', () => {
    const rule = processTheme(theme).match(/:root\[data-jade-theme='dark'\] \{([^}]*)\}/)?.[1]
    expect(rule).toContain('--jade-fill-primary: #FF6B6B')
    expect(rule).toContain('--jade-text-primary:')
    expect(rule).toContain('--jade-bg-subtle:')
    expect(processTheme(theme)).not.toMatch(/--jade-(?:primary|secondary|accent|error|info|success|warning|background\d?)\b/)
  })

  it('deve levar os tokens ao runtime config', () => {
    expect(Object.keys(collectTokens(theme.colors.themes)).sort()).toEqual([...BUILT_IN].sort())
  })

  it('não deve gerar nenhum aviso de contraste nos temas embutidos (AA)', () => {
    expect(findTokenContrastIssues(theme.colors.themes, 'AA')).toEqual([])
    expect(findTokenOverrideIssues(theme.colors.themes)).toEqual([])
  })

  it('deve manter a página e os cartões do Venix escuro cinzas', () => {
    const tokens = Object.fromEntries(generateTokens(theme.colors.themes.dark!))
    for (const name of ['bg', 'bg-subtle', 'bg-muted']) expect(chromaOf(tokens[name]!), name).toBeLessThan(0.002)
  })

  it.each(['neutral-light', 'neutral-dark'])('deve manter o tema %s sem nenhuma cor nos neutros e no primary', (id) => {
    const tokens = generateTokens(theme.colors.themes[id]!)
    const gray = tokens.filter(([name]) => /^(?:bg|text|border|neutral|fill-primary|on-primary)(?:-|$)/.test(name) && !/secondary|accent|error|info|success|warning/.test(name))

    expect(gray.length).toBeGreaterThan(10)
    for (const [name, value] of gray) expect(chromaOf(value), name).toBeLessThan(0.002)
  })

  it('deve dar o tom do vermelho às superfícies do Venix claro', () => {
    const tokens = Object.fromEntries(generateTokens(theme.colors.themes.light!))
    expect(chromaOf(tokens['bg-subtle']!)).toBeGreaterThan(0.01)
    expect(chromaOf(tokens['bg-muted']!)).toBeGreaterThan(0.01)
  })

  it('deve dar o escopo bold às variantes claras e não às escuras', () => {
    const scopes = [...processTheme(theme).matchAll(/:root\[data-jade-theme='([^']+)'\] \[data-jade-surface='bold'\] \{/g)].map(match => match[1])
    // as de acessibilidade ficam sem o painel na cor da marca, que apagaria a diferença entre os estados
    expect(scopes.sort()).toEqual(BUILT_IN.filter(id => theme.colors.themes[id]!.dark === false && !/^(?:highContrast|protanopia|deuteranopia|tritanopia|achromatopsia|photophobia|dyslexia)-/.test(id)).sort())
  })

  it('não deve alterar o tema base nem a cópia de outra chamada', () => {
    customize({ color: { themes: { own: OWN } } })
    expect(customize().colors.themes['own-light']).toBeUndefined()
  })
})

describe('temas do projeto', () => {
  it('têm os tokens sem pedir, e o Vuetify recebe as superfícies deles', () => {
    const { colors } = customize({ color: { themes: { own: OWN } } })
    expect(collectTokens(colors.themes)['own-light']!['bg-subtle']).toBeDefined()
    expect(buildVuetifyThemes(colors)['own-light']?.colors['on-surface']).toBeDefined()
  })

  it('o texto sobre as cores no Vuetify é o dos tokens, preto ou branco', () => {
    const vuetify = buildVuetifyThemes(customize().colors)
    expect(vuetify.light?.colors['on-primary']).toBe('#FFFFFF')
    expect(vuetify.dark?.colors['on-primary']).toBe('#000000')
  })

  it('o aviso de contraste é só dos temas em que o projeto mexeu', () => {
    const issues = (color: ColorOptions['themes']) => {
      const option = { contrast: 'AAA' as const, themes: color }
      const theme = customize({ color: option })
      return findColorOptionIssues(option, resolveFeatureOption(option, defaultColorOptions(theme)), theme).filter(message => message.includes('WCAG AAA'))
    }
    expect(issues({})).toEqual([])
    expect(issues({ mid: { light: { primary: '#808080', background: '#FFFFFF' } } }).every(message => message.includes('`mid-light`'))).toBe(true)
    expect(issues({ mid: { light: { primary: '#808080', background: '#FFFFFF' } } })).not.toEqual([])
  })
})
