export interface ThemeTranslations {
  [locale: string]: string
}

export interface ThemeIconFormats {
  /** Emoji, always present — fallback when the preferred format doesn't exist. */
  emote: string
  /** Iconify icon name (e.g. 'mdi:sun-compass'), no animation (@nuxt/icon in CSS mode). */
  css?: string
  /** Iconify icon name (e.g. 'line-md:sunny-filled-loop'), animated (@nuxt/icon in SVG mode). */
  svg?: string
}

/** Light or dark — the two variants every theme can have. */
export type ThemeMode = 'light' | 'dark'

/** The user's mode choice: a fixed mode, or `'system'` to follow the OS. */
export type ThemeModePreference = ThemeMode | 'system'

/** The color slots of a theme variant — each becomes a `--jade-<name>` CSS variable. */
export interface ThemePalette {
  primary?: string
  secondary?: string
  accent?: string
  error?: string
  info?: string
  success?: string
  warning?: string
  background?: string
  background2?: string
  background3?: string
}

/** Token name → step of a generated scale (`'neutral-3'`, `'primary-9'`; 1–12). */
export type TokenOverrides = Record<string, string>

/** One light/dark variant of a theme (`ThemeDefinition.light` / `.dark`). */
export interface ThemeVariant extends ThemePalette {
  /**
   * The value applied to `<html data-jade-theme>` (and class) and used as the
   * Vuetify theme name. Default: `<theme>-<mode>` (e.g. `carnaval-light`).
   */
  id?: string
  /** `ThemeMeta.neutralTint` for this variant only; wins over the theme's. */
  neutralTint?: boolean | 'vivid'
  /** `ThemeMeta.surfaces` for this variant only; wins over the theme's. */
  surfaces?: ThemeSurfaces
  /** `ThemeMeta.borders` for this variant only; wins over the theme's. */
  borders?: ThemeBorders
  /** `ThemeMeta.menu` for this variant only; wins over the theme's. */
  menu?: ThemeMenu
  /** `ThemeMeta.backgroundTone` for this variant only; wins over the theme's. */
  backgroundTone?: BackgroundTone
  /** `ThemeMeta.neutralBackgrounds` for this variant only; wins over the theme's. */
  neutralBackgrounds?: boolean
}

/** What a theme is called, how it's drawn and when it's active — shared by both variants. */
export interface ThemeMeta {
  seasonal?: boolean
  /**
   * An accessibility theme (high contrast, color blindness): pickers list it
   * in a section of its own, and `color.accessibility: false` removes it.
   */
  accessibility?: boolean
  /**
   * The theme a visitor who never picked one gets while their system asks for
   * more contrast (`prefers-contrast: more`).
   */
  prefersContrast?: boolean
  /** `'AAA'` places this theme's tokens at 7:1, whatever `color.contrast` says. */
  contrast?: 'AAA'
  /**
   * Inclusive range, wrapping across year-end when `end` < `start`. Each bound
   * is a fixed `MM-DD` date or a movable one relative to Easter Sunday
   * (`easter`, `easter-47`, `easter+1`).
   */
  dateRange?: {
    start: string
    end: string
  }
  /**
   * Other dates for visitors who see the site in a given language, for a
   * holiday that isn't on the same day everywhere. Keys are locales
   * (`'pt-BR'`) or languages (`'pt'`); `dateRange` serves the others.
   */
  localeDateRanges?: Record<string, { start: string, end: string }>
  translations?: ThemeTranslations
  /** A plain emoji ('🎨') or an object with per-format variants — see `ThemeIconFormats`. */
  icon?: string | ThemeIconFormats
  /**
   * Experimental (v1.4.0). Also generates the semantic color tokens
   * (`--jade-text-primary`, `--jade-fill-primary`, `--jade-bg-subtle`…)
   * from the variant's `primary`, `secondary` and `background`, next to the
   * usual `--jade-<name>` color variables, which stay unchanged. Default: `false`.
   *
   * An object also turns them on and re-points individual tokens at another
   * step (1–12) of the generated scales, so a surface can be stronger or
   * weaker without a fixed color: `{ 'bg-subtle': 'neutral-3' }`. Steps are
   * the same in light and dark, so one entry covers both modes, and the
   * contrast check runs on the result. `on-<role>` can't be overridden.
   */
  tokens?: boolean | TokenOverrides
  /**
   * Only with `tokens`. The neutral tokens (`bg`, `bg-subtle`, `text`,
   * `border`…) lean slightly toward the hue of `primary` by default, so the
   * theme feels of one piece; a `background` with a color of its own keeps
   * its hue instead, and its surfaces gain more of it the farther from the
   * page. `false` makes them plain grays, like a theme built on
   * `background2`/`background3` greys. Contrast is the same either way. The
   * backgrounds the theme writes stay: `neutralBackgrounds` grays them.
   *
   * `'vivid'` goes the other way: the page (`bg`) stays exactly as set, but
   * every other neutral takes the hue of `primary` at a clearly visible
   * strength, even over a `background` that has a color of its own: cards and panels
   * (`bg-subtle`, `bg-muted`) come out tinted, borders colored, text a deep
   * tone of the hue. For a light theme on a white page that still reads as
   * colorful. Contrast is the same as the default. Default: `true` on a dark
   * variant; a light one that doesn't set it gets `surfaces: 'bold'`, whose
   * neutrals are the `'vivid'` ones.
   */
  neutralTint?: boolean | 'vivid'
  /**
   * Only with `tokens`. How much of the page the theme's own color takes, a
   * preference of the design rather than of the visitor:
   *
   * - `'soft'`: the neutrals lean slightly toward `primary`, as
   *   `neutralTint: true`. What a dark variant looks like by default.
   * - `'vivid'`: `neutralTint: 'vivid'`. The page stays as the `background`;
   *   cards, borders and text take the hue of `primary` at a visible strength.
   * - `'bold'` (default of a light variant that sets no `neutralTint`):
   *   `'vivid'` (or the `neutralTint` set) plus a **scope** for areas painted in the brand
   *   color (a side menu, a header, some cards). Inside an element with
   *   `data-jade-surface="bold"` the neutral and role tokens (`--jade-bg`,
   *   `--jade-text`, `--jade-fill-primary`…) are redefined on a deep tone of
   *   `primary`, so what you put in it adapts by itself. Nested panels get
   *   darker, text is white (or black over a light seed), contrast is the
   *   same as everywhere else. With Vuetify, each such variant also
   *   registers a `<variant>-bold` theme for `<v-navigation-drawer theme>`,
   *   `<v-card theme>`… The page itself is not painted: you choose where.
   *
   * `'soft'` and `'vivid'` win over `neutralTint`; with `'bold'`, a `neutralTint`
   * that is set still chooses the page's neutrals.
   */
  surfaces?: ThemeSurfaces
  /**
   * Only with `tokens`. How much the outlines of cards, panels and menus stand
   * out:
   *
   * - `'default'`: a line clearly apart from the surface it surrounds.
   * - `'soft'`: a line close to the color of the card, for a calm look. On a
   *   dark theme, where a lighter line around a tinted card reads as a neon
   *   glow, this turns it off. It sets `--jade-border` and
   *   `--jade-border-<role>`, also inside a bold scope. Form field outlines
   *   (`border-strong`) and the focus ring keep their contrast.
   *
   * Default: `'default'`.
   */
  borders?: ThemeBorders
  /**
   * Only with `tokens`. How much brand color a side menu takes: an element with
   * `data-jade-surface="menu"`, whose tokens are redefined for what is inside.
   *
   * - `'plain'`: no brand color: black on a dark variant, white on a light one,
   *   in grays. Only when asked for.
   * - `'faint'`: the page's own tone with a trace of `primary`, barely set apart.
   *   On a `background` with a color of its own, that hue instead, with the
   *   selected item in the `primary`'s.
   * - `'soft'`: a light tone of `primary` (`bg-primary`), with the page's text.
   * - `'bold'`: the panel of the bold scope, also on a theme that isn't bold.
   *
   * Default: `'bold'` on a bold variant, else `'faint'` on a dark one and
   * `'soft'` on a light one.
   */
  menu?: ThemeMenu
  /**
   * The color of the page (`background`), and only of it: cards and the other
   * surfaces keep coming from the theme's own `background`.
   *
   * - `'theme'` (default): the color the theme writes.
   * - `'neutral'`: the same lightness in gray.
   * - `'brand'`: the same lightness with a trace of `primary`, as a seasonal
   *   theme's page has. A gray `primary` gives a gray page.
   */
  backgroundTone?: BackgroundTone
  /**
   * `true`: the backgrounds the theme writes (`background`, `background2`,
   * `background3`) turn gray at the same lightness, so a seasonal theme's
   * tinted page and Vuetify surfaces (menus, drawers, dialogs) come out
   * clean with no colors to rewrite. With `neutralTint: false`, nothing of
   * the theme's hue is left outside the brand and status colors. A
   * `backgroundTone` that is set still chooses the page. Default: `false`.
   */
  neutralBackgrounds?: boolean
}

/** The color of the page itself. See `ThemeMeta.backgroundTone`. */
export type BackgroundTone = 'theme' | 'neutral' | 'brand'

/** How much brand color a side menu takes. See `ThemeMeta.menu`. */
export type ThemeMenu = 'plain' | 'faint' | 'soft' | 'bold'

/** How much the card and menu outlines stand out. See `ThemeMeta.borders`. */
export type ThemeBorders = 'default' | 'soft'

/** How much of the page a theme paints in its own color. See `ThemeMeta.surfaces`. */
export type ThemeSurfaces = 'soft' | 'vivid' | 'bold'

/**
 * A theme in the grouped format: shared metadata plus a `light` and/or a
 * `dark` variant. The user picks the theme and the mode independently; the
 * applied colors are the variant matching the mode.
 */
export interface ThemeDefinition extends ThemeMeta {
  light?: ThemeVariant
  dark?: ThemeVariant
}

/**
 * A single concrete set of colors, flagged light or dark. This is how
 * resolved variants are stored (`ColorsConfig.themes`), and also the legacy
 * flat config format — deprecated in `color.themes` in favor of
 * `ThemeDefinition`.
 */
export interface ThemeColors extends ThemeMeta, ThemePalette {
  dark?: boolean
  /**
   * Set by the module, not by a project: the theme's own `background` when
   * `backgroundTone` painted the page another color. Cards and the other
   * surfaces are still generated from it.
   */
  surfaceBase?: string
}

/** An entry of `color.themes`: the grouped format, or the deprecated flat one. */
export type ThemeEntry = ThemeDefinition | ThemeColors

/** A selectable theme after resolution: its metadata and the ids of its variants. */
export interface ResolvedThemeGroup extends ThemeMeta {
  variants: Partial<Record<ThemeMode, string>>
  /** Added by the project in `color.themes`, not shipped with the module. */
  custom?: boolean
}

/** Label and icon of a mode option (`'system'`, `'light'`, `'dark'`). */
export interface ThemeModeLabel {
  translations?: ThemeTranslations
  icon?: string | ThemeIconFormats
}

/** The contrast level the semantic tokens aim for: WCAG AA (4.5:1 for text) or AAA (7:1). */
export type ContrastLevel = 'AA' | 'AAA'

export interface ColorsConfig {
  enabled: boolean
  defaults: boolean
  /** Contrast target of the semantic tokens and their build check (`color.contrast`). Build time only. */
  contrast?: ContrastLevel | false
  /** Also write the AAA token values for `prefers-contrast: more` (`color.highContrast`). Build time only. */
  highContrast?: boolean
  /** The visitor may customize the colors (`color.lab`). Build time only. */
  lab?: boolean
  /** Whether the theme switch may animate (`color.transition`); `false` leaves the View Transition CSS out. Build time only. */
  transition?: boolean | 'auto'
  /** `color.fixed`, checked and flattened: `#RRGGBB` by name (`rarity-rare`). Build time only. */
  fixed?: Record<string, string>
  /**
   * The variants (ids in `themes`) whose tokens are the module's own default
   * for its built-in themes, not something the project asked for with
   * `tokens` or `experimental`. In 1.x Vuetify keeps its own surfaces on them,
   * so those don't change under existing projects, and the build doesn't warn
   * about their contrast. Build time
   * only. Removed in 2.0, when the tokens become the only model.
   */
  defaultTokens?: string[]
  /** Initial choice for new visitors: a theme name, a variant id (`'dark'`) or `'system'`. */
  defaultColor: string
  /** Every concrete color variant, by id — what `data-theme` receives. */
  themes: Record<string, ThemeColors>
  /** The selectable themes (plus the `'system'` placeholder), each pointing at its variants. */
  groups: Record<string, ResolvedThemeGroup>
  /** Labels and icons for the mode picker. */
  modes: Record<string, ThemeModeLabel>
}
