// src/shared/utils/theme-resolver.ts
import type { ThemeColors, ThemeMeta, ThemeMode, ThemeModePreference, ResolvedThemeGroup } from '../types'

/** The resolved color model the functions below work on (a subset of `ColorsConfig`). */
export interface ColorModel {
  themes: Record<string, ThemeColors>
  groups: Record<string, ResolvedThemeGroup>
  defaultColor?: string
}

/** What the user picked: a theme (or `'system'`: by date) and a mode (or `'system'`: by OS). */
export interface ThemeSelection {
  theme: string
  mode: ThemeModePreference
}

/**
 * The theme-resolution rule (which variant to apply for a saved choice, the
 * OS color scheme and today's date), in one place.
 *
 * Has to stay 100% self-contained — no imports used at runtime, no references
 * to anything outside this function (type imports are fine, TypeScript erases
 * them): besides being called normally (see `theme-resolve.ts`), its source is
 * serialized with `toString()` into the inline pre-hydration script
 * (`runtime/nitro/theme-init.ts` → `runtime/scripts/theme-init.ts`), where
 * anything from outside would be a `ReferenceError`. That's also why the two
 * constants below are repeated here instead of imported from
 * `shared/constants.ts` (a test checks they still match).
 */
export function createThemeResolver() {
  const SYSTEM_THEME = 'system'
  const DEFAULT_THEME = 'dark'

  /** The built-in themes renamed in 2.0: visitors still have the old names saved. */
  const RENAMED_THEMES = new Map([['carnaval', 'carnival'], ['pascoa', 'easter'], ['namorados', 'valentines'], ['natal', 'christmas']])

  /** `easter`, `easter-47`, `easter+1` — days relative to Easter Sunday. */
  const EASTER_RELATIVE = /^easter([+-]\d+)?$/

  /**
   * A theme only really counts as a "color" theme if it has at least one real
   * color — placeholder entries like `'system'` (only used to show
   * "Automatic" in the UI, see `theme.json`) have `translations`/`icon` but no
   * color, and don't count.
   */
  function isColorTheme(themeConfig: ThemeColors | undefined): boolean {
    if (!themeConfig) return false
    return !!themeConfig.primary || !!themeConfig.background
  }

  /** Easter Sunday (Gregorian calendar) — anonymous Gregorian algorithm (Meeus/Jones/Butcher). */
  function getEasterSunday(year: number): Date {
    const a = year % 19
    const b = Math.floor(year / 100)
    const c = year % 100
    const d = Math.floor(b / 4)
    const e = b % 4
    const f = Math.floor((b + 8) / 25)
    const g = Math.floor((b - f + 1) / 3)
    const h = (19 * a + b - d - g + 15) % 30
    const i = Math.floor(c / 4)
    const k = c % 4
    const l = (32 + 2 * e + 2 * i - h - k) % 7
    const m = Math.floor((a + 11 * h + 22 * l) / 451)
    const month = Math.floor((h + l - 7 * m + 114) / 31)
    const day = ((h + l - 7 * m + 114) % 31) + 1

    return new Date(year, month - 1, day)
  }

  /**
   * Parses a `dateRange` bound into a comparable `MMDD` number for `year`.
   * Accepts a fixed `MM-DD` date or a movable one relative to Easter
   * (`easter±N`, e.g. Carnival Tuesday is `easter-47`).
   */
  function parseDatePart(value: string, year: number): number | null {
    const easter = EASTER_RELATIVE.exec(value.trim())
    if (easter) {
      const date = getEasterSunday(year)
      date.setDate(date.getDate() + Number(easter[1] ?? 0))
      return (date.getMonth() + 1) * 100 + date.getDate()
    }

    const parts = value.split('-').map(Number)
    if (parts.length !== 2) return null

    const [month, day] = parts
    if (month === undefined || day === undefined) return null

    return month * 100 + day
  }

  /** The theme's dates in `locale`: those of the locale or of its language, else `dateRange`. */
  function getDateRange(themeConfig: ThemeMeta, locale?: string): ThemeMeta['dateRange'] {
    const byLocale = themeConfig.localeDateRanges
    const language = locale?.split('-')[0] ?? ''
    return (locale ? byLocale?.[locale] ?? byLocale?.[language] : undefined) ?? themeConfig.dateRange
  }

  /** How many days the season lasts when `now` is inside it, else `null`. */
  function activeSeasonLength(themeConfig: ThemeMeta, now: Date, locale?: string): number | null {
    const range = getDateRange(themeConfig, locale)
    if (themeConfig.seasonal !== true || !range) return null

    const year = now.getFullYear()
    const startNum = parseDatePart(range.start, year)
    const endNum = parseDatePart(range.end, year)
    if (startNum === null || endNum === null) return null

    const current = (now.getMonth() + 1) * 100 + now.getDate()
    const active = startNum <= endNum
      ? current >= startNum && current <= endNum
      : current >= startNum || current <= endNum
    if (!active) return null

    const day = (value: number) => Date.UTC(year, Math.floor(value / 100) - 1, value % 100) / 86400000
    return (day(endNum) - day(startNum) + 365) % 365
  }

  function isModePreference(value: unknown): value is ThemeModePreference {
    return value === 'system' || value === 'light' || value === 'dark'
  }

  /** A theme the user can actually pick: has at least one real variant. */
  function isSelectableGroup(colors: ColorModel, name: string): boolean {
    const group = colors.groups[name]
    if (!group || name === SYSTEM_THEME) return false
    return Object.values(group.variants).some(id => !!id && isColorTheme(colors.themes[id]))
  }

  /** The theme and mode a variant id belongs to (e.g. `'dark'` → venix/dark). */
  function findVariantOwner(colors: ColorModel, id: string): { theme: string, mode: ThemeMode } | null {
    for (const [name, group] of Object.entries(colors.groups)) {
      if (group.variants.dark === id) return { theme: name, mode: 'dark' }
      if (group.variants.light === id) return { theme: name, mode: 'light' }
    }
    return null
  }

  /** A saved theme name or variant id as it is called now: `'natal-light'` → `'christmas-light'`. */
  function currentThemeName(saved: string): string {
    const name = saved.replace(/-(?:light|dark)$/, '')
    return (RENAMED_THEMES.get(name) ?? name) + saved.slice(name.length)
  }

  /**
   * Initial selection for a visitor with no saved choice, from `defaultColor`:
   * a theme name (mode follows the OS), a variant id (`'dark'` → that theme in
   * that mode, as before the theme/mode split) or `'system'` (both automatic).
   * `fallbackTheme` is the theme `'system'` uses outside any season.
   */
  function getDefaultSelection(colors: ColorModel): ThemeSelection & { fallbackTheme: string } {
    const selectable = Object.keys(colors.groups).filter(name => isSelectableGroup(colors, name))
    const firstRegular = selectable.find(name => colors.groups[name]?.seasonal !== true && colors.groups[name]?.accessibility !== true) ?? selectable[0] ?? ''

    const defaultColor = colors.defaultColor || DEFAULT_THEME
    if (isSelectableGroup(colors, defaultColor)) {
      return { theme: defaultColor, mode: 'system', fallbackTheme: defaultColor }
    }

    const owner = findVariantOwner(colors, defaultColor)
    if (owner && isSelectableGroup(colors, owner.theme)) {
      return { ...owner, fallbackTheme: owner.theme }
    }

    return { theme: SYSTEM_THEME, mode: 'system', fallbackTheme: firstRegular }
  }

  /**
   * Turns the saved preferences (cookies, possibly from before the theme/mode
   * split) into a valid selection. A legacy theme preference holding a variant
   * id (`'dark'`, `'light'`, `'carnival'`) maps to its theme and, when no mode
   * was saved, to that variant's mode; a legacy `'system'` meant both automatic.
   * A name from before 2.0 (`'natal'`) counts as the current one, unless the
   * project has a theme called that.
   * Without a saved theme, `prefersContrast` (the system asks for more
   * contrast) picks the theme marked for it.
   */
  function normalizeThemeSelection(
    savedTheme: string | null | undefined,
    modePreference: string | null | undefined,
    colors: ColorModel,
    prefersContrast: boolean = false,
  ): ThemeSelection {
    const defaults = getDefaultSelection(colors)
    const themePreference = savedTheme && !isSelectableGroup(colors, savedTheme) ? currentThemeName(savedTheme) : savedTheme
    const contrastTheme = prefersContrast && !themePreference
      ? Object.keys(colors.groups).find(name => colors.groups[name]?.prefersContrast === true && isSelectableGroup(colors, name))
      : undefined
    let theme = contrastTheme ?? defaults.theme
    let impliedMode: ThemeModePreference = defaults.mode

    if (themePreference === SYSTEM_THEME) {
      theme = SYSTEM_THEME
      impliedMode = 'system'
    }
    else if (themePreference && isSelectableGroup(colors, themePreference)) {
      theme = themePreference
    }
    else if (themePreference) {
      const owner = findVariantOwner(colors, themePreference)
      if (owner && isSelectableGroup(colors, owner.theme)) {
        theme = owner.theme
        impliedMode = owner.mode
      }
    }

    // Without seasonal themes (e.g. `color.seasonal: false`), "by date" is
    // always the base theme — so say that, instead of a choice no picker lists.
    const hasSeasonal = Object.values(colors.groups).some(group => group.seasonal === true)
    if (theme === SYSTEM_THEME && !hasSeasonal && defaults.fallbackTheme) theme = defaults.fallbackTheme

    return { theme, mode: isModePreference(modePreference) ? modePreference : impliedMode }
  }

  /**
   * Active seasonal theme for today. When `mode` is given, only returns themes
   * that have a variant for that mode; when omitted, returns the first active
   * seasonal theme regardless of mode. When two seasons overlap, the shorter
   * one wins (Valentine's Day inside the Carnival weeks).
   */
  function getActiveSeasonalTheme(
    groups: Record<string, ResolvedThemeGroup>,
    mode?: ThemeMode,
    now: Date = new Date(),
    locale?: string,
  ): string | null {
    let found: string | null = null
    let shortest = Infinity

    for (const [name, group] of Object.entries(groups)) {
      if (name === SYSTEM_THEME) continue
      if (!group.variants.dark && !group.variants.light) continue
      if (mode !== undefined && !group.variants[mode]) continue
      const length = activeSeasonLength(group, now, locale)
      if (length === null || length >= shortest) continue
      found = name
      shortest = length
    }

    return found
  }

  /** Resolves `'system'` mode to a concrete one. */
  function resolveMode(mode: ThemeModePreference, prefersDark: boolean): ThemeMode {
    if (mode === 'system') return prefersDark ? 'dark' : 'light'
    return mode
  }

  /**
   * Resolves a selection to the concrete variant id to apply (`data-theme`).
   * The mode picks the variant; a theme with only the other variant uses that
   * one. `'system'` as theme means today's seasonal theme (one with a variant
   * for the mode), else the default theme.
   */
  function resolveThemeSelection(
    selection: ThemeSelection,
    colors: ColorModel,
    prefersDark: boolean,
    now: Date = new Date(),
    locale?: string,
  ): string {
    const mode = resolveMode(selection.mode, prefersDark)
    const { fallbackTheme } = getDefaultSelection(colors)

    const theme = selection.theme === SYSTEM_THEME
      ? getActiveSeasonalTheme(colors.groups, mode, now, locale) ?? fallbackTheme
      : selection.theme

    const pick = (name: string): string | null => {
      const variants = colors.groups[name]?.variants
      const id = variants?.[mode] ?? variants?.[mode === 'dark' ? 'light' : 'dark']
      return id && isColorTheme(colors.themes[id]) ? id : null
    }

    return pick(theme)
      ?? pick(fallbackTheme)
      ?? Object.keys(colors.themes).find(id => isColorTheme(colors.themes[id]))
      ?? DEFAULT_THEME
  }

  /** `normalizeThemeSelection` + `resolveThemeSelection`, straight from the saved preferences. */
  function resolveThemePreference(
    themePreference: string | null | undefined,
    modePreference: string | null | undefined,
    colors: ColorModel,
    prefersDark: boolean,
    now: Date = new Date(),
    locale?: string,
  ): string {
    return resolveThemeSelection(normalizeThemeSelection(themePreference, modePreference, colors), colors, prefersDark, now, locale)
  }

  return {
    SYSTEM_THEME,
    DEFAULT_THEME,
    isColorTheme,
    getEasterSunday,
    parseDatePart,
    getDateRange,
    isModePreference,
    isSelectableGroup,
    findVariantOwner,
    currentThemeName,
    getDefaultSelection,
    normalizeThemeSelection,
    getActiveSeasonalTheme,
    resolveMode,
    resolveThemeSelection,
    resolveThemePreference,
  }
}

export type ThemeResolver = ReturnType<typeof createThemeResolver>
