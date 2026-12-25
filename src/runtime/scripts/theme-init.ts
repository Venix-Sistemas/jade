// runtime/scripts/theme-init.ts
// The imports below end in .js on purpose: the module itself loads this file in Node (init-script.ts), where the published copy needs the extension.
import type { ResolvedTheme } from '../../shared/types'
import { createThemeResolver } from '../../shared/utils/theme-resolver.js'
import type { ThemeResolver } from '../../shared/utils/theme-resolver'
import { toInlineScriptJson } from '../../shared/utils/inline-script.js'
import {
  THEME_PREFERENCE_COOKIE,
  THEME_MODE_COOKIE,
  THEME_RESOLVED_COOKIE,
  THEME_COOKIE_MAX_AGE,
  COOKIE_CONSENT_STORAGE_KEY,
  SCROLLBAR_COOKIE,
  CURSOR_COOKIE,
  FONT_COOKIE,
  SCROLLBAR_ATTRIBUTE,
  CURSOR_ATTRIBUTE,
  FONT_ATTRIBUTE,
  THEME_ATTRIBUTE,
  THEME_CLASS_PREFIX,
  LEGACY_THEME_ATTRIBUTE,
  LEGACY_SCROLLBAR_ATTRIBUTE,
  LEGACY_CURSOR_ATTRIBUTE,
  LEGACY_FONT_ATTRIBUTE,
  THEME_STYLES_ATTRIBUTE,
} from '../../shared/constants.js'

declare global {
  interface Window {
    __VENIX_INITIAL_THEME__?: string
  }
}

export interface InitThemeOptions {
  /** See `color.requireConsent` — when `false`, the theme cookies are always written. */
  requireConsent: boolean
  cookies: { preference: string, mode: string, resolved: string, scrollbar: string, cursor: string, font: string }
  /** In seconds. */
  cookieMaxAge: number
  consentStorageKey: string
  /** The `<html>` attributes: the applied theme, and the ones that switch the custom scrollbar, cursor and font off. */
  attributes: { theme: string, scrollbar: string, cursor: string, font: string }
  /** Prefix of the theme's class on `<html>`. */
  classPrefix: string
  /** The names up to 1.5, written too (`legacyNames`); `null` when off. */
  legacy: { theme: string, scrollbar: string, cursor: string, font: string } | null
  /** The color of each variant that drives `<meta name="theme-color">` (`color.themeColorMeta`), or `null` to leave the tag alone. */
  themeColor: string | null
  /**
   * How to tell the site's language, for a season with dates of its own in
   * some (`localeDateRanges`); `null` when no theme has them.
   */
  locale: InitLocaleOptions | null
  /** `color.splitStyles`: the folder of the themes' own stylesheets and the variants that have none; `null` when there is only one stylesheet. */
  styles: { href: string, critical: string[], attribute: string } | null
}

export interface InitLocaleOptions {
  /** `translation.locale`, which wins over everything. */
  forced: string
  /** Whether the translation module detects the visitor's language. */
  enabled: boolean
  fallback: string
  cookie: string
  /** The locales the theme names are translated to. */
  available: string[]
  /** `app.baseURL`, left out of the URL's language prefix. */
  base: string
}

/**
 * Runs as an inline script in `<head>`, injected via Nitro's `render:html`
 * hook by the `runtime/nitro/theme-init.ts` plugin (see
 * `setup/register-plugins.ts`) — BEFORE the Vue bundle, to avoid a
 * wrong-theme flash before hydration (SSR doesn't know the user's real
 * light/dark preference when the mode is 'system', nor does it have
 * `matchMedia`).
 *
 * Because it runs this way, this function (only this function — the rest of
 * the file, including the type imports, is erased by TypeScript and never
 * reaches the browser) has to be 100% self-contained: `initTheme.toString()`
 * gets serialized and executed as a standalone IIFE, so anything from another
 * module would be a `ReferenceError` on the client. Everything it needs comes
 * in as arguments instead: the theme-resolution rule as the (equally
 * self-contained) `createThemeResolver` factory, and the cookie names and
 * settings from `shared/constants.ts` in `options`.
 */
export default function initTheme(
  createThemeResolver: () => ThemeResolver,
  themeData: ResolvedTheme,
  options: InitThemeOptions,
): void {
  const resolver = createThemeResolver()
  const { requireConsent, cookies, cookieMaxAge, consentStorageKey, attributes, classPrefix, legacy } = options

  function hasCookieConsent(): boolean {
    if (typeof localStorage === 'undefined') return false

    const consentData = localStorage.getItem(consentStorageKey)
    if (!consentData) return false

    try {
      const consent = JSON.parse(consentData)
      return consent?.functionality === true
    }
    catch {
      return false
    }
  }

  function getCookie(name: string): string | null {
    const match = document.cookie.match(new RegExp('(^|; )' + name + '=([^;]+)'))
    const cookieValue = match?.[2]

    return cookieValue ? decodeURIComponent(cookieValue) : null
  }

  function setCookieIfConsented(name: string, value: string): void {
    if (!requireConsent || hasCookieConsent()) {
      document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${cookieMaxAge}; SameSite=Lax`
    }
  }

  // The same steps as `useThemeLocale`: forced, cookie, URL prefix, browser
  function siteLocale(): string | undefined {
    const config = options.locale
    if (!config) return undefined
    const { forced, enabled, fallback, available } = config

    const match = (requested: string | null | undefined): string | undefined => {
      if (!requested) return undefined
      const wanted = requested.toLowerCase()
      return available.find(name => name.toLowerCase() === wanted)
        ?? available.find(name => name.toLowerCase().split('-')[0] === wanted.split('-')[0])
    }

    if (forced) return match(forced) ?? fallback
    if (!enabled) return fallback
    const saved = getCookie(config.cookie)
    if (saved) return match(saved) ?? fallback

    const path = typeof location === 'undefined' ? '' : location.pathname.slice(config.base.length)
    const browser = typeof navigator === 'undefined' ? '' : navigator.language
    const segment = path.split('/').find(Boolean)
    // A language prefix, not a page that starts like one (`it-services`)
    const prefix = segment && /^[a-z]{2,3}(?:-(?:[a-z]{2}|\d{3}|hans|hant))?$/i.test(segment) ? segment : undefined
    return match(prefix) ?? match(browser) ?? fallback
  }

  const colors = {
    themes: themeData.colors?.themes || {},
    groups: themeData.colors?.groups || {},
    defaultColor: themeData.colors?.defaultColor,
  }

  const html = document.documentElement

  const preference = getCookie(cookies.preference)
  const modePreference = getCookie(cookies.mode)
  const resolvedCookie = getCookie(cookies.resolved)
  const systemPrefersDark = typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-color-scheme: dark)').matches

  // For a visitor who never picked a theme (see `normalizeThemeSelection`)
  const systemPrefersContrast = typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-contrast: more)').matches

  const selection = resolver.normalizeThemeSelection(preference, modePreference, colors, systemPrefersContrast)

  // Always recomputed, never taken from the resolved cookie: with theme or
  // mode 'system' that cookie can be from another season or from before the
  // OS switched modes. The cookie is only refreshed below.
  const theme = resolver.resolveThemeSelection(selection, colors, systemPrefersDark, new Date(), siteLocale())

  html.classList.add(classPrefix + theme)
  html.setAttribute(attributes.theme, theme)
  if (legacy) {
    html.classList.add(theme)
    html.setAttribute(legacy.theme, theme)
  }
  window.__VENIX_INITIAL_THEME__ = theme

  // `color.splitStyles`: a theme with a stylesheet of its own gets its `<link>`
  // written by the parser, which holds the first paint in every browser.
  const styles = options.styles
  if (styles && !styles.critical.includes(theme)) {
    const name = Object.keys(colors.groups).find(group => Object.values(colors.groups[group]!.variants).includes(theme))
    if (name) {
      document.write('<link rel="stylesheet" href="' + styles.href.replace(/"/g, '&quot;') + name + '.css" ' + styles.attribute + '="' + name + '">')
      // Not an `onerror` attribute: a strict Content-Security-Policy blocks
      // those, nonce or not. Nothing can fail before this line runs.
      const link = document.querySelector<HTMLLinkElement>('link[' + styles.attribute + ']')
      if (link) link.onerror = () => link.setAttribute(styles.attribute + '-failed', '')
    }
  }

  // `theme-color`, so the browser bar has the theme's color on the first
  // paint. This script is the first thing in `<head>`, so it writes the tag
  // itself (the one `useJade` keeps up to date on each switch).
  const themeColor = options.themeColor
  const barColor = themeColor ? (colors.themes[theme] as Record<string, string | undefined> | undefined)?.[themeColor] : undefined
  if (barColor && barColor.charAt(0) === '#') {
    const meta = document.createElement('meta')
    meta.setAttribute('name', 'theme-color')
    meta.setAttribute('content', barColor)
    document.head.appendChild(meta)
  }

  // The custom scrollbar/cursor/font the visitor turned off, before the
  // first paint too, so they don't show for a moment and then disappear.
  for (const toggle of ['scrollbar', 'cursor', 'font'] as const) {
    if (getCookie(cookies[toggle]) !== 'off') continue
    html.setAttribute(attributes[toggle], 'off')
    if (legacy) html.setAttribute(legacy[toggle], 'off')
  }

  if (resolvedCookie !== theme) {
    setCookieIfConsented(cookies.resolved, theme)
  }

  // The theme cookie is left to the page: it is only written for a theme the
  // visitor picked, so the automatic one never counts as a choice.
  if (!modePreference) {
    setCookieIfConsented(cookies.mode, selection.mode)
  }
}

export function createInitThemeOptions(requireConsent: boolean, themeColor: string | null = null, legacyNames = true, locale: InitLocaleOptions | null = null, styles: { href: string, critical: string[] } | null = null): InitThemeOptions {
  return {
    styles: styles && { ...styles, attribute: THEME_STYLES_ATTRIBUTE },
    requireConsent,
    themeColor,
    locale,
    cookies: {
      preference: THEME_PREFERENCE_COOKIE,
      mode: THEME_MODE_COOKIE,
      resolved: THEME_RESOLVED_COOKIE,
      scrollbar: SCROLLBAR_COOKIE,
      cursor: CURSOR_COOKIE,
      font: FONT_COOKIE,
    },
    cookieMaxAge: THEME_COOKIE_MAX_AGE,
    consentStorageKey: COOKIE_CONSENT_STORAGE_KEY,
    attributes: { theme: THEME_ATTRIBUTE, scrollbar: SCROLLBAR_ATTRIBUTE, cursor: CURSOR_ATTRIBUTE, font: FONT_ATTRIBUTE },
    classPrefix: THEME_CLASS_PREFIX,
    legacy: legacyNames
      ? { theme: LEGACY_THEME_ATTRIBUTE, scrollbar: LEGACY_SCROLLBAR_ATTRIBUTE, cursor: LEGACY_CURSOR_ATTRIBUTE, font: LEGACY_FONT_ATTRIBUTE }
      : null,
  }
}

/**
 * Only what the script's theme resolution reads, so the HTML doesn't carry
 * every color, translation and icon of every theme on each response: the
 * name, variants, `seasonal`, its dates and accessibility flags of each group, and per variant
 * whether it is a color theme (`isColorTheme` looks at `primary` and
 * `background`). `defaultColor` stays as is.
 */
export function toInitThemeData(themeData: ResolvedTheme, themeColor: string | null = null): ResolvedTheme {
  const { themes = {}, groups = {}, defaultColor } = themeData.colors ?? {}

  const slimThemes: ResolvedTheme['colors']['themes'] = {}
  for (const [id, colors] of Object.entries(themes)) {
    const { primary, background } = colors
    // plus the one color `theme-color` follows, when it is on
    const bar = themeColor ? (colors as Record<string, string | undefined>)[themeColor] : undefined
    slimThemes[id] = { ...(themeColor && bar && { [themeColor]: bar }), ...(primary && { primary }), ...(background && { background }) }
  }

  const slimGroups: ResolvedTheme['colors']['groups'] = {}
  for (const [name, { variants, seasonal, dateRange, localeDateRanges, accessibility, prefersContrast }] of Object.entries(groups)) {
    slimGroups[name] = { variants, ...(seasonal !== undefined && { seasonal }), ...(dateRange && { dateRange }), ...(localeDateRanges && { localeDateRanges }), ...(accessibility && { accessibility }), ...(prefersContrast && { prefersContrast }) }
  }

  return { colors: { themes: slimThemes, groups: slimGroups, defaultColor } } as ResolvedTheme
}

/** The source of the script's two functions: as they are, or minified by the module's setup. */
export interface InitScriptSources {
  init: string
  resolver: string
}

/** The inline script's source: `initTheme` as an IIFE, with its arguments serialized. */
export function renderInitThemeScript(themeData: ResolvedTheme, options: InitThemeOptions, sources?: InitScriptSources): string {
  const { init, resolver } = sources ?? { init: initTheme.toString(), resolver: createThemeResolver.toString() }
  return `(${init})(${resolver},${toInlineScriptJson(toInitThemeData(themeData, options.themeColor))},${toInlineScriptJson(options)})`
}
