import type { ContrastLevel, ThemeEntry, ThemePalette } from './colors'

export interface ColorOptions {
  enabled: boolean
  apply: boolean
  /**
   * Initial choice for new visitors: a theme name (mode follows the OS), a
   * variant id like `'dark'` (that theme in that mode) or `'system'` (both
   * automatic). Default: `'dark'`. To start on a project's own brand, add
   * that theme to `themes` and put its name here. A value that matches no
   * available theme warns at build time and falls back to `'system'`.
   */
  defaultColor: string
  /**
   * Override or add themes. Use the grouped format
   * (`{ translations, icon, light: {...}, dark: {...} }`); the flat format
   * (`{ dark: true, primary, ... }`) still works but is deprecated.
   *
   * `venix` is the brand theme of Venix Sistemas: don't change its colors.
   * For another identity (a client's brand, say), add a new theme here and
   * set `defaultColor` to its name. Overriding Venix's colors logs a build
   * warning unless `allowVenixOverride` is `true`.
   */
  themes: Record<string, Partial<ThemeEntry>>
  /**
   * Preferred variant for each theme's icon when `icon` is an object
   * (`ThemeIconFormats`). Default: `'svg'`. Falls back to `'emote'` when the
   * theme doesn't define the chosen format, or when `icon` is just a string
   * (legacy format).
   */
  iconFormat: 'emote' | 'css' | 'svg'
  /**
   * Only save the theme cookies (`venix-theme-preference`, `venix-theme-mode`,
   * `venix-theme-resolved`) and the locale cookie after functional-cookie
   * consent is recorded (see `persistence.grant()`).
   * Default: `true`. Set `false` for apps without a consent banner (e.g. an
   * internal tool) so the chosen theme always survives a reload.
   */
  requireConsent: boolean
  /**
   * Seasonal themes (Carnival, Easter, Valentine's Day, Halloween, Christmas and any custom
   * one with `seasonal: true`). Default: `true`. With `false` they're
   * removed entirely: not listed in pickers and never applied by date.
   */
  seasonal: boolean
  /**
   * Accessibility themes (high contrast, protanopia, deuteranopia,
   * tritanopia, achromatopsia and any custom one with `accessibility: true`).
   * Default: `true`. With `false` they're removed entirely, and the system's
   * request for more contrast picks no theme.
   */
  accessibility: boolean
  /**
   * Override the colors of the `venix` theme without the build warning.
   * Default: `false`. Venix is the Venix Sistemas brand theme, so a project
   * with its own identity should add a theme instead (see `themes`).
   */
  allowVenixOverride: boolean
  /**
   * Experimental (v1.4.0). The contrast the semantic tokens (themes with
   * `tokens: true`) aim for: `'AA'` (text 4.5:1, outlines 3:1) or `'AAA'`
   * (text 7:1). The build warns, per theme variant, about every token pair
   * that falls short. `false` skips the warning but still generates the
   * tokens, as AA. Default: `'AA'`.
   */
  contrast: ContrastLevel | false
  /**
   * Keeps `<meta name="theme-color">` in step with the theme, so the browser
   * bar on phones and in installed apps follows it. `true` uses the variant's
   * `background`; a color name (`'primary'`, `'background2'`…) uses that one.
   * The tag is written by the pre-hydration script (right color on the first
   * paint, even for the automatic mode) and updated on every switch; remove
   * a `theme-color` your project writes itself, or there will be two.
   * Default: `false`.
   */
  themeColorMeta: boolean | ThemeColorName
  /**
   * Experimental. Also writes the AAA values (text 7:1) of the semantic
   * tokens inside `@media (prefers-contrast: more)`, so visitors who ask their
   * system for more contrast get it with no setting on the site. Only the
   * tokens that change are written, per theme variant (themes with
   * `tokens: true`). Best effort: a seed that can't reach 7:1 with black or
   * white keeps the best it can, without a build warning. Nothing to add when
   * `contrast` is already `'AAA'`. Costs build time (the scales are computed a
   * second time) and a little CSS. Default: `false`.
   */
  highContrast: boolean
  /**
   * Experimental. Adds a pencil to `<JadeThemeSwitcher>` that opens a panel
   * where the visitor changes the style of the theme in effect (bold panels, neutral tint, card
   * outlines) and its colors. Choices that
   * would make text hard to read are refused. Saved in a cookie under the same
   * consent rule as the theme (`requireConsent`). The color engine goes to the
   * browser, loaded only when needed. Default: `false`.
   */
  lab: boolean
  /**
   * Whether the hex values behind `useJade().tokens` (`all` and `current`) go
   * to the app, inside every page's HTML. The CSS variables don't need them.
   * `'auto'` sends them only when a source file of the app or of its layers
   * reads `tokens` (always in development). Set `true` when only a package or a
   * folder outside the app reads them, `false` to never send them. Default:
   * `'auto'`.
   */
  runtimeTokens: boolean | 'auto'
  /**
   * In production, keeps only the default theme's variants in the app's
   * stylesheet and gives each other theme a file of its own, asked for only by
   * who is on it (chosen, in season or asked for by the system): before the
   * first paint, or when switching to it. `false` keeps a single stylesheet,
   * for a tool or a test that switches the theme attribute on its own.
   * Default: `true`.
   */
  splitStyles: boolean
  /**
   * Whether the theme switch cross-fades with the browser's View Transitions
   * API. To animate, the browser renders and captures the whole page before
   * and after the switch; on a big page (a table of hundreds of rows) that
   * blocks for about a second. `'auto'` animates only while the page has at
   * most `transitionMaxNodes` elements, and stops animating after a
   * transition whose capture took more than 150 ms. `true` always animates,
   * `false` never does (and leaves the transition CSS out). Visitors with
   * `prefers-reduced-motion: reduce` never get the animation. Default: `'auto'`.
   */
  transition: boolean | 'auto'
  /**
   * With `transition: 'auto'`, the most elements a page may have for the
   * switch to animate. Default: `1500`.
   */
  transitionMaxNodes: number
  /**
   * Experimental. Colors that mean something by themselves and stay the same
   * on every theme: the rarity of an item, a game's elements, a medal. A
   * color (`gold: '#D4AF37'`) or a group of them (`rarity: { common:
   * '#9E9E9E', rare: '#2196F3' }`, named `rarity-common`, `rarity-rare`). Names
   * are lowercase, with digits and hyphens.
   *
   * Each one gets, on every theme variant and inside its bold and menu areas:
   * `--jade-fixed-<name>`, the color as given (fills, frames, glows);
   * `--jade-on-fixed-<name>`, white or black text over it;
   * `--jade-text-fixed-<name>`, the color as text, as given wherever it
   * already reaches the contrast level and moved only as far as needed where
   * it doesn't; `--jade-bg-fixed-<name>`, a soft background of it for text;
   * `--jade-border-fixed-<name>`, an outline at 3:1. `useJade().fixed` has
   * the colors as given, for a canvas. Default: `{}`.
   */
  fixed: FixedColorsOption
}

/** `color.fixed`: a color by name, or a group of them by name. */
export type FixedColorsOption = Record<string, string | Record<string, string>>

/** The themes' own stylesheets (`color.splitStyles`). */
export interface ThemeStyles {
  /** Their folder, relative to `app.cdnURL`/`app.baseURL`; each file is `<theme>.css`. */
  path: string
  /** The variants already in the app's own stylesheet. */
  critical: string[]
}

/** A color of a theme variant that can drive `theme-color`: `'background'`, `'primary'`… */
export type ThemeColorName = keyof ThemePalette
