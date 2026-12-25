// src/shared/utils/theme-config.ts
import themeData from '../theme.json' with { type: 'json' }
import type { ResolvedTheme, ThemeEntry, ThemeModeLabel } from '../types'
import { DEFAULT_THEME, SYSTEM_THEME } from '../constants'
import { mergeColorThemes, normalizeColorThemes } from './merge-themes'
import { currentThemeName, findVariantOwner, isSelectableGroup } from './theme-resolve'
import type { ColorModel } from './theme-resolve'

export interface JadeRuntimeThemeConfig {
  defaultTheme?: string
  colorThemes?: Record<string, Partial<ThemeEntry>>
  /** `false` drops every seasonal theme (built-in and custom). Default: `true`. */
  seasonal?: boolean
  /** `false` drops every accessibility theme (built-in and custom). Default: `true`. */
  accessibility?: boolean
}

/** `theme.json` as authored: `colors.themes` holds config entries, not resolved variants. */
interface RawColors {
  enabled?: boolean
  defaults?: boolean
  defaultColor?: string
  modes?: Record<string, ThemeModeLabel>
  themes?: Record<string, ThemeEntry>
}

/** The theme entries bundled with the module, in config format. */
export function getBaseThemeEntries(): Record<string, ThemeEntry> {
  return ((themeData.colors as RawColors | undefined)?.themes ?? {}) as Record<string, ThemeEntry>
}

/**
 * The build-time message for a `defaultColor` that names no theme a visitor
 * can get (a typo, a theme that isn't defined, a seasonal one with
 * `seasonal: false`), or `null` when it's fine. The runtime then falls back
 * to `'system'` (see `getDefaultSelection`), so this only makes that visible.
 */
export function findInvalidDefaultColor(colors: ColorModel): string | null {
  const defaultColor = colors.defaultColor || DEFAULT_THEME
  if (defaultColor === SYSTEM_THEME || isSelectableGroup(colors, defaultColor)) return null

  const owner = findVariantOwner(colors, defaultColor)
  if (owner && isSelectableGroup(colors, owner.theme)) return null

  const available = Object.keys(colors.groups).filter(name => isSelectableGroup(colors, name))
  const renamed = currentThemeName(defaultColor)
  const hint = renamed !== defaultColor ? ` It is called \`'${renamed}'\` since 2.0.` : ''
  return `\`color.defaultColor\` is \`'${defaultColor}'\`, which matches no available theme, so new visitors get \`'system'\` instead. Use a theme name (${available.map(name => `\`'${name}'\``).join(', ')}), one of its variant ids or \`'system'\`.${hint}`
}

const resolvedThemeCache = new WeakMap<JadeRuntimeThemeConfig, ResolvedTheme>()

/**
 * Rebuilds the color themes at runtime, layering `theme.json`
 * (bundled with the module, with the "base" themes) with the customizations
 * from `runtimeConfig.public.venixJade` (resolved at build time from the
 * module options in `nuxt.config`, see `module.ts`). Single implementation —
 * used by the composable (`useJade`), the SSR/Vuetify plugins and, at
 * build time, `customizeTheme`.
 *
 * Memoized per config object: every `useJade()` call and plugin asks
 * for it with the same `runtimeConfig.public.venixJade`, and rebuilding it
 * (merge + normalization of every theme) each time was wasted work. The
 * result is shared, so callers must treat it as read-only.
 */
export function buildResolvedTheme(runtimeThemeConfig?: JadeRuntimeThemeConfig): ResolvedTheme {
  if (!runtimeThemeConfig) return resolveTheme()

  let resolved = resolvedThemeCache.get(runtimeThemeConfig)
  if (!resolved) {
    resolved = resolveTheme(runtimeThemeConfig)
    resolvedThemeCache.set(runtimeThemeConfig, resolved)
  }
  return resolved
}

function resolveTheme(runtimeThemeConfig?: JadeRuntimeThemeConfig): ResolvedTheme {
  const rawColors = (themeData.colors as RawColors | undefined) ?? {}

  // `colorThemes` holds the raw overrides from `nuxt.config` (only the keys
  // the user set), so they're merged theme by theme — a shallow spread would
  // replace e.g. the whole built-in theme, dropping its `translations`, `icon`
  // and untouched colors.
  const baseEntries = getBaseThemeEntries()
  const merged = mergeColorThemes(baseEntries, runtimeThemeConfig?.colorThemes)

  // `color.seasonal: false`: seasonal themes are removed before anything
  // else sees them, so they get no CSS, no Vuetify theme, no entry in the
  // pickers and never take over by date.
  // `color.accessibility: false` does the same with the accessibility themes.
  const entries = Object.fromEntries(Object.entries(merged).filter(([, entry]) =>
    !(runtimeThemeConfig?.seasonal === false && entry.seasonal === true)
    && !(runtimeThemeConfig?.accessibility === false && entry.accessibility === true),
  ))
  const { themes, groups } = normalizeColorThemes(entries)

  // Themes the project added (not overrides of built-in ones), so pickers
  // can list them apart from the built-in ones.
  for (const [name, group] of Object.entries(groups)) {
    if (!(name in baseEntries)) group.custom = true
  }

  return {
    colors: {
      enabled: rawColors.enabled ?? true,
      defaults: rawColors.defaults ?? true,
      defaultColor: runtimeThemeConfig?.defaultTheme || rawColors.defaultColor || DEFAULT_THEME,
      modes: rawColors.modes ?? {},
      themes,
      groups,
    },
  }
}
