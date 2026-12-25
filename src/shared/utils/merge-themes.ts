// src/shared/utils/merge-themes.ts
import type { ThemeColors, ThemeDefinition, ThemeEntry, ThemeMode, ThemePalette, ThemeVariant, ResolvedThemeGroup } from '../types'
import { COLOR_PROPERTIES, THEME_MODES } from '../constants'
import { plainBackground, toneBackground } from './background-tone'
import { didYouMean } from './options'
import { currentThemeName } from './theme-resolve'

const META_PROPERTIES = ['seasonal', 'accessibility', 'prefersContrast', 'contrast', 'dateRange', 'localeDateRanges', 'translations', 'icon', 'tokens', 'neutralTint', 'brandAreas', 'borders', 'menu', 'backgroundTone'] as const

/**
 * The options of a theme that take one of a few values, and those values.
 * Anything else is ignored, and reported at build time by `findThemeConfigIssues`.
 */
const CHOICES = {
  neutralTint: [true, false, 'vivid', 'gray'],
  brandAreas: [true, false],
  borders: ['default', 'soft'],
  menu: ['plain', 'faint', 'soft', 'bold'],
  backgroundTone: ['theme', 'neutral', 'brand'],
} as const satisfies { [Name in keyof ThemeVariant]?: ReadonlyArray<ThemeVariant[Name]> }

type Choice = keyof typeof CHOICES

const isChoice = (name: Choice, value: unknown): boolean => (CHOICES[name] as readonly unknown[]).includes(value)

/** With at least one `light`/`dark` variant. An entry with only metadata (`translations`, `icon`…) has none. */
export function isThemeDefinition(entry: Partial<ThemeEntry> | undefined): boolean {
  if (!entry) return false
  return THEME_MODES.some(mode => typeof entry[mode] === 'object')
}

function pickMeta(entry: Partial<ThemeEntry>): Partial<ThemeDefinition> {
  const meta: Partial<ThemeDefinition> = {}
  for (const key of META_PROPERTIES) {
    if (entry[key] !== undefined) (meta as Record<string, unknown>)[key] = entry[key]
  }
  return meta
}

function pickPalette(variant: ThemeVariant): ThemePalette {
  const palette: ThemePalette = {}
  for (const key of COLOR_PROPERTIES) {
    const value = variant[key]
    if (value !== undefined) palette[key] = value
  }
  return palette
}

/**
 * How the neutrals of a variant come out, its own choices winning over the
 * theme's: the `neutralTint` its tokens take, if one is set, and whether the
 * `background` it writes turns gray. `neutralTint: 'gray'` is both at once:
 * `false`, over a gray `background`. With them, its `brandAreas`, if set.
 */
function neutralsOf(entry: Partial<ThemeEntry>, variant?: ThemeVariant): { neutralTint?: boolean | 'vivid', brandAreas?: boolean, grayBackground: boolean } {
  const tint = variant?.neutralTint ?? entry.neutralTint
  return {
    brandAreas: [variant?.brandAreas, entry.brandAreas].find(value => typeof value === 'boolean'),
    neutralTint: tint === 'gray' ? false : isChoice('neutralTint', tint) ? tint : undefined,
    grayBackground: tint === 'gray',
  }
}

/**
 * What a variant takes from its theme besides colors: the token overrides, and
 * `neutralTint`, `brandAreas`, `borders` and `menu`, its own winning over the
 * theme's. A variant that sets none of these gets nothing.
 */
function optionsOf(entry: Partial<ThemeEntry>, variant?: ThemeVariant): Pick<ThemeColors, 'tokens' | 'brandAreas' | 'borders' | 'menu' | 'contrast'> & { neutralTint?: boolean | 'vivid' } {
  const { borders = entry.borders, menu = entry.menu } = variant ?? {}
  const { neutralTint, brandAreas } = neutralsOf(entry, variant)
  return {
    ...(typeof entry.tokens === 'object' && entry.tokens !== null ? { tokens: { ...entry.tokens } } : {}),
    ...(entry.contrast === 'AAA' ? { contrast: 'AAA' as const } : {}),
    ...(neutralTint !== undefined ? { neutralTint } : {}),
    ...(brandAreas !== undefined ? { brandAreas } : {}),
    ...(isChoice('borders', borders) ? { borders } : {}),
    ...(isChoice('menu', menu) ? { menu } : {}),
  }
}

/**
 * The variant's colors, its page in the `backgroundTone` it (or its theme) asks
 * for; with a gray background (see `neutralsOf`), the one it writes in gray.
 */
function tonedPalette(entry: Partial<ThemeEntry>, variant: ThemeVariant, mode: ThemeMode): ThemePalette {
  const tone = variant.backgroundTone ?? entry.backgroundTone
  if (neutralsOf(entry, variant).grayBackground) return plainBackground(pickPalette(variant), tone, mode === 'dark')
  return toneBackground(pickPalette(variant), tone, mode === 'dark')
}

const variantId = (themeName: string, mode: ThemeMode, variant: ThemeVariant): string =>
  variant.id || `${themeName}-${mode}`

/**
 * Layers the `color.themes` overrides from `nuxt.config` on top of the base
 * entries (`theme.json`), still in config format:
 *
 * - an existing theme only gets the keys the override sets — metadata at the
 *   theme level, colors variant by variant;
 * - anything else is added as a new theme.
 *
 * Single implementation — used both at build time (`customizeTheme`, which
 * feeds the generated CSS and Vuetify) and at runtime (`buildResolvedTheme`),
 * so the two can't diverge.
 */
export function mergeColorThemes(
  baseThemes: Record<string, ThemeEntry>,
  overrides?: Record<string, Partial<ThemeEntry>>,
): Record<string, ThemeEntry> {
  const merged: Record<string, ThemeEntry> = { ...baseThemes }

  for (const [themeName, override] of Object.entries(overrides ?? {})) {
    const existing = merged[themeName]

    if (existing && isThemeDefinition(existing)) {
      const next: ThemeDefinition = { ...existing, ...pickMeta(override) }
      // New dates are meant for everyone: the built-in ones by language go too
      if (override.dateRange && !override.localeDateRanges) delete next.localeDateRanges
      for (const mode of THEME_MODES) {
        const variant = override[mode]
        if (typeof variant === 'object') next[mode] = { ...existing[mode], ...variant }
      }
      merged[themeName] = next
      continue
    }

    merged[themeName] = { ...existing, ...override }
  }

  return merged
}

/**
 * Turns config entries into what the runtime works with:
 * `themes`, every concrete variant by id (feeds `data-jade-theme`, the CSS and
 * Vuetify), and `groups`, the selectable themes pointing at their variants.
 */
export function normalizeColorThemes(entries: Record<string, ThemeEntry>): {
  themes: Record<string, ThemeColors>
  groups: Record<string, ResolvedThemeGroup>
} {
  const themes: Record<string, ThemeColors> = {}
  const groups: Record<string, ResolvedThemeGroup> = {}

  for (const [themeName, entry] of Object.entries(entries)) {
    const group: ResolvedThemeGroup = { ...pickMeta(entry), variants: {} }

    for (const mode of THEME_MODES) {
      const variant = entry[mode]
      // `dark: true` is the flat format of 1.x, reported by `findThemeConfigIssues`
      if (typeof variant !== 'object') continue
      const id = variantId(themeName, mode, variant)
      themes[id] = { dark: mode === 'dark', ...optionsOf(entry, variant), ...tonedPalette(entry, variant, mode) }
      group.variants[mode] = id
    }

    groups[themeName] = group
  }

  return { themes, groups }
}

/** The built-in theme carrying the Venix Sistemas brand. */
export const BRAND_THEME = 'venix'

/** Whether the overrides change any color of the brand theme (`venix`). Its name and icon don't count. */
export function overridesBrandColors(overrides?: Record<string, Partial<ThemeEntry>>): boolean {
  const override = overrides?.[BRAND_THEME]
  return THEME_MODES.some(mode => COLOR_PROPERTIES.some(key => override?.[mode]?.[key] !== undefined))
}

/** What replaces the options of a theme removed in 2.0. */
const REMOVED: Record<string, string> = {
  surfaces: 'Use `brandAreas: true` in place of `\'bold\'`, `neutralTint: true` of `\'soft\'` and `neutralTint: \'vivid\'` of `\'vivid\'`.',
  neutralBackgrounds: 'Use `neutralTint: \'gray\'`.',
  background2: 'The `bg-subtle` token replaces it, generated from `background`; `tokens: { \'bg-subtle\': \'neutral-3\' }` makes it stronger.',
  background3: 'The `bg-muted` token replaces it, generated from `background`; `tokens: { \'bg-muted\': \'neutral-4\' }` makes it stronger.',
}

const HEX_COLOR = /^#(?:[\da-f]{3}|[\da-f]{6})$/i
const EASTER_BOUND = /^easter(?:[+-]\d+)?$/
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

/** A `dateRange` bound: `MM-DD` (a real day of the year) or `easter±N`. */
function isValidDateBound(value: unknown): boolean {
  if (typeof value !== 'string') return false
  const bound = value.trim()
  if (EASTER_BOUND.test(bound)) return true

  const match = /^(\d{1,2})-(\d{1,2})$/.exec(bound)
  if (!match) return false
  const month = Number(match[1])
  const day = Number(match[2])
  return month >= 1 && month <= 12 && day >= 1 && day <= DAYS_IN_MONTH[month - 1]!
}

/**
 * The keys of a theme, or of one of its variants, that nothing reads (a typo,
 * or one written at the wrong level), and the choices with a value that
 * doesn't exist.
 */
function findIgnoredKeys(path: string, entry: object, level: 'theme' | 'variant'): string[] {
  const themeProperties: readonly string[] = [...META_PROPERTIES, 'light', 'dark']
  const variantProperties: readonly string[] = [...COLOR_PROPERTIES, 'id', ...Object.keys(CHOICES)]
  const known = level === 'variant' ? variantProperties : themeProperties

  return Object.entries(entry).flatMap(([key, value]) => {
    const name = `\`color.themes.${path}.${key}\``
    if (level === 'theme' && (THEME_MODES as readonly string[]).includes(key) && typeof value === 'boolean') {
      return [`${name} is \`${value}\`, from the format of 1.x, so it is ignored. The colors go inside \`light: { ... }\` and \`dark: { ... }\`.`]
    }
    if (!known.includes(key)) {
      if (REMOVED[key]) return [`${name} was removed in 2.0, so it is ignored. ${REMOVED[key]}`]
      if (level === 'theme' && variantProperties.includes(key)) return [`${name} is ignored there: it goes inside \`light\` or \`dark\`.`]
      if (level === 'variant' && themeProperties.includes(key)) return [`${name} is ignored there: it goes on the theme, next to \`light\` and \`dark\`.`]
      return [`${name} is not a theme option or color, so it is ignored.${didYouMean(key, known)}`]
    }
    if (key === 'tokens' && typeof value === 'boolean') {
      return [`${name} is \`${value}\`, which does nothing since 2.0: every theme has the tokens. Remove it (an object of overrides still works).`]
    }
    if (!(key in CHOICES) || value === undefined || isChoice(key as Choice, value)) return []
    const choices = CHOICES[key as Choice].map(choice => `\`${typeof choice === 'string' ? `'${choice}'` : choice}\``).join(', ')
    return [`${name} is \`${JSON.stringify(value)}\`, which is not one of its values (${choices}), so it is ignored.`]
  })
}

/**
 * Values in the project's `color.themes` that the module would otherwise
 * drop or never use, without a word: a name or a choice that doesn't exist
 * (see `findIgnoredKeys`), a color that isn't a hex (the CSS, the
 * tokens and Vuetify only take `#RGB`/`#RRGGBB`), a seasonal theme whose
 * `dateRange` is missing or malformed (it would never turn on), and two
 * variants that share an id (the last one overwrites the other). Only the
 * themes the project set are checked; the built-in ones are the module's own.
 * Logged once at build time by `module.ts`.
 */
export function findThemeConfigIssues(
  baseThemes: Record<string, ThemeEntry>,
  overrides?: Record<string, Partial<ThemeEntry>>,
): string[] {
  const messages: string[] = []
  const projectThemes = new Set(Object.keys(overrides ?? {}))
  const ownersById = new Map<string, Array<{ themeName: string, path: string }>>()

  // As the project wrote them: merging already leaves out what isn't known
  for (const [themeName, override] of Object.entries(overrides ?? {})) {
    // A theme of the project's own by that name has a name to show
    const renamed = currentThemeName(themeName)
    if (renamed !== themeName && !override.translations) {
      messages.push(`\`color.themes.${themeName}\` is a new theme, not the built-in one, which is called \`${renamed}\` since 2.0. Rename it to change the built-in theme.`)
    }
    messages.push(...findIgnoredKeys(themeName, override, 'theme'))
    for (const mode of THEME_MODES) {
      const variant = override[mode]
      if (typeof variant === 'object') messages.push(...findIgnoredKeys(`${themeName}.${mode}`, variant, 'variant'))
    }
  }

  for (const [themeName, entry] of Object.entries(mergeColorThemes(baseThemes, overrides))) {
    // Every concrete variant of the entry: its path in `color.themes`, id and colors
    const variants: Array<{ path: string, id: string, palette: ThemePalette }> = []
    for (const mode of THEME_MODES) {
      const variant = entry[mode]
      if (typeof variant === 'object') variants.push({ path: `${themeName}.${mode}`, id: variantId(themeName, mode, variant), palette: variant })
    }

    for (const { path, id, palette } of variants) {
      ownersById.set(id, [...(ownersById.get(id) ?? []), { themeName, path }])

      if (!projectThemes.has(themeName)) continue
      for (const key of COLOR_PROPERTIES) {
        const value = palette[key]
        if (value === undefined || (typeof value === 'string' && HEX_COLOR.test(value))) continue
        messages.push(`\`color.themes.${path}.${key}\` is \`${JSON.stringify(value)}\`, which is not a hex color (\`#RGB\` or \`#RRGGBB\`), so it is ignored.`)
      }
    }

    if (!projectThemes.has(themeName)) continue

    const { seasonal, dateRange, localeDateRanges } = entry
    for (const [locale, range] of Object.entries(localeDateRanges ?? {})) {
      for (const bound of ['start', 'end'] as const) {
        if (isValidDateBound(range?.[bound])) continue
        messages.push(`\`color.themes.${themeName}.localeDateRanges.${locale}.${bound}\` is \`${JSON.stringify(range?.[bound])}\`, which is not a date, so the theme never turns on in that language. Use \`'MM-DD'\`, \`'easter'\`, \`'easter-47'\` or \`'easter+1'\`.`)
      }
    }
    if (seasonal === true && !dateRange) {
      messages.push(`\`color.themes.${themeName}\` is \`seasonal\` but has no \`dateRange\`, so it never turns on. Add \`dateRange: { start: 'MM-DD', end: 'MM-DD' }\`.`)
    }
    else if (dateRange && seasonal !== true) {
      messages.push(`\`color.themes.${themeName}.dateRange\` has no effect without \`seasonal: true\`.`)
    }
    else if (dateRange) {
      for (const bound of ['start', 'end'] as const) {
        if (isValidDateBound(dateRange[bound])) continue
        messages.push(`\`color.themes.${themeName}.dateRange.${bound}\` is \`${JSON.stringify(dateRange[bound])}\`, which is not a date, so the theme never turns on. Use \`'MM-DD'\`, \`'easter'\`, \`'easter-47'\` or \`'easter+1'\`.`)
      }
    }
  }

  for (const [id, owners] of ownersById) {
    if (owners.length < 2 || !owners.some(owner => projectThemes.has(owner.themeName))) continue
    messages.push(`${owners.map(owner => `\`color.themes.${owner.path}\``).join(' and ')} share the id \`${id}\`, so one overwrites the other. Give one of them a different \`id\` (or name).`)
  }

  return messages
}
