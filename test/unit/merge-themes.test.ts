import { describe, it, expect, vi } from 'vitest'
import { mergeColorThemes, normalizeColorThemes, overridesBrandColors } from '../../src/shared/utils/merge-themes'
import { buildResolvedTheme, findInvalidDefaultColor, getBaseThemeEntries } from '../../src/shared/utils/theme-config'
import type { JadeRuntimeThemeConfig } from '../../src/shared/utils/theme-config'
import { customizeTheme } from '../../src/setup/customize-theme'
import { loadTheme } from '../../src/shared/utils/load'
import { useThemeColors } from '../../src/runtime/composables/useThemeColors'
import type { ThemeDefinition, ThemeEntry } from '../../src/shared/types'

// `vue` isn't a direct dependency of the module (the consumer app provides
// it), so it can't be resolved here — `useThemeColors` only needs `computed`.
vi.mock('vue', () => ({
  computed: <T>(getter: () => T) => ({
    get value() {
      return getter()
    },
  }),
}))

// Overriding only the main colors of the built-in theme, as a consumer
// project would in `nuxt.config.ts` (`venixJade.color.themes`).
const overrides: Record<string, Partial<ThemeEntry>> = {
  venix: {
    dark: { primary: '#7CC544', secondary: '#4FB3A9' },
    light: { primary: '#3E8E1E', secondary: '#1F7A70' },
  },
}

const baseEntries = getBaseThemeEntries()
const baseVenix = baseEntries.venix as ThemeDefinition
const base = buildResolvedTheme()

describe('mergeColorThemes', () => {
  it('only replaces the keys the override sets, variant by variant', () => {
    const merged = mergeColorThemes(baseEntries, { venix: { dark: { primary: '#7CC544' } } })

    expect(merged.venix).toEqual({ ...baseVenix, dark: { ...baseVenix.dark, primary: '#7CC544' } })
  })

  it('ignores the flat format of 1.x: colors only count inside a variant', () => {
    const flat = { dark: true, primary: '#7CC544' } as never
    expect((mergeColorThemes(baseEntries, { venix: flat }).venix as ThemeDefinition).dark).toEqual(baseVenix.dark)
    expect(normalizeColorThemes(mergeColorThemes({}, { brand: flat }))).toEqual({ themes: {}, groups: { brand: { variants: {} } } })
  })

  it('does not mutate the base entries', () => {
    const snapshot = structuredClone(baseEntries)
    mergeColorThemes(baseEntries, overrides)

    expect(baseEntries).toEqual(snapshot)
  })
})

describe('normalizeColorThemes', () => {
  it('splits grouped themes into variants (`<theme>-<mode>` unless `id` is set)', () => {
    const { themes, groups } = normalizeColorThemes({
      brand: { translations: { 'en-US': 'Brand' }, light: { primary: '#ffffff' }, dark: { id: 'brand', primary: '#000000' } },
    })

    expect(themes).toEqual({
      'brand-light': { dark: false, primary: '#ffffff' },
      'brand': { dark: true, primary: '#000000' },
    })
    expect(groups.brand).toEqual({ translations: { 'en-US': 'Brand' }, variants: { light: 'brand-light', dark: 'brand' } })
  })

  it('names every built-in variant `<theme>-<mode>`, but for Venix', () => {
    const { system, venix, ...others } = base.colors.groups
    expect(system).toBeDefined()
    expect(Object.values(others).map(group => group.variants)).toEqual(Object.keys(others).map(name => ({ dark: `${name}-dark`, light: `${name}-light` })))
    expect(venix?.variants).toEqual({ dark: 'dark', light: 'light' })
  })

  it('gives every built-in theme both a light and a dark variant', () => {
    for (const name of ['venix', 'neutral', 'carnival', 'easter', 'valentines', 'christmas', 'halloween', 'highContrast', 'protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia', 'photophobia', 'dyslexia']) {
      expect(base.colors.groups[name]?.variants.light, name).toBeTruthy()
      expect(base.colors.groups[name]?.variants.dark, name).toBeTruthy()
    }
  })
})

describe('overridesBrandColors', () => {
  it('flags color changes to venix, in either variant', () => {
    expect(overridesBrandColors({ venix: { dark: { primary: '#000000' } } })).toBe(true)
    expect(overridesBrandColors({ venix: { light: { background: '#ffffff' } } })).toBe(true)
  })

  it('ignores names, icons, other themes and new themes', () => {
    expect(overridesBrandColors(undefined)).toBe(false)
    expect(overridesBrandColors({ venix: { translations: { 'en-US': 'Brand' }, icon: '⭐' } })).toBe(false)
    expect(overridesBrandColors({ christmas: { dark: { primary: '#000000' } } })).toBe(false)
    expect(overridesBrandColors({ venix: { dark: { menu: 'soft' } } })).toBe(false)
    expect(overridesBrandColors({ acme: { light: { primary: '#000000' }, dark: { primary: '#ffffff' } } })).toBe(false)
  })
})

describe('findInvalidDefaultColor', () => {
  const colorsFor = (defaultTheme: string, extra: Partial<JadeRuntimeThemeConfig> = {}) =>
    buildResolvedTheme({ defaultTheme, ...extra }).colors

  it('accepts a theme name, a variant id and system', () => {
    expect(findInvalidDefaultColor(colorsFor('venix'))).toBeNull()
    expect(findInvalidDefaultColor(colorsFor('dark'))).toBeNull()
    expect(findInvalidDefaultColor(colorsFor('light'))).toBeNull()
    expect(findInvalidDefaultColor(colorsFor('system'))).toBeNull()
    expect(findInvalidDefaultColor(colorsFor('christmas'))).toBeNull()
  })

  it('accepts a project theme', () => {
    const colorThemes = { acme: { light: { primary: '#111111' }, dark: { primary: '#eeeeee' } } }
    expect(findInvalidDefaultColor(colorsFor('acme', { colorThemes }))).toBeNull()
    expect(findInvalidDefaultColor(colorsFor('acme-dark', { colorThemes }))).toBeNull()
  })

  it('flags an unknown theme, listing the available ones', () => {
    const message = findInvalidDefaultColor(colorsFor('acme'))
    expect(message).toContain('`\'acme\'`')
    expect(message).toContain('`\'venix\'`')
    expect(message).not.toContain('`\'system\'`,')
  })

  it('flags a seasonal theme removed with `seasonal: false`', () => {
    expect(findInvalidDefaultColor(colorsFor('christmas', { seasonal: false }))).toContain('`\'christmas\'`')
  })
})

describe('buildResolvedTheme with `colorThemes` overrides', () => {
  it('keeps translations, icon and the other colors of an overridden built-in theme', () => {
    const resolved = buildResolvedTheme({ colorThemes: { venix: { dark: { primary: '#7CC544' } } } })
    const dark = resolved.colors.themes.dark!
    const baseDark = base.colors.themes.dark!

    expect(dark.primary).toBe('#7CC544')
    expect(dark.dark).toBe(true)
    expect(dark.secondary).toBe(baseDark.secondary)
    expect(dark.background).toBe(baseDark.background)
    expect(resolved.colors.groups.venix?.translations).toEqual(base.colors.groups.venix?.translations)
    expect(resolved.colors.groups.venix?.icon).toEqual(base.colors.groups.venix?.icon)
    expect(resolved.colors.themes.light).toEqual(base.colors.themes.light)
  })

  it('flags the project themes as custom, but not overrides of built-in ones', () => {
    const resolved = buildResolvedTheme({
      colorThemes: { ...overrides, brand: { light: { primary: '#123456' } } },
    })

    expect(resolved.colors.groups.brand?.custom).toBe(true)
    expect(resolved.colors.groups.venix?.custom).toBeUndefined()
    expect(resolved.colors.groups.system?.custom).toBeUndefined()
  })

  it('is unchanged when there are no overrides', () => {
    expect(buildResolvedTheme({})).toEqual(base)
    expect(buildResolvedTheme({ colorThemes: {} })).toEqual(base)
    expect(base.colors.themes).toEqual(loadTheme().colors.themes)
  })

  it('matches the build-time result (`customizeTheme`) theme by theme', () => {
    const buildTime = customizeTheme(loadTheme(), { color: { themes: overrides } })
    const runtime = buildResolvedTheme({ colorThemes: overrides })

    expect(runtime.colors.themes).toEqual(buildTime.colors.themes)
    expect(runtime.colors.groups).toEqual(buildTime.colors.groups)
  })
})

describe('color.seasonal: false', () => {
  const noSeasonal = buildResolvedTheme({ seasonal: false, accessibility: false, colorThemes: { feriado: { seasonal: true, dateRange: { start: '01-01', end: '12-31' }, dark: { primary: '#000001' } } } })

  it('removes every seasonal theme, built-in and custom, with its variants', () => {
    expect(Object.keys(noSeasonal.colors.groups)).toEqual(['system', 'venix', 'neutral'])
    expect(Object.keys(noSeasonal.colors.themes).sort()).toEqual(['dark', 'light', 'neutral-dark', 'neutral-light'])
  })

  it('matches the build-time result, so no CSS or Vuetify theme is generated for them', () => {
    const buildTime = customizeTheme(loadTheme(), { color: { seasonal: false, accessibility: false } })
    expect(buildTime.colors.groups).toEqual(buildResolvedTheme({ seasonal: false, accessibility: false }).colors.groups)
  })

  it('leaves "Automatic" out of the theme list', () => {
    const translate = (translations?: Record<string, string>, fallback = '') => translations?.['pt-BR'] ?? fallback
    expect(useThemeColors(noSeasonal, translate).themes.value.map(t => t.value)).toEqual(['venix', 'neutral'])
  })
})

describe('useJade().themes / modes', () => {
  const translate = (translations?: Record<string, string>, fallback = '') => translations?.['pt-BR'] ?? fallback

  it('lists the themes, "Automático" first, without separate light/dark entries', () => {
    const { themes } = useThemeColors(buildResolvedTheme({ colorThemes: overrides }), translate)

    expect(themes.value.map(t => t.value)).toEqual(['system', 'venix', 'neutral', 'carnival', 'easter', 'valentines', 'christmas', 'halloween', 'highContrast', 'protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia', 'photophobia', 'dyslexia'])
    expect(themes.value.map(t => t.name)).toEqual(['Automático', 'Venix', 'Neutro', 'Carnaval', 'Páscoa', 'Dia dos Namorados', 'Natal', 'Dia das Bruxas', 'Alto contraste', 'Protanopia', 'Deuteranopia', 'Tritanopia', 'Acromatopsia', 'Fotofobia', 'Dislexia'])
    expect(themes.value.every(t => !!t.icon)).toBe(true)
  })

  it('lists the modes with their icons', () => {
    const { modes } = useThemeColors(base, translate)

    expect(modes.value.map(m => [m.value, m.name])).toEqual([['system', 'Automático'], ['dark', 'Escuro'], ['light', 'Claro']])
    expect(modes.value.every(m => !!m.icon)).toBe(true)
  })
})

describe('tokens', () => {
  const light = { primary: '#FF0000', background: '#FAFAFA' }
  const dark = { primary: '#FF6B6B', background: '#0C0C0C' }

  it('deve levar `tokens: true` do tema para as duas variantes', () => {
    const { themes, groups } = normalizeColorThemes({ t: { tokens: true, light, dark } })
    expect(themes['t-light']).toMatchObject({ dark: false, tokens: true })
    expect(themes['t-dark']).toMatchObject({ dark: true, tokens: true })
    expect(groups.t!.tokens).toBe(true)
  })

  it('não deve acrescentar `tokens` a temas que não decidiram', () => {
    const { themes, groups } = normalizeColorThemes({ t: { light, dark } })
    expect(themes['t-light']).not.toHaveProperty('tokens')
    expect(groups.t).not.toHaveProperty('tokens')
  })

  it('deve guardar o `tokens: false` de quem recusou, para a opção `experimental` deixá-lo de fora', () => {
    const { themes } = normalizeColorThemes({ u: { tokens: false, light } })
    expect(themes['u-light']).toMatchObject({ tokens: false })
  })

  it('deve ativar `tokens` num tema existente por override, sem mexer nas cores', () => {
    const merged = mergeColorThemes({ t: { light, dark } }, { t: { tokens: true } })
    expect(merged.t).toMatchObject({ tokens: true, light, dark })
  })

  it('não deve contar `tokens` como cor do tema', () => {
    expect(overridesBrandColors({ venix: { tokens: true } })).toBe(false)
  })
})

describe('neutralTint', () => {
  const light = { primary: '#FF0000', background: '#FAFAFA' }
  const dark = { primary: '#FF6B6B', background: '#0C0C0C' }

  it('deve levar `neutralTint: false` do tema para as duas variantes, junto de `tokens`', () => {
    const { themes } = normalizeColorThemes({ t: { tokens: true, neutralTint: false, light, dark } })
    expect(themes['t-light']).toMatchObject({ tokens: true, neutralTint: false })
    expect(themes['t-dark']).toMatchObject({ tokens: true, neutralTint: false })
  })

  it('deve levar `neutralTint: \'vivid\'` do tema para as duas variantes, junto de `tokens`', () => {
    const { themes } = normalizeColorThemes({ t: { tokens: true, neutralTint: 'vivid', light, dark } })
    expect(themes['t-light']).toMatchObject({ tokens: true, neutralTint: 'vivid' })
    expect(themes['t-dark']).toMatchObject({ tokens: true, neutralTint: 'vivid' })
  })

  it('não deve acrescentar `neutralTint` quando o tema deixa o padrão', () => {
    const { themes } = normalizeColorThemes({ t: { tokens: true, light, dark } })
    expect(themes['t-light']).not.toHaveProperty('neutralTint')
  })

  it('deve manter um `neutralTint: true` explícito, que tira o bold padrão da variante clara', () => {
    const { themes } = normalizeColorThemes({ u: { tokens: true, neutralTint: true, light } })
    expect(themes['u-light']).toMatchObject({ neutralTint: true })
  })

  it('deve levar `neutralTint` também sem tokens, que o `experimental` pode ligar depois', () => {
    const { themes } = normalizeColorThemes({ t: { neutralTint: false, light, dark } })
    expect(themes['t-light']).toMatchObject({ neutralTint: false })
    expect(themes['t-light']).not.toHaveProperty('tokens')
  })

  it('deve deixar a variante ganhar do tema em `neutralTint` e `brandAreas`', () => {
    const { themes } = normalizeColorThemes({ t: { tokens: true, neutralTint: 'vivid', light, dark: { ...dark, neutralTint: false, brandAreas: true } } })
    expect(themes['t-light']).toMatchObject({ neutralTint: 'vivid' })
    expect(themes['t-light']).not.toHaveProperty('brandAreas')
    expect(themes['t-dark']).toMatchObject({ neutralTint: false, brandAreas: true })
  })

  it('deve aplicar `neutralTint` por override num tema existente', () => {
    const merged = mergeColorThemes({ t: { tokens: true, light, dark } }, { t: { neutralTint: false } })
    expect(merged.t).toMatchObject({ tokens: true, neutralTint: false, light, dark })
  })
})

describe('tokens com overrides', () => {
  const light = { primary: '#FF0000', background: '#FAFAFA' }
  const dark = { primary: '#FF6B6B', background: '#0C0C0C' }

  it('deve levar os overrides de `tokens` do tema para as duas variantes', () => {
    const tokens = { 'bg-subtle': 'neutral-3' }
    const { themes } = normalizeColorThemes({ t: { tokens, light, dark } })
    expect(themes['t-light']).toMatchObject({ tokens })
    expect(themes['t-dark']).toMatchObject({ tokens })
  })

  it('deve trocar os overrides por outros em vez de misturá-los', () => {
    const merged = mergeColorThemes({ t: { tokens: { 'bg-subtle': 'neutral-3' }, light, dark } }, { t: { tokens: { 'bg-muted': 'neutral-4' } } })
    expect((merged.t as { tokens: unknown }).tokens).toEqual({ 'bg-muted': 'neutral-4' })
  })
})
