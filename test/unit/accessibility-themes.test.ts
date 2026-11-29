import { describe, it, expect } from 'vitest'
import { customizeTheme } from '../../src/setup/customize-theme'
import { processTheme } from '../../src/shared/css'
import { checkTokenContrast, findTokenContrastIssues, findTokenOverrideIssues, generateTokens } from '../../src/shared/css/tokens'
import { generateBoldSurface } from '../../src/shared/css/bold'
import { generateMenuSurface } from '../../src/shared/css/menu'
import { renderInitThemeScript, createInitThemeOptions } from '../../src/runtime/scripts/theme-init'
import { contrastRatio } from '../../src/shared/utils/contrast'
import { loadTheme } from '../../src/shared/utils/load'
import { buildResolvedTheme } from '../../src/shared/utils/theme-config'
import { getDefaultSelection, normalizeThemeSelection } from '../../src/shared/utils/theme-resolve'
import { chromaOf } from '../../src/shared/utils/oklab'

const ACCESSIBILITY = ['highContrast', 'protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia', 'photophobia', 'dyslexia']
const STATUS = ['error', 'success', 'warning', 'info'] as const
const theme = customizeTheme(loadTheme(), {})
const colors = theme.colors
const variantsOf = (name: string) => Object.entries(colors.groups[name]!.variants) as Array<[string, string]>

// Simulação de Machado et al. (2009), severidade total, em RGB linear. Na
// acromatopsia só resta a luminância.
const LUMINANCE = [0.2126, 0.7152, 0.0722]
const VISION: Record<string, number[][]> = {
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
  tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]],
  achromatopsia: [LUMINANCE, LUMINANCE, LUMINANCE],
}

/** A cor em OKLab como `vision` a enxerga. */
function seen(hex: string, vision: string): number[] {
  const linear = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const [r, g, b] = VISION[vision]!.map(row => Math.min(1, Math.max(0, row.reduce((sum, k, i) => sum + k * linear[i]!, 0)))) as [number, number, number]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}

const distance = (a: string, b: string, vision: string) =>
  Math.hypot(...seen(a, vision).map((x, i) => x - seen(b, vision)[i]!)) * 100

describe('temas de acessibilidade', () => {
  it('deve trazer os sete, cada um em claro e escuro, marcados como acessibilidade', () => {
    expect(Object.keys(colors.groups).filter(name => colors.groups[name]!.accessibility)).toEqual(ACCESSIBILITY)
    for (const name of ACCESSIBILITY) expect(variantsOf(name).map(([mode]) => mode).sort(), name).toEqual(['dark', 'light'])
  })

  it('não deve gerar aviso de contraste nem de token', () => {
    const own = Object.fromEntries(ACCESSIBILITY.flatMap(name => variantsOf(name).map(([, id]) => [id, colors.themes[id]!])))
    expect(findTokenContrastIssues(own, 'AA')).toEqual([])
    expect(findTokenOverrideIssues(own)).toEqual([])
  })

  describe.each(Object.keys(VISION))('%s', (name) => {
    it.each(['dark', 'light'] as const)('deve manter os estados distintos entre si e visíveis na página (%s)', (mode) => {
      const variant = colors.themes[colors.groups[name]!.variants[mode]!]!
      // Sem matiz, só a claridade separa: a distância possível é menor
      const min = name === 'achromatopsia' ? 11 : 20
      for (const [i, a] of STATUS.entries()) {
        expect(contrastRatio(variant[a]!, variant.background!), a).toBeGreaterThanOrEqual(3)
        for (const b of STATUS.slice(i + 1)) expect(distance(variant[a]!, variant[b]!, name), `${a} × ${b}`).toBeGreaterThan(min)
      }
    })
  })

  it('deve manter a acromatopsia sem nenhum matiz', () => {
    for (const [, id] of variantsOf('achromatopsia')) {
      for (const [name, value] of generateTokens(colors.themes[id]!)) expect(chromaOf(value), `${id} ${name}`).toBeLessThan(0.002)
    }
  })

  it.each(['photophobia', 'dyslexia'])('não deve usar branco nem preto puros na página e no texto (%s)', (name) => {
    for (const [, id] of variantsOf(name)) {
      const tokens = Object.fromEntries(generateTokens(colors.themes[id]!))
      for (const color of [tokens.bg!, tokens['bg-subtle']!, tokens.text!]) {
        expect(['#FFFFFF', '#000000'], `${id} ${color}`).not.toContain(color.toUpperCase())
      }
    }
  })

  it('deve manter a página clara da fotofobia bem menos luminosa que a branca', () => {
    const { background } = colors.themes[colors.groups.photophobia!.variants.light!]!
    // Contraste com o preto: 21 numa página branca
    expect(contrastRatio(background!, '#000000')).toBeLessThan(15)
  })

  it.each(['dark', 'light'] as const)('deve levar o alto contraste a AAA mesmo com o projeto em AA (%s)', (mode) => {
    const variant = colors.themes[colors.groups.highContrast!.variants[mode]!]!
    for (const tokens of [generateTokens(variant, 'AA'), generateBoldSurface(variant, 'AA')?.tokens ?? [], generateMenuSurface(variant, 'AA')?.tokens ?? []]) {
      expect(checkTokenContrast(tokens, 'AAA')).toEqual([])
    }
    const tokens = Object.fromEntries(generateTokens(variant))
    expect(contrastRatio(tokens.border!, tokens.bg!)).toBeGreaterThanOrEqual(7)
  })

  it('deve gerar o CSS das variantes', () => {
    const css = processTheme(theme)
    for (const name of ACCESSIBILITY) {
      for (const [, id] of variantsOf(name)) expect(css).toContain(`:root[data-jade-theme='${id}']`)
    }
  })

  it('deve sair por inteiro com `color.accessibility: false`', () => {
    const off = customizeTheme(loadTheme(), { color: { accessibility: false } }).colors
    for (const name of ACCESSIBILITY) expect(off.groups[name], name).toBeUndefined()
    expect(off.groups).toEqual(buildResolvedTheme({ accessibility: false }).colors.groups)
    expect(normalizeThemeSelection(undefined, undefined, off, true).theme).toBe('venix')
  })
})

describe('alto contraste automático', () => {
  it('deve valer só para quem nunca escolheu um tema', () => {
    expect(normalizeThemeSelection(undefined, undefined, colors, true).theme).toBe('highContrast')
    expect(normalizeThemeSelection(undefined, 'light', colors, true)).toEqual({ theme: 'highContrast', mode: 'light' })
    expect(normalizeThemeSelection('venix', undefined, colors, true).theme).toBe('venix')
    expect(normalizeThemeSelection('system', undefined, colors, true).theme).toBe('system')
    expect(normalizeThemeSelection(undefined, undefined, colors, false).theme).toBe(getDefaultSelection(colors).theme)
  })

  const run = (prefersContrast: boolean, cookie = '') => {
    const written: string[] = []
    const attributes: Record<string, string> = {}
    const document = {
      get cookie() { return cookie },
      set cookie(value: string) { written.push(value.split('=')[0]!) },
      documentElement: { classList: { add: () => {} }, setAttribute: (name: string, value: string) => { attributes[name] = value } },
    }
    const window = { matchMedia: (query: string) => ({ matches: query.includes('contrast') ? prefersContrast : true }) }
    new Function('window', 'document', 'localStorage', renderInitThemeScript(theme, createInitThemeOptions(false)))(window, document, undefined)
    return { applied: attributes['data-jade-theme'], written }
  }

  it('deve aplicar o tema antes da primeira pintura, sem salvá-lo como escolha', () => {
    const { applied, written } = run(true)
    expect(applied).toBe('highContrast-dark')
    expect(written).not.toContain('venix-theme-preference')
  })

  it('deve respeitar o tema salvo', () => {
    expect(run(true, 'venix-theme-preference=venix').applied).toBe('dark')
    expect(run(false).applied).toBe('dark')
  })
})
