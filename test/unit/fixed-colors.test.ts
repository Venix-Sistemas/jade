import { describe, it, expect } from 'vitest'
import { normalizeFixedColors } from '../../src/shared/utils/fixed-colors'
import { fixedTokenName, parseFixedToken } from '../../src/shared/token-names'
import { generateFixedSteps } from '../../src/shared/utils/scale'
import { collectFixedTokens, fixedAreasOf, generateFixedCss, generateFixedTokens } from '../../src/shared/css/fixed'
import { generateThemeVars } from '../../src/shared/css/colors'
import { processTheme } from '../../src/shared/css'
import { contrastRatio } from '../../src/shared/utils/contrast'
import { normalizeColorThemes } from '../../src/shared/utils/merge-themes'
import { renderThemeTypes } from '../../src/shared/utils/theme-types'
import { loadTheme } from '../../src/shared/utils/load'
import { customizeTheme } from '../../src/setup/customize-theme'
import { jadeUnoPreset } from '../../src/shared/unocss-preset'
import { auditCode } from '../../src/shared/audit/code'
import builtIn from '../../src/shared/theme.json'
import type { ContrastLevel, ThemeColors } from '../../src/shared/types'

/** As in a game: from the plain one to the rarest. White and gray are the hard ones on a light page. */
const RARITY = {
  common: '#F6F8FF',
  uncommon: '#75FF9D',
  rare: '#60CDFF',
  epic: '#CA89FF',
  legendary: '#FFCE64',
  mythic: '#FF323C',
}
const FIXED = Object.fromEntries(Object.entries(RARITY).map(([name, hex]) => [`rarity-${name}`, hex]))

const DARK_PAGE: [string, string, string] = ['#0F0F0F', '#191919', '#232323']
const WHITE_PAGE: [string, string, string] = ['#FFFFFF', '#F7F7F7', '#EFEFEF']
const TEXT_MIN: Record<ContrastLevel, number> = { AA: 4.5, AAA: 7 }

const BUILT_IN = Object.entries(normalizeColorThemes(builtIn.colors.themes as never).themes)
  .filter((entry): entry is [string, ThemeColors] => typeof entry[1] === 'object' && entry[1] !== null && 'dark' in entry[1])

describe('color.fixed: a opção', () => {
  it('achata os grupos e completa o hex', () => {
    const { colors, issues } = normalizeFixedColors({ rarity: { common: '#fff', rare: '#2196f3' }, gold: '#D4AF37' })
    expect(colors).toEqual({ 'rarity-common': '#FFFFFF', 'rarity-rare': '#2196F3', 'gold': '#D4AF37' })
    expect(issues).toEqual([])
  })

  it('deixa de fora nomes fora do padrão, cores que não são hex opaco e nomes repetidos, cada um com um aviso', () => {
    const { colors, issues } = normalizeFixedColors({
      'Rarity': { common: '#FFF' },
      'tier': { Top: '#000', two: 'red', three: '#00000080' },
      'rarity': { common: '#FFF' },
      'rarity-common': '#000',
    })
    expect(colors).toEqual({ 'rarity-common': '#FFFFFF' })
    expect(issues).toHaveLength(5)
    expect(issues.join('\n')).toMatch(/color\.fixed\.Rarity/)
    expect(issues.join('\n')).toMatch(/color\.fixed\.tier\.Top/)
    expect(issues.join('\n')).toMatch(/`red`/)
    expect(issues.join('\n')).toMatch(/#00000080/)
    expect(issues.join('\n')).toMatch(/like another fixed color/)
  })

  it('sem a opção, nada', () => {
    expect(normalizeFixedColors(undefined)).toEqual({ colors: {}, issues: [] })
  })

  it('nomeia os tokens e os reconhece', () => {
    expect(fixedTokenName('fill', 'rarity-rare')).toBe('fixed-rarity-rare')
    expect(fixedTokenName('text', 'rarity-rare')).toBe('text-fixed-rarity-rare')
    expect(parseFixedToken('on-fixed-gold')).toEqual({ kind: 'on', name: 'gold' })
    expect(parseFixedToken('border-fixed-tier-2')).toEqual({ kind: 'border', name: 'tier-2' })
    expect(parseFixedToken('text-primary')).toBeNull()
  })
})

describe('color.fixed: as cores', () => {
  it('a cor como foi dada nunca muda', () => {
    for (const hex of Object.values(RARITY)) {
      expect(generateFixedSteps(hex, DARK_PAGE).fill).toBe(hex)
      expect(generateFixedSteps(hex, WHITE_PAGE).fill).toBe(hex)
    }
  })

  it('numa página escura onde já passa, o texto e o contorno são a própria cor', () => {
    for (const hex of Object.values(RARITY)) {
      const steps = generateFixedSteps(hex, DARK_PAGE, 'AA', '#EDEDED')
      expect(steps.border).toBe(hex)
      if (hex !== RARITY.mythic) expect(steps.text).toBe(hex)
    }
  })

  it('o mítico, 4.32:1 sobre bg-muted, sobe só até passar', () => {
    const { text } = generateFixedSteps(RARITY.mythic, DARK_PAGE, 'AA', '#EDEDED')
    expect(contrastRatio(RARITY.mythic, DARK_PAGE[2])).toBeLessThan(4.5)
    expect(contrastRatio(text, DARK_PAGE[2])).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(text, DARK_PAGE[2])).toBeLessThan(4.8)
  })

  it('onde não passa, só o necessário: o comum branco vira um tom legível numa página branca', () => {
    const steps = generateFixedSteps(RARITY.common, WHITE_PAGE, 'AA', '#1A1A1A')
    expect(steps.text).not.toBe(RARITY.common)
    for (const surface of [...WHITE_PAGE, steps.bg]) expect(contrastRatio(steps.text, surface)).toBeGreaterThanOrEqual(4.5)
    // Not much farther than needed: the art color is still the one shown
    expect(contrastRatio(steps.text, WHITE_PAGE[0])).toBeLessThan(6)
    for (const surface of WHITE_PAGE.slice(0, 2)) expect(contrastRatio(steps.border, surface)).toBeGreaterThanOrEqual(3)
  })

  it('o texto sobre a cor é o preto ou o branco que mais contrasta', () => {
    expect(generateFixedSteps(RARITY.common, DARK_PAGE).on).toBe('#000000')
    expect(generateFixedSteps('#1A237E', DARK_PAGE).on).toBe('#FFFFFF')
  })

  it.each(['AA', 'AAA'] as const)('em %s, o texto alcança o nível e o fundo suave guarda o texto da área', (level) => {
    for (const page of [DARK_PAGE, WHITE_PAGE]) {
      const text = page === DARK_PAGE ? '#F0F0F0' : '#111111'
      for (const hex of Object.values(RARITY)) {
        const steps = generateFixedSteps(hex, page, level, text)
        for (const surface of [...page, steps.bg]) expect(contrastRatio(steps.text, surface)).toBeGreaterThanOrEqual(TEXT_MIN[level])
        expect(contrastRatio(text, steps.bg)).toBeGreaterThanOrEqual(TEXT_MIN[level])
      }
    }
  })
})

describe('color.fixed: em todos os temas', () => {
  it.each(BUILT_IN)('%s: na página, no painel bold e no menu, cada par alcança o nível', (_id, colors) => {
    for (const level of ['AA', 'AAA'] as const) {
      for (const { kind, area } of fixedAreasOf(colors, level)) {
        const tokens = new Map(generateFixedTokens(FIXED, area, level))
        for (const name of Object.keys(FIXED)) {
          const where = `${kind} ${level} ${name}`
          const text = tokens.get(`text-fixed-${name}`)!
          const bg = tokens.get(`bg-fixed-${name}`)!
          for (const surface of [...area.surfaces, bg]) expect(contrastRatio(text, surface), where).toBeGreaterThanOrEqual(TEXT_MIN[level])
          if (area.text) expect(contrastRatio(area.text, bg), where).toBeGreaterThanOrEqual(TEXT_MIN[level])
          for (const surface of area.surfaces.slice(0, 2)) expect(contrastRatio(tokens.get(`border-fixed-${name}`)!, surface), where).toBeGreaterThanOrEqual(3)
          expect(contrastRatio(tokens.get(`on-fixed-${name}`)!, tokens.get(`fixed-${name}`)!), where).toBeGreaterThanOrEqual(4.5)
          expect(tokens.get(`fixed-${name}`), where).toBe(FIXED[name])
        }
      }
    }
  })
})

describe('color.fixed: o CSS', () => {
  const LIGHT: ThemeColors = { dark: false, tokens: true, primary: '#1565C0', background: '#F5F8FC' }
  const DARK: ThemeColors = { dark: true, tokens: true, primary: '#64B5F6', background: '#0B1420' }

  it('sem cores fixas, nada muda', () => {
    expect(generateFixedCss('light', LIGHT, undefined)).toEqual({ vars: '', css: '' })
    expect(generateThemeVars('light', LIGHT)).toBe(generateThemeVars('light', LIGHT, undefined, false, { fixed: {} }))
  })

  it('na página, no bloco do tema; no painel bold e no menu, em blocos deles', () => {
    const css = generateThemeVars('acme-light', LIGHT, 'AA', false, { fixed: FIXED })
    const page = css.slice(css.indexOf(':root[data-jade-theme=\'acme-light\'] {'), css.indexOf('}'))
    expect(page).toContain('--jade-fixed-rarity-rare: #60CDFF;')
    expect(page).toContain('--jade-text-fixed-rarity-rare:')
    expect(css).toContain(':root[data-jade-theme=\'acme-light\'] [data-jade-surface=\'bold\'] {\n  --jade-fixed-rarity-common')
    expect(css).toContain(':root[data-jade-theme=\'acme-light\'] [data-jade-surface=\'menu\'] {\n  --jade-fixed-rarity-common')
  })

  it('num tema sem os tokens semânticos, só a página, sobre os fundos que o tema escreve', () => {
    const plain: ThemeColors = { dark: true, primary: '#FFC7C7', background: '#0F0F0F', background2: '#191919', background3: '#232323' }
    const { vars, css } = generateFixedCss('plain', plain, FIXED)
    expect(vars).toContain('--jade-text-fixed-rarity-common: #F6F8FF;')
    expect(css).toBe('')
  })

  it('com highContrast, os valores AAA que mudam, em prefers-contrast: more', () => {
    const { css } = generateFixedCss('light', { ...LIGHT, neutralTint: true }, FIXED, 'AA', true)
    expect(css).toContain('@media (prefers-contrast: more) {\n  :root[data-jade-theme=\'light\'] {\n    --jade-text-fixed-rarity-')
  })

  it('o tema com contrast AAA já sai em AAA', () => {
    const tokens = collectFixedTokens({ dark: { ...DARK, contrast: 'AAA' } }, FIXED).dark!
    expect(contrastRatio(tokens['text-fixed-rarity-mythic']!, '#0B1420')).toBeGreaterThanOrEqual(7)
  })

  it('pela configuração do módulo, em todo tema', () => {
    const theme = customizeTheme(loadTheme(), { color: { fixed: { rarity: RARITY } } })
    expect(theme.colors.fixed).toEqual(FIXED)
    const css = processTheme(theme)
    for (const id of Object.keys(theme.colors.themes).filter(id => id !== 'system')) {
      expect(css, id).toMatch(new RegExp(`:root\\[data-jade-theme='${id}'\\] \\{[^}]*--jade-fixed-rarity-rare: #60CDFF;`))
    }
    expect(renderThemeTypes(theme.colors)).toContain('fixed: "rarity-common" | "rarity-uncommon" | "rarity-rare" | "rarity-epic" | "rarity-legendary" | "rarity-mythic"')
  })

  it('os valores de cada variante, para useJade().tokens', () => {
    const collected = collectFixedTokens({ light: LIGHT, dark: DARK }, FIXED)
    expect(Object.keys(collected)).toEqual(['light', 'dark'])
    expect(collected.dark!['fixed-rarity-epic']).toBe('#CA89FF')
    expect(collected.light!['on-fixed-rarity-epic']).toBe('#000000')
    expect(collectFixedTokens({ light: LIGHT }, undefined)).toEqual({})
  })
})

describe('color.fixed: UnoCSS', () => {
  it('uma classe por token de cada cor fixa', () => {
    const rules = Object.fromEntries(jadeUnoPreset({ fixed: { rarity: { rare: '#60CDFF' } } }).rules)
    expect(rules['jade-fixed-rarity-rare']).toEqual({ 'background-color': 'var(--jade-fixed-rarity-rare)' })
    expect(rules['jade-on-fixed-rarity-rare']).toEqual({ color: 'var(--jade-on-fixed-rarity-rare)' })
    expect(rules['jade-text-fixed-rarity-rare']).toEqual({ color: 'var(--jade-text-fixed-rarity-rare)' })
    expect(rules['jade-bg-fixed-rarity-rare']).toEqual({ 'background-color': 'var(--jade-bg-fixed-rarity-rare)' })
    expect(rules['jade-border-fixed-rarity-rare']).toEqual({ 'border-color': 'var(--jade-border-fixed-rarity-rare)' })
    expect(Object.keys(rules).some(name => name.includes('fixed'))).toBe(true)
    expect(Object.keys(Object.fromEntries(jadeUnoPreset().rules)).some(name => name.includes('fixed'))).toBe(false)
  })
})

describe('color.fixed: o audit', () => {
  const audit = (content: string, fixed?: string[], path = 'a.css') => auditCode([{ path, content }], { fixed })

  it('aceita os tokens das cores fixas, de qualquer nome quando não os conhece', () => {
    expect(audit('.a { color: var(--jade-text-fixed-rarity-rare); border-color: var(--jade-border-fixed-rarity-rare); }')).toEqual([])
  })

  it('com os nomes do projeto, acusa um que não existe e sugere o mais próximo', () => {
    const [finding] = audit('.a { color: var(--jade-text-fixed-rarity-rar); }', ['rarity-rare', 'rarity-epic'])
    expect(finding).toMatchObject({ rule: 'unknown-var' })
    expect(finding!.message).toContain('--jade-text-fixed-rarity-rare')
  })

  it('a cor como foi dada não é cor de texto: indica text-fixed', () => {
    const [finding] = audit('.a { color: var(--jade-fixed-rarity-rare); }')
    expect(finding).toMatchObject({ rule: 'brand-text' })
    expect(finding!.message).toContain('--jade-text-fixed-rarity-rare')
  })

  it('sobre a cor fixa, só o on-fixed dela', () => {
    expect(audit('.a { background: var(--jade-fixed-rarity-rare); color: var(--jade-on-fixed-rarity-rare); }')).toEqual([])
    const [wrong] = audit('.a { background: var(--jade-fixed-rarity-rare); color: var(--jade-text); }')
    expect(wrong).toMatchObject({ rule: 'on-mismatch' })
    expect(wrong!.message).toContain('--jade-on-fixed-rarity-rare')
    const [other] = audit('.a { background: var(--jade-bg-subtle); color: var(--jade-on-fixed-rarity-rare); }')
    expect(other).toMatchObject({ rule: 'on-mismatch' })
    expect(other!.message).toContain('var(--jade-fixed-rarity-rare)')
  })

  it('as classes do UnoCSS', () => {
    expect(audit('<div class="jade-bg-fixed-rarity-rare jade-text-fixed-rarity-rare"></div>', ['rarity-rare'], 'a.vue')).toEqual([])
    expect(audit('<div class="jade-text-fixed-rarity-gold"></div>', ['rarity-rare'], 'a.vue')).toMatchObject([{ rule: 'unknown-var' }])
  })
})
