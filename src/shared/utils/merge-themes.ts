// src/shared/utils/merge-themes.ts
import type { ThemeMenu, ThemeBorders, ThemeColors, ThemeDefinition, ThemeEntry, ThemeMode, ThemePalette, ThemeVariant, ResolvedThemeGroup } from '../types'
import { COLOR_PROPERTIES, THEME_MODES } from '../constants'
import { hasBrandAreas, neutralTintOf, tokensEnabled } from '../token-names'
import { plainBackgrounds, toneBackground } from './background-tone'
import { didYouMean } from './options'

const META_PROPERTIES = ['seasonal', 'accessibility', 'prefersContrast', 'contrast', 'dateRange', 'localeDateRanges', 'translations', 'icon', 'tokens', 'neutralTint', 'brandAreas', 'surfaces', 'borders', 'menu', 'backgroundTone', 'neutralBackgrounds'] as const

/**
 * The options of a theme that take one of a few values, and those values.
 * Anything else is ignored, and reported at build time by `findThemeConfigIssues`.
 */
const CHOICES = {
  neutralTint: [true, false, 'vivid', 'gray'],
  brandAreas: [true, false],
  surfaces: ['soft', 'vivid', 'bold'],
  borders: ['default', 'soft'],
  menu: ['plain', 'faint', 'soft', 'bold'],
  backgroundTone: ['theme', 'neutral', 'brand'],
  neutralBackgrounds: [true, false],
} as const satisfies { [Name in keyof ThemeVariant]?: ReadonlyArray<ThemeVariant[Name]> }

type Choice = keyof typeof CHOICES

const isChoice = (name: Choice, value: unknown): boolean => (CHOICES[name] as readonly unknown[]).includes(value)

/** The `surfaces` values that are another name for a `neutralTint`, and which one. */
const SURFACE_TINTS = new Map<unknown, true | 'vivid'>([['soft', true], ['vivid', 'vivid']])

/** Grouped format: at least one `light`/`dark` variant object. */
export function isThemeDefinition(entry: Partial<ThemeEntry> | undefined): entry is ThemeDefinition {
  if (!entry) return false
  return THEME_MODES.some(mode => typeof (entry as ThemeDefinition)[mode] === 'object')
}

/**
 * Deprecated flat format: a boolean `dark` flag and/or colors at the top
 * level. An entry with only metadata (`translations`, `icon`…) is neither —
 * it's valid in both formats.
 */
export function isLegacyThemeEntry(entry: Partial<ThemeEntry> | undefined): entry is ThemeColors {
  if (!entry || isThemeDefinition(entry)) return false
  return typeof (entry as ThemeColors).dark === 'boolean'
    || COLOR_PROPERTIES.some(key => (entry as ThemeColors)[key] !== undefined)
}

function pickMeta(entry: Partial<ThemeEntry>): Partial<ThemeDefinition> {
  const meta: Partial<ThemeDefinition> = {}
  for (const key of META_PROPERTIES) {
    if (entry[key] !== undefined) (meta as Record<string, unknown>)[key] = entry[key]
  }
  return meta
}

function pickPalette(entry: Partial<ThemeEntry> | ThemeVariant): ThemePalette {
  const palette: ThemePalette = {}
  for (const key of COLOR_PROPERTIES) {
    const value = (entry as ThemePalette)[key]
    if (value !== undefined) palette[key] = value
  }
  return palette
}

/**
 * How the neutrals of a variant come out, its own choices winning over the
 * theme's: the `neutralTint` its tokens take, if one is set, and whether the
 * backgrounds it writes turn gray. `neutralTint: 'gray'` is both at once:
 * `false`, over gray backgrounds. With them, its `brandAreas`, if set.
 *
 * The deprecated names go through here too. `surfaces` said both things at
 * once and wins over the names that replace it: `'bold'` is `brandAreas`,
 * `'soft'` and `'vivid'` a `neutralTint` with no brand areas.
 * `neutralBackgrounds` grays the backgrounds under any tint.
 */
function neutralsOf(entry: Partial<ThemeEntry>, variant?: ThemeVariant): { neutralTint?: boolean | 'vivid', brandAreas?: boolean, grayBackgrounds: boolean } {
  const choice = <Name extends 'neutralTint' | 'neutralBackgrounds'>(name: Name) => variant?.[name] ?? (entry as ThemeVariant)[name]
  const surfacesIn = (from?: ThemeVariant) =>
    from?.surfaces ?? (typeof from?.brandAreas === 'boolean' ? from.brandAreas ? 'bold' : 'none' : undefined)
  const surfaces = surfacesIn(variant) ?? surfacesIn(entry as ThemeVariant)
  const tint = SURFACE_TINTS.get(surfaces) ?? choice('neutralTint')
  return {
    brandAreas: surfaces === undefined ? undefined : surfaces === 'bold',
    neutralTint: tint === 'gray' ? false : isChoice('neutralTint', tint) ? tint : undefined,
    grayBackgrounds: tint === 'gray' || choice('neutralBackgrounds') === true,
  }
}

/**
 * `{ tokens: true }` for a theme that opted in, `{ tokens: false }` for one that
 * opted out on purpose (the `experimental` option leaves it alone). With them go
 * `neutralTint`, `brandAreas`, `borders` and `menu`, the variant's winning over the theme's, also
 * without `tokens`, since `experimental` turns them on later. A variant that
 * sets none of these stays as it was.
 */
function tokensFlag(entry: Partial<ThemeEntry>, variant?: ThemeVariant): { tokens?: boolean | Record<string, string>, neutralTint?: boolean | 'vivid', brandAreas?: boolean, borders?: ThemeBorders, menu?: ThemeMenu, contrast?: 'AAA' } {
  if (entry.tokens === false) return { tokens: false }
  const {
    borders = (entry as ThemeColors).borders,
    menu = (entry as ThemeColors).menu,
  } = variant ?? {}
  const { neutralTint, brandAreas } = neutralsOf(entry, variant)
  const choices = {
    ...((entry as ThemeColors).contrast === 'AAA' ? { contrast: 'AAA' as const } : {}),
    ...(neutralTint !== undefined ? { neutralTint } : {}),
    ...(brandAreas !== undefined ? { brandAreas } : {}),
    ...(isChoice('borders', borders) ? { borders } : {}),
    ...(isChoice('menu', menu) ? { menu } : {}),
  }
  if (!tokensEnabled(entry)) return choices
  const tokens = typeof entry.tokens === 'object' ? { ...entry.tokens } : true as const
  return { tokens, ...choices }
}

/**
 * The variant's colors, its page in the `backgroundTone` it (or its theme) asks
 * for; with gray backgrounds (see `neutralsOf`), every one it writes in gray.
 */
function tonedPalette(entry: Partial<ThemeEntry>, variant: Partial<ThemeEntry> | ThemeVariant, mode: ThemeMode): ThemePalette {
  const tone = (variant as ThemeVariant).backgroundTone ?? (entry as ThemeVariant).backgroundTone
  if (neutralsOf(entry, variant as ThemeVariant).grayBackgrounds) return plainBackgrounds(pickPalette(variant), tone, mode === 'dark')
  return toneBackground(pickPalette(variant), tone, mode === 'dark')
}

const variantId = (themeName: string, mode: ThemeMode, variant: ThemeVariant): string =>
  variant.id || `${themeName}-${mode}`

/** Finds the grouped theme and mode a variant id belongs to (e.g. `'dark'` → venix/dark). */
function findVariantOwner(entries: Record<string, ThemeEntry>, id: string): { theme: string, mode: ThemeMode } | null {
  for (const [themeName, entry] of Object.entries(entries)) {
    if (!isThemeDefinition(entry)) continue
    for (const mode of THEME_MODES) {
      const variant = entry[mode]
      if (variant && variantId(themeName, mode, variant) === id) return { theme: themeName, mode }
    }
  }
  return null
}

/**
 * Which variant of the grouped theme `themeName` a deprecated flat override
 * of that same name targets: the variant whose id is the theme's own name
 * (e.g. `carnaval` → the dark one, which keeps the old id), else the one its
 * `dark` flag points at.
 */
function legacyOverrideMode(group: ThemeDefinition, themeName: string, override: ThemeColors): ThemeMode {
  const byId = THEME_MODES.find(mode => group[mode] && variantId(themeName, mode, group[mode]) === themeName)
  return byId ?? (override.dark === false ? 'light' : 'dark')
}

/**
 * Layers the `color.themes` overrides from `nuxt.config` on top of the base
 * entries (`theme.json`), still in config format:
 *
 * - an existing theme only gets the keys the override sets — metadata at the
 *   theme level, colors variant by variant;
 * - a deprecated flat override named after a variant id (`dark: { primary }`)
 *   is merged into that variant (`venix.dark`);
 * - anything else is added as a new theme (a flat one is dark unless it sets
 *   `dark: false`, as before).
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
      if (isThemeDefinition(override)) {
        for (const mode of THEME_MODES) {
          if (override[mode]) next[mode] = { ...existing[mode], ...override[mode] }
        }
      }
      else if (isLegacyThemeEntry(override)) {
        const mode = legacyOverrideMode(existing, themeName, override)
        next[mode] = { ...existing[mode], ...pickPalette(override) }
      }
      merged[themeName] = next
      continue
    }

    if (existing) {
      merged[themeName] = { ...existing, ...override } as ThemeEntry
      continue
    }

    const owner = isLegacyThemeEntry(override) ? findVariantOwner(merged, themeName) : null
    if (owner) {
      const group = merged[owner.theme] as ThemeDefinition
      merged[owner.theme] = {
        ...group,
        [owner.mode]: { ...group[owner.mode], ...pickPalette(override) },
      }
      continue
    }

    merged[themeName] = isThemeDefinition(override)
      ? override
      : { dark: true, ...override } as ThemeColors
  }

  return merged
}

/**
 * Turns config entries (both formats) into what the runtime works with:
 * `themes`, every concrete variant by id (feeds `data-theme`, the CSS and
 * Vuetify), and `groups`, the selectable themes pointing at their variants.
 * A deprecated flat entry becomes a single-variant theme whose id is its own
 * name, so its `data-theme` value doesn't change.
 */
export function normalizeColorThemes(entries: Record<string, ThemeEntry>): {
  themes: Record<string, ThemeColors>
  groups: Record<string, ResolvedThemeGroup>
} {
  const themes: Record<string, ThemeColors> = {}
  const groups: Record<string, ResolvedThemeGroup> = {}

  for (const [themeName, entry] of Object.entries(entries)) {
    const group: ResolvedThemeGroup = { ...pickMeta(entry), variants: {} }

    if (isThemeDefinition(entry)) {
      for (const mode of THEME_MODES) {
        const variant = entry[mode]
        if (!variant) continue
        const id = variantId(themeName, mode, variant)
        themes[id] = { dark: mode === 'dark', ...tokensFlag(entry, variant), ...tonedPalette(entry, variant, mode) }
        group.variants[mode] = id
      }
    }
    else if (isLegacyThemeEntry(entry)) {
      const mode: ThemeMode = entry.dark === false ? 'light' : 'dark'
      themes[themeName] = { dark: mode === 'dark', ...tokensFlag(entry), ...tonedPalette(entry, entry, mode) }
      group.variants[mode] = themeName
    }

    groups[themeName] = group
  }

  return { themes, groups }
}

/** The built-in theme carrying the Venix Sistemas brand. */
export const BRAND_THEME = 'venix'

function hasPaletteColors(entry: Partial<ThemeEntry> | ThemeVariant | undefined): boolean {
  return !!entry && COLOR_PROPERTIES.some(key => (entry as ThemePalette)[key] !== undefined)
}

/**
 * Whether the overrides change any color of the brand theme (`venix`) —
 * by its name, in either format, or by one of its variant ids in the flat
 * format (`dark: { primary }`). Its name and icon don't count.
 */
export function overridesBrandColors(
  baseThemes: Record<string, ThemeEntry>,
  overrides?: Record<string, Partial<ThemeEntry>>,
): boolean {
  for (const [themeName, override] of Object.entries(overrides ?? {})) {
    if (themeName === BRAND_THEME) {
      if (isThemeDefinition(override)
        ? THEME_MODES.some(mode => hasPaletteColors(override[mode]))
        : hasPaletteColors(override)) return true
      continue
    }
    if (baseThemes[themeName] || !isLegacyThemeEntry(override)) continue
    if (findVariantOwner(baseThemes, themeName)?.theme === BRAND_THEME && hasPaletteColors(override)) return true
  }
  return false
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
function findIgnoredKeys(path: string, entry: object, level: 'theme' | 'variant' | 'flat'): string[] {
  const themeProperties: readonly string[] = [...META_PROPERTIES, 'light', 'dark']
  const variantProperties: readonly string[] = [...COLOR_PROPERTIES, 'id', ...Object.keys(CHOICES)]
  const known = level === 'variant'
    ? variantProperties
    : level === 'flat' ? [...themeProperties, ...COLOR_PROPERTIES] : themeProperties

  return Object.entries(entry).flatMap(([key, value]) => {
    const name = `\`color.themes.${path}.${key}\``
    if (!known.includes(key)) {
      if (level === 'theme' && variantProperties.includes(key)) return [`${name} is ignored there: it goes inside \`light\` or \`dark\`.`]
      if (level === 'variant' && themeProperties.includes(key)) return [`${name} is ignored there: it goes on the theme, next to \`light\` and \`dark\`.`]
      return [`${name} is not a theme option or color, so it is ignored.${didYouMean(key, known)}`]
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
    messages.push(...findIgnoredKeys(themeName, override, isLegacyThemeEntry(override) ? 'flat' : 'theme'))
    if (!isThemeDefinition(override)) continue
    for (const mode of THEME_MODES) {
      const variant = override[mode]
      if (typeof variant === 'object') messages.push(...findIgnoredKeys(`${themeName}.${mode}`, variant, 'variant'))
    }
  }

  for (const [themeName, entry] of Object.entries(mergeColorThemes(baseThemes, overrides))) {
    // Every concrete variant of the entry: its path in `color.themes`, id and colors
    const variants: Array<{ path: string, id: string, palette: ThemePalette }> = []
    if (isThemeDefinition(entry)) {
      for (const mode of THEME_MODES) {
        const variant = entry[mode]
        if (variant) variants.push({ path: `${themeName}.${mode}`, id: variantId(themeName, mode, variant), palette: variant })
      }
    }
    else if (isLegacyThemeEntry(entry)) {
      variants.push({ path: themeName, id: themeName, palette: entry })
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

/**
 * Overrides still written in the deprecated flat format, with the message to
 * show for each — logged once at build time by `module.ts`.
 */
export function findDeprecatedThemeEntries(
  baseThemes: Record<string, ThemeEntry>,
  overrides?: Record<string, Partial<ThemeEntry>>,
): string[] {
  const messages: string[] = []

  for (const [themeName, override] of Object.entries(overrides ?? {})) {
    if (!isLegacyThemeEntry(override)) continue

    const base = baseThemes[themeName]
    const owner = base && isThemeDefinition(base)
      ? { theme: themeName, mode: legacyOverrideMode(base, themeName, override) }
      : base ? null : findVariantOwner(baseThemes, themeName)
    messages.push(owner
      ? `\`color.themes.${themeName}\` overrides a theme variant in the deprecated flat format. Use \`${owner.theme}: { ${owner.mode}: { ... } }\` instead.`
      : `\`color.themes.${themeName}\` uses the deprecated flat format (\`dark: true/false\` plus colors). Use \`${themeName}: { light: { ... }, dark: { ... } }\` instead.`)
  }

  return messages
}

/** A choice as it is written in the config: `true`, `'vivid'`. */
const written = (value: unknown): string => typeof value === 'string' ? `'${value}'` : String(value)

/** The options that say the same as `surfaces`, written where it was. */
function withoutSurfaces<Entry extends ThemeVariant>(entry: Entry): Entry {
  if (!isChoice('surfaces', entry.surfaces)) return entry
  const { surfaces, ...rest } = entry
  const tint = SURFACE_TINTS.get(surfaces)
  return { ...rest, ...(tint ? { neutralTint: tint } : { brandAreas: true }) } as Entry
}

/**
 * `surfaces` in the project's themes, with what replaces it — logged once at
 * build time by `module.ts`. The option that says the same, in the same place,
 * where that keeps the colors; it doesn't when a variant has a choice of its
 * own that `surfaces` won over (the dark Venix sets its `neutralTint`), and
 * then what to write on each variant.
 */
export function findDeprecatedSurfaces(
  baseThemes: Record<string, ThemeEntry>,
  overrides?: Record<string, Partial<ThemeEntry>>,
): string[] {
  const messages: string[] = []

  for (const [themeName, override] of Object.entries(overrides ?? {})) {
    const { light, dark, ...theme } = override as ThemeDefinition
    const places = [[themeName, theme], [`${themeName}.light`, light], [`${themeName}.dark`, dark]] as const
    const used = places.filter(([, entry]) => isChoice('surfaces', entry?.surfaces))
    if (!used.length) continue

    /** The neutrals of each variant, with the theme written as `entry`. */
    const resolve = (entry: Partial<ThemeEntry>) => {
      const merged = mergeColorThemes(baseThemes, { [themeName]: entry })
      const { themes, groups } = normalizeColorThemes(merged)
      return Object.entries(groups[themeName]?.variants ?? {}).map(([mode, id]) => {
        const colors = themes[id]!
        const { background, surfaceBase } = colors
        const own = merged[themeName] as ThemeDefinition
        const { neutralTint, grayBackgrounds } = neutralsOf(own, own[mode as ThemeMode])
        return { mode, neutralTint: neutralTint === false && grayBackgrounds ? 'gray' : neutralTintOf(colors), brandAreas: hasBrandAreas(colors), background, surfaceBase }
      })
    }
    const now = resolve(override)
    const renamed = resolve({
      ...withoutSurfaces(theme),
      ...(light && { light: withoutSurfaces(light) }),
      ...(dark && { dark: withoutSurfaces(dark) }),
    } as Partial<ThemeEntry>)

    if (JSON.stringify(now) === JSON.stringify(renamed)) {
      for (const [path, entry] of used) {
        const tint = SURFACE_TINTS.get(entry!.surfaces)
        const replaced = tint && entry!.neutralTint !== undefined && entry!.neutralTint !== tint ? ', in place of the `neutralTint` next to it' : ''
        messages.push(`\`color.themes.${path}.surfaces: '${entry!.surfaces}'\` is deprecated and goes away in 2.0. Use \`${tint ? `neutralTint: ${written(tint)}` : 'brandAreas: true'}\`${replaced}.`)
      }
      continue
    }
    const variants = now.map(({ mode, neutralTint, brandAreas }) => `\`${mode}: { neutralTint: ${written(neutralTint)}, brandAreas: ${brandAreas} }\``)
    messages.push(`\`surfaces\` on \`color.themes.${themeName}\` is deprecated and goes away in 2.0. For the same colors without it, add ${variants.join(' and ')}.`)
  }

  return messages
}

/**
 * The project's variants that get gray backgrounds from `neutralBackgrounds`,
 * with what replaces it on each one: `neutralTint: 'gray'` where the neutrals
 * have no tint, else the gray colors themselves. Logged once at build time by
 * `module.ts`.
 */
export function findDeprecatedNeutralBackgrounds(
  baseThemes: Record<string, ThemeEntry>,
  overrides?: Record<string, Partial<ThemeEntry>>,
): string[] {
  const messages: string[] = []
  const merged = mergeColorThemes(baseThemes, overrides)

  for (const themeName of Object.keys(overrides ?? {})) {
    const entry = merged[themeName]
    if (!entry) continue
    const variants = isThemeDefinition(entry)
      ? THEME_MODES.flatMap(mode => entry[mode] ? [{ path: `${themeName}.${mode}`, variant: entry[mode], dark: mode === 'dark' }] : [])
      : [{ path: themeName, variant: entry as ThemeVariant, dark: (entry as ThemeColors).dark !== false }]

    for (const { path, variant, dark } of variants) {
      if ((variant.neutralBackgrounds ?? (entry as ThemeVariant).neutralBackgrounds) !== true) continue
      const palette = pickPalette(variant)
      const gray = plainBackgrounds(palette, undefined, dark)
      const changed = (['background', 'background2', 'background3'] as const).filter(name => gray[name] !== palette[name])
      const instead = !changed.length
        ? 'Remove it: the backgrounds there are gray already.'
        : neutralsOf(entry, variant).neutralTint === false
          ? 'Use `neutralTint: \'gray\'` there instead.'
          : `Write the gray backgrounds there instead: ${changed.map(name => `\`${name}: '${gray[name]}'\``).join(', ')}.`
      messages.push(`\`neutralBackgrounds\` on \`color.themes.${path}\` is deprecated and goes away in 2.0. ${instead}`)
    }
  }

  return messages
}
