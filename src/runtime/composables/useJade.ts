// runtime/composables/useJade.ts
import { computed, effectScope, watch } from 'vue'
import { onNuxtReady, useNuxtApp, useRuntimeConfig, useState } from '#app'
import { DEFAULT_LOCALE, COOKIE_PREFERENCES_UPDATED_EVENT, COOKIE_CONSENT_STORAGE_KEY, THEME_APPLIED_EVENT, SYSTEM_THEME, SCROLLBAR_ATTRIBUTE, CURSOR_ATTRIBUTE, FONT_ATTRIBUTE, THEME_ATTRIBUTE, themeClass, THEME_PREFERENCE_COOKIE, THEME_MODE_COOKIE, SCROLLBAR_COOKIE, CURSOR_COOKIE, FONT_COOKIE } from '../../shared/constants'
import { useThemeCookies } from './useThemeCookies'
import { useThemeLocale } from './useThemeLocale'
import { useThemeSeasonal } from './useThemeSeasonal'
import { useThemeColors } from './useThemeColors'
import { useThemePaint } from './useThemePaint'
import { hasCookieConsent } from '../../shared/utils/consent'
import { themeColorOf } from '../../shared/utils/theme-color'
import { pendingThemeStyles, themeStylesHref } from '../../shared/utils/theme-styles'
import { buildResolvedTheme } from '../../shared/utils/theme-config'
import { createThemeTransition } from '../../shared/utils/theme-transition'
import { findVariantOwner, isModePreference, isSelectableGroup, normalizeThemeSelection, resolveMode, resolveThemeSelection } from '../../shared/utils/theme-resolve'
import type { ThemeSelection } from '../../shared/utils/theme-resolve'
import type { ThemeIconFormat } from '../../shared/utils/icon'
import type { AppliedColors, ThemeCustomization, FixedColors, FixedTokenName, ThemeMode, ThemeModePreference, ThemeName, ThemeOrVariantName, TokenName, LayerTokenName } from '../../shared/types'

/**
 * State and actions, with no side effects of its own: every `useJade()`
 * call builds one, and they all agree because the state lives in `useState`.
 * The effects (applying the theme, persisting it, OS/date listeners) are
 * installed once per app by `installThemeEffects`.
 */
function createThemeCore() {
  const config = useRuntimeConfig()
  const themeConfig = config.public.venixJade

  const theme = buildResolvedTheme(themeConfig)

  const shouldApplyColors = themeConfig?.applyColors !== false && theme.colors.defaults !== false

  // Cookies — the locale cookie is the same one used by routing i18n
  // solutions (e.g. @nuxtjs/i18n defaults to 'i18n_redirected', same as
  // ours), so theme-name translations automatically follow the app's locale.
  const cookies = useThemeCookies({
    localeCookieName: themeConfig?.localeCookie,
    requireConsent: themeConfig?.requireConsent !== false,
  })

  // Cookie consent — shared via useState for the same reason as `preference`
  // (multiple calls to useJade() must agree on the current state).
  // `venix-theme-preference`/`venix-theme-resolved` are only written when
  // this is `true` (see useThemeCookies.ts).
  const hasConsent = useState<boolean>('venix-cookie-consent', () =>
    typeof window !== 'undefined' && hasCookieConsent(),
  )

  const locale = useThemeLocale(theme, cookies.localeCookie, {
    enabled: themeConfig?.enabled?.translation !== false,
    forcedLocale: themeConfig?.locale,
    defaultLocale: themeConfig?.defaultLocale || DEFAULT_LOCALE,
    canPersist: cookies.canPersist,
  })

  const seasonal = useThemeSeasonal(theme, locale.currentLocale)

  const colors = useThemeColors(theme, locale.translate, (themeConfig?.iconFormat as ThemeIconFormat) || 'svg')

  // Preference state — the theme (`'system'` = by date) and the mode
  // (`'system'` = by OS) are chosen independently. Shared via useState so
  // multiple calls to useJade() (e.g. the page and
  // <JadeThemeSwitcher>) stay in sync instead of each getting its own
  // disconnected copy. `normalizeThemeSelection` also migrates cookies saved
  // before the theme/mode split (e.g. a theme cookie of `'dark'`).
  const readCookieSelection = (): ThemeSelection =>
    normalizeThemeSelection(cookies.preferenceCookie.value, cookies.modeCookie.value, theme.colors)

  const initialSelection = readCookieSelection()
  const preference = useState<string>('venix-theme-preference', () => initialSelection.theme)
  // Whether the visitor picked the theme. Until then it is the default, or the
  // contrast theme their system asks for, and it isn't saved.
  const themeChosen = useState<boolean>('jade-theme-chosen', () => !!cookies.preferenceCookie.value)
  const chosenPreference = (name: string = preference.value): string | null => themeChosen.value ? name : null
  const modePreference = useState<ThemeModePreference>('venix-theme-mode', () => initialSelection.mode)

  const currentSelection = (): ThemeSelection => ({ theme: preference.value, mode: modePreference.value })

  // The custom scrollbar, cursor and font: on unless the visitor turned them
  // off, and only switchable when the project has them on (`scrollbar`/
  // `cursor` modules, `typography` with custom fonts). Shared via useState
  // like `preference`.
  const requireConsent = themeConfig?.requireConsent !== false
  const scrollbarAvailable = themeConfig?.enabled?.scrollbar !== false
  const cursorAvailable = themeConfig?.enabled?.cursor !== false
  const fontAvailable = themeConfig?.enabled?.customFont === true
  const scrollbarEnabled = useState<boolean>('venix-scrollbar', () => cookies.scrollbarCookie.value !== 'off')
  const cursorEnabled = useState<boolean>('venix-cursor', () => cookies.cursorCookie.value !== 'off')
  const fontEnabled = useState<boolean>('venix-font', () => cookies.fontCookie.value !== 'off')

  // Turned off = the attribute set to 'off' on `<html>`, which the generated
  // CSS checks (see shared/css/scrollbar.ts, cursor.ts and typography.ts).
  const applyToggles = () => {
    if (typeof document === 'undefined') return
    const html = document.documentElement
    const flags: Array<[string, boolean]> = [
      [SCROLLBAR_ATTRIBUTE, scrollbarEnabled.value],
      [CURSOR_ATTRIBUTE, cursorEnabled.value],
      [FONT_ATTRIBUTE, fontEnabled.value],
    ]
    for (const [attribute, enabled] of flags) {
      if (enabled) html.removeAttribute(attribute)
      else html.setAttribute(attribute, 'off')
    }
  }

  const persistToggles = () => cookies.persistTogglesIfConsented({
    scrollbar: scrollbarEnabled.value,
    cursor: cursorEnabled.value,
    font: fontEnabled.value,
  })

  // Bumped whenever something theme resolution depends on changes outside
  // Vue's reactivity (OS color scheme, the date rolling over to a new day),
  // so the computeds below don't stay stuck on a stale result. Shared, since
  // only the effects installed once per app bump it.
  const environmentVersion = useState<number>('jade-theme-environment', () => 0)

  const getPrefersDark = (): boolean => typeof window !== 'undefined'
    ? window.matchMedia('(prefers-color-scheme: dark)').matches
    : true

  const getResolvedTheme = (selection: ThemeSelection = currentSelection()): string =>
    resolveThemeSelection(selection, theme.colors, getPrefersDark(), new Date(), locale.currentLocale.value)

  // `color.themeColorMeta`: the browser bar follows the theme. The pre-hydration
  // script wrote the tag; this keeps it in step on each switch (and writes it
  // if the script didn't, e.g. a page without the Nitro plugin).
  const applyThemeColorMeta = (variantId: string) => {
    const colorName = themeConfig?.themeColorMeta
    if (!colorName) return
    const color = themeColorOf(theme.colors.themes as Record<string, Partial<Record<string, string>>>, variantId, colorName)
    if (!color) return

    let meta = document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]:not([media])')
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'theme-color'
      document.head.append(meta)
    }
    meta.content = color
  }

  // `color.splitStyles`: the stylesheet a variant still waits for, if any
  const waitingFor = (variantId: string): HTMLLinkElement | null => {
    const styles = themeConfig?.themeStyles
    return styles ? pendingThemeStyles(styles, themeStylesHref(styles, config.app), variantId, theme.colors.groups) : null
  }

  const apply = (selection: ThemeSelection) => {
    if (!shouldApplyColors) return

    const resolved = getResolvedTheme(selection)

    if (typeof document !== 'undefined') {
      // Switching before its colors arrive would show the page without them:
      // the current ones stay until then, or for good if the file fails (the
      // next switch asks for it again)
      const pending = waitingFor(resolved)
      if (pending) {
        // Whatever is selected by then: it may have changed again
        pending.addEventListener('load', () => applyWithTransition(currentSelection()), { once: true })
        return
      }

      const html = document.documentElement
      html.classList.remove(...colors.themeValues.value.map(themeClass))
      html.classList.add(themeClass(resolved))
      html.setAttribute(THEME_ATTRIBUTE, resolved)
      window.__JADE_INITIAL_THEME__ = resolved
      applyThemeColorMeta(resolved)

      // Synchronous, on purpose — see the THEME_APPLIED_EVENT comment in
      // shared/constants.ts for why integrations (e.g. Vuetify) should
      // listen for this event instead of watching `theme.preference` with
      // their own `watch()`.
      window.dispatchEvent(new CustomEvent<string>(THEME_APPLIED_EVENT, { detail: resolved }))
    }
  }

  // Animates the theme switch with the View Transitions API (the browser's
  // native cross-fade) when `color.transition` allows it on this page (see
  // shared/utils/theme-transition.ts); otherwise the switch is instant. Either
  // way `apply` runs once, synchronously from the browser's point of view, so
  // THEME_APPLIED_EVENT (and Vuetify with it) behaves the same.
  const themeTransition = createThemeTransition({
    mode: themeConfig?.transition ?? 'auto',
    maxNodes: themeConfig?.transitionMaxNodes,
  })

  const applyWithTransition = (selection: ThemeSelection) => {
    // During the transition, Chromium-based browsers revert to the OS
    // default cursor instead of the custom one. The custom cursor is defined
    // on `html` and inherited by `body` (see shared/css/cursor.ts) — pinning
    // the computed value via inline style on `body` guarantees, with the
    // highest possible specificity, that the right cursor keeps showing even
    // if the browser ignores the inherited one during the animation.
    // Elements with their own cursor rule (buttons, links, text fields) are
    // unaffected — a rule that matches the element directly always wins over
    // inheritance, with or without `!important` on either side.
    //
    // `getComputedStyle` forces a synchronous style recalculation — only
    // worth paying that cost (right in the middle of the transition) when
    // the project actually has a custom cursor enabled; otherwise the
    // result would always be 'auto' and this whole block would be wasted work.
    // (Read from the runtime config: the cursor options only exist at build time.)
    // The pin only happens when the switch animates, and is always removed
    // when the animation ends or is aborted: a switch without animation
    // leaves `body` alone.
    const hasCustomCursor = () => cursorAvailable && cursorEnabled.value
      // (And not on a touch-only device, which shows no cursor at all.)
      && window.matchMedia('(any-pointer: fine)').matches
    let pinned = false
    const pinCursor = () => {
      const body = document.body
      body.style.removeProperty('cursor')
      const cursor = getComputedStyle(body).cursor
      if (cursor && cursor !== 'auto') body.style.setProperty('cursor', cursor, 'important')
    }

    themeTransition.run(() => apply(selection), {
      beforeAnimate: () => {
        pinned = hasCustomCursor()
        if (pinned) pinCursor()
      },
      // The cursor is drawn in the theme's color: pin the new theme's one,
      // so it changes along with the colors rather than when the animation ends.
      afterUpdate: () => {
        if (pinned) pinCursor()
      },
      done: () => {
        if (pinned) document.body.style.removeProperty('cursor')
      },
    })
  }

  // Re-reads consent and syncs the theme cookies accordingly — called
  // whenever COOKIE_PREFERENCES_UPDATED_EVENT fires (from any source:
  // grant()/revoke() below, or the consumer app's own consent UI), and also
  // called directly by grant()/revoke() to reflect immediately, without
  // depending on the event's round-trip. With `color.requireConsent: false`
  // the cookies don't depend on consent, so a revoke doesn't delete them.
  const syncPersistence = () => {
    hasConsent.value = hasCookieConsent()

    if (cookies.canPersist()) {
      cookies.persistIfConsented(chosenPreference(), modePreference.value, getResolvedTheme())
      persistToggles()
    }
    else {
      cookies.disablePersistence()
    }
  }

  // Writes consent in the format this module reads (see hasCookieConsent in
  // shared/utils/consent.ts) and dispatches the event — a convenience for
  // apps without their own CMP. An existing CMP can write to
  // COOKIE_CONSENT_STORAGE_KEY and dispatch COOKIE_PREFERENCES_UPDATED_EVENT
  // directly, without needing to call this.
  const setConsent = (granted: boolean) => {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, JSON.stringify({ functionality: granted }))
    syncPersistence()
    window.dispatchEvent(new Event(COOKIE_PREFERENCES_UPDATED_EVENT))
  }

  // Picking the theme already in effect changes nothing the watcher would see,
  // so a first choice of it is saved here.
  const pickTheme = (name: string) => {
    const firstChoiceOfCurrent = !themeChosen.value && preference.value === name
    themeChosen.value = true
    preference.value = name
    if (firstChoiceOfCurrent) cookies.persistIfConsented(name, modePreference.value, getResolvedTheme())
  }

  /** Picks the theme (`'system'` = by date), keeping the current mode. */
  const setTheme = (name: ThemeName) => {
    if (name === SYSTEM_THEME || isSelectableGroup(theme.colors, name)) pickTheme(name)
    else warnUnknownTheme('theme.set', name)
  }

  // A name that matches nothing changes nothing, so say so while developing.
  const warnUnknownTheme = (caller: string, name: string) => {
    if (!import.meta.dev) return
    console.warn(`[jade] ${caller}('${name}') did nothing: no such theme. Available: ${[SYSTEM_THEME, ...Object.keys(theme.colors.groups).filter(group => isSelectableGroup(theme.colors, group))].join(', ')}.`)
  }

  /** Picks the mode (`'system'` = follow the OS), keeping the current theme. */
  const setMode = (mode: ThemeModePreference) => {
    if (isModePreference(mode)) modePreference.value = mode
  }

  // Both depend on the OS color scheme / today's date — reading
  // `environmentVersion` re-evaluates them when either changes.
  const resolvedTheme = computed(() => {
    void environmentVersion.value
    return getResolvedTheme(currentSelection())
  })

  // The mode actually applied: normally the chosen one, but a theme with a
  // single variant keeps its own.
  const resolvedMode = computed<ThemeMode>(() =>
    theme.colors.themes[resolvedTheme.value]?.dark === false ? 'light' : 'dark',
  )

  const toggleMode = () => {
    modePreference.value = resolvedMode.value === 'dark' ? 'light' : 'dark'
  }

  /**
   * Without an argument, switches between light and dark mode. With one,
   * selects it: a theme name; a variant id such as `'dark'`/`'light'` (as
   * before the theme/mode split), which also sets its mode; or `'system'`,
   * which makes both theme and mode automatic.
   */
  const toggle = (forceTheme?: ThemeOrVariantName) => {
    if (forceTheme === undefined) {
      toggleMode()
      return
    }

    if (forceTheme === SYSTEM_THEME) {
      pickTheme(SYSTEM_THEME)
      modePreference.value = 'system'
      return
    }

    if (isSelectableGroup(theme.colors, forceTheme)) {
      pickTheme(forceTheme)
      return
    }

    const owner = findVariantOwner(theme.colors, forceTheme)
    if (owner) {
      pickTheme(owner.theme)
      modePreference.value = owner.mode
    }
    else {
      warnUnknownTheme('theme.toggle', forceTheme)
    }
  }

  const data = computed(() =>
    colors.themes.value.find(t => t.value === preference.value) ?? colors.themes.value[0],
  )

  const modeData = computed(() =>
    colors.modes.value.find(m => m.value === modePreference.value) ?? colors.modes.value[0],
  )

  const activeSeasonalTheme = computed(() => {
    void environmentVersion.value
    if (preference.value !== SYSTEM_THEME) return null
    return seasonal.getActiveSeasonalTheme(resolveMode(modePreference.value, getPrefersDark()))
  })

  const isSeasonalActive = computed(() => activeSeasonalTheme.value !== null)

  return {
    themeConfig,
    theme,
    shouldApplyColors,
    cookies,
    requireConsent,
    hasConsent,
    scrollbarAvailable,
    cursorAvailable,
    fontAvailable,
    scrollbarEnabled,
    cursorEnabled,
    fontEnabled,
    applyToggles,
    persistToggles,
    locale,
    colors,
    preference,
    themeChosen,
    chosenPreference,
    modePreference,
    environmentVersion,
    readCookieSelection,
    currentSelection,
    getResolvedTheme,
    apply,
    applyWithTransition,
    waitingFor,
    syncPersistence,
    setConsent,
    setTheme,
    setMode,
    resolvedTheme,
    resolvedMode,
    toggleMode,
    toggle,
    data,
    modeData,
    activeSeasonalTheme,
    isSeasonalActive,
  }
}

type ThemeCore = ReturnType<typeof createThemeCore>

/**
 * One cookie's current value, straight from `document.cookie`; `undefined`
 * when it isn't set. Decoded the way `useCookie` writes it (URI-encoded,
 * JSON for anything that isn't a plain string).
 */
function readDocumentCookie(name: string): string | undefined {
  for (const part of document.cookie.split(';')) {
    const separator = part.indexOf('=')
    if (separator === -1 || part.slice(0, separator).trim() !== name) continue
    let value = part.slice(separator + 1).trim()
    try {
      value = decodeURIComponent(value)
    }
    catch {
      return value
    }
    try {
      const parsed = JSON.parse(value)
      return typeof parsed === 'string' ? parsed : value
    }
    catch {
      return value
    }
  }
  return undefined
}

/**
 * Side effects of the theme state — applying it to `<html>`, persisting it,
 * reacting to the OS color scheme and the date. Installed once per app (see
 * `useJade`): when every call installed its own, a page plus
 * <JadeThemeSwitcher> started two View Transitions per switch (the second
 * aborting the first) and doubled every listener and cookie write.
 */
function installThemeEffects(core: ThemeCore) {
  const { themeConfig, shouldApplyColors, cookies, hasConsent, locale, themeChosen, preference, modePreference, environmentVersion, scrollbarEnabled, cursorEnabled, fontEnabled } = core

  // `lang` needs to reflect the resolved locale (WCAG 3.1.1) — but only when
  // NOTHING ELSE already owns that attribute. Off by default because, if the
  // project uses a routing i18n module (e.g. @nuxtjs/i18n), that's the one
  // that should control `lang`: its locale reflects the current URL, while
  // ours only reflects the cookie/browser language — the two can diverge
  // (e.g. user navigates to `/es`, but our cookie still says `pt`), and this
  // sync would end up fighting with i18n's own. See `translation.manageHtmlLang`.
  if (themeConfig?.enabled?.manageHtmlLang) {
    document.documentElement.lang = locale.currentLocale.value
    watch(locale.currentLocale, (newLocale) => {
      document.documentElement.lang = newLocale
    })
  }

  // Set by `syncFromCookies` below, for the change it makes.
  let skipNextThemePersist = false
  // Set around a change the system made: it isn't the visitor's choice.
  let automaticChange = false

  const getPrefersContrast = (): boolean => window.matchMedia('(prefers-contrast: more)').matches

  /** While no theme was picked, follows the system's request for more contrast. */
  const followContrast = () => {
    if (themeChosen.value) return
    const next = normalizeThemeSelection(undefined, modePreference.value, core.theme.colors, getPrefersContrast()).theme
    if (next === preference.value) return
    automaticChange = true
    preference.value = next
    automaticChange = false
  }

  if (shouldApplyColors) {
    // `preference` (`useState`) can hydrate from a stale payload: on a page
    // that was prerendered/cached (e.g. a static host serving the same HTML
    // to every visitor), the value baked in at build time was computed with
    // no request cookie available and never reflects this visitor's actual
    // choice. `useCookie`, unlike `useState`, always re-reads `document.cookie`
    // on the client (see Nuxt's `useCookie` internals) — it's never poisoned
    // by that stale payload, so it's the one to trust whenever the two disagree.
    themeChosen.value = !!cookies.preferenceCookie.value
    if (cookies.preferenceCookie.value || cookies.modeCookie.value) {
      const fromCookies = core.readCookieSelection()
      if (fromCookies.theme !== preference.value) preference.value = fromCookies.theme
      if (fromCookies.mode !== modePreference.value) modePreference.value = fromCookies.mode
    }

    // Normally already set by the pre-hydration script (theme-init.ts).
    if (!document.documentElement.getAttribute(THEME_ATTRIBUTE)) {
      core.apply(core.currentSelection())
    }

    watch([preference, modePreference], () => {
      const selection = core.currentSelection()
      core.applyWithTransition(selection)
      // A change read from the cookies (another site or tab) is already
      // saved — writing it back could overwrite it: a theme this app doesn't
      // have is read here as the fallback, and saving that would undo the
      // other site's choice there too.
      if (skipNextThemePersist) {
        skipNextThemePersist = false
        return
      }
      cookies.persistIfConsented(core.chosenPreference(selection.theme), selection.mode, core.getResolvedTheme(selection))
    })

    // A theme assigned straight to `theme.preference` is a choice too.
    // Synchronous, so it is known before the watcher above saves.
    watch(preference, () => {
      if (!automaticChange) themeChosen.value = true
    }, { flush: 'sync' })
  }

  // Picks up choices saved by another tab or another site on the same host
  // (cookies are shared by host, not by port), which `useCookie` never
  // re-reads by itself. Read straight from `document.cookie`, since the
  // `useCookie` refs only follow other writers with Nuxt's opt-in cookieStore.
  const syncFromCookies = () => {
    // Without consent this page doesn't save its choices, so the cookies
    // aren't its own: following them would undo an unsaved switch here.
    if (!cookies.canPersist()) return

    if (shouldApplyColors) {
      const themeRaw = readDocumentCookie(THEME_PREFERENCE_COOKIE)
      const modeRaw = readDocumentCookie(THEME_MODE_COOKIE)
      if (themeRaw !== undefined || modeRaw !== undefined) {
        const fromCookies = normalizeThemeSelection(themeRaw, modeRaw, core.theme.colors, getPrefersContrast())
        if (fromCookies.theme !== preference.value || fromCookies.mode !== modePreference.value) {
          skipNextThemePersist = true
          automaticChange = true
          preference.value = fromCookies.theme
          automaticChange = false
          modePreference.value = fromCookies.mode
        }
        // Another tab's choice makes it a choice here too
        if (themeRaw !== undefined) themeChosen.value = true
      }
    }

    // A missing cookie means nothing was saved: leave these as they are.
    const toggles: Array<[string, typeof scrollbarEnabled]> = [
      [SCROLLBAR_COOKIE, scrollbarEnabled],
      [CURSOR_COOKIE, cursorEnabled],
      [FONT_COOKIE, fontEnabled],
    ]
    for (const [name, state] of toggles) {
      const raw = readDocumentCookie(name)
      if (raw !== undefined && (raw !== 'off') !== state.value) state.value = raw !== 'off'
    }
  }

  // The custom scrollbar/cursor/font switches: the cookies win over a stale
  // payload, as with the theme above. Normally already applied by the
  // pre-hydration script, which doesn't run when the colors are off.
  scrollbarEnabled.value = cookies.scrollbarCookie.value !== 'off'
  cursorEnabled.value = cookies.cursorCookie.value !== 'off'
  fontEnabled.value = cookies.fontCookie.value !== 'off'
  core.applyToggles()

  watch([scrollbarEnabled, cursorEnabled, fontEnabled], () => {
    core.applyToggles()
    core.persistToggles()
  })

  // After hydration: `localStorage` and the listeners only exist on the
  // client, and correcting `hasConsent` before hydration would mismatch the
  // server-rendered markup (SSR always initializes it as `false`).
  onNuxtReady(() => {
    hasConsent.value = hasCookieConsent()

    window.addEventListener(COOKIE_PREFERENCES_UPDATED_EVENT, core.syncPersistence)

    // The event above only fires in the tab that changed the consent. Another
    // tab hears about it through `storage` (`key` is `null` when the whole
    // storage was cleared), so its switcher shows the right save option.
    window.addEventListener('storage', (event) => {
      if (event.key === null || event.key === COOKIE_CONSENT_STORAGE_KEY) core.syncPersistence()
    })

    // The Cookie Store API reports every change, from any tab or site sharing
    // the cookies, while both stay open side by side. Where it's missing (or
    // as a backup), re-check whenever the visitor comes back to this page.
    const cookieStore = (window as Window & { cookieStore?: EventTarget }).cookieStore
    cookieStore?.addEventListener('change', syncFromCookies)
    window.addEventListener('focus', syncFromCookies)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') syncFromCookies()
    })

    if (!shouldApplyColors) return

    // After hydration, so the server's markup (which can't know) still matches
    followContrast()
    // A page without the pre-hydration script still gets its theme's stylesheet
    core.waitingFor(core.getResolvedTheme())
    window.matchMedia('(prefers-contrast: more)').addEventListener('change', followContrast)

    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      environmentVersion.value++
      if (modePreference.value === 'system') core.applyWithTransition(core.currentSelection())
    })

    // A season can have other dates in another language
    watch(locale.currentLocale, () => {
      if (preference.value === SYSTEM_THEME) core.applyWithTransition(core.currentSelection())
    })

    // Re-arms itself every midnight, so 'system' (by date) picks up a season
    // starting or ending while the page stays open.
    const scheduleSeasonalCheck = () => {
      const now = new Date()
      const msToMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime()

      setTimeout(() => {
        environmentVersion.value++
        if (preference.value === SYSTEM_THEME) core.applyWithTransition(core.currentSelection())
        scheduleSeasonalCheck()
      }, msToMidnight + 1000)
    }

    scheduleSeasonalCheck()
  })
}

export const useJade = () => {
  const core = createThemeCore()

  // The effects live for the whole app, not for the component that happened
  // to call this first: a detached scope keeps them running after it
  // unmounts. Client only — on the server nothing changes after render.
  if (import.meta.client) {
    const nuxtApp = useNuxtApp() as ReturnType<typeof useNuxtApp> & { _jadeThemeEffects?: boolean }
    if (!nuxtApp._jadeThemeEffects) {
      nuxtApp._jadeThemeEffects = true
      effectScope(true).run(() => installThemeEffects(createThemeCore()))
    }
  }

  // Typed here, not read off the config: the config's type is inferred from the
  // app's own values, which have no `tokens` unless some theme uses them.
  const tokensByTheme: Record<string, Record<string, string> | undefined> = (core.themeConfig as { tokens?: Record<string, Record<string, string>> } | undefined)?.tokens ?? {}
  const painter = useThemePaint(core.theme.colors.themes)
  const fixed = ((core.themeConfig as { fixed?: Record<string, string> } | undefined)?.fixed ?? {}) as FixedColors

  return {
    theme: {
      value: core.resolvedTheme,
      preference: core.preference,
      data: core.data,
      set: core.setTheme,
      toggle: core.toggle,
      /**
       * Changes a theme's colors for this visit only (experimental): nothing is
       * saved. Each color is used as given, or as the closest tone that stays
       * legible; on dark mode, deep colors are lightened. Every call starts from the theme as the project set it; `null`
       * takes the changes off. Without `name`, the theme in effect. Returns the
       * colors applied per mode. Browser only: does nothing on the server.
       */
      customize: async (colors: ThemeCustomization | null, name?: ThemeName): Promise<AppliedColors> => {
        if (!import.meta.client || !core.shouldApplyColors) return {}
        const { groups } = core.theme.colors
        const owner = name ?? findVariantOwner(core.theme.colors, core.resolvedTheme.value)?.theme
        return painter.customize((owner && groups[owner]?.variants) || {}, colors)
      },
      isSeasonalActive: core.isSeasonalActive,
      activeSeasonalTheme: core.activeSeasonalTheme,
      shouldApplyColors: core.shouldApplyColors,
      colors: core.theme.colors,
    },
    themes: core.colors.themes,
    /**
     * The semantic color tokens of every theme, with the fixed colors'
     * (`color.fixed`). `current` follows the applied theme and is `undefined`
     * when the build left the values out (`color.runtimeTokens`); `all` is every variant's tokens by `data-jade-theme` id.
     * `cssVar('text-primary')` is `'var(--jade-text-primary)'`, to use in
     * styles that should follow the theme without reading the value.
     */
    tokens: {
      all: tokensByTheme,
      current: computed(() => tokensByTheme[core.resolvedTheme.value]),
      cssVar: (name: TokenName | LayerTokenName | FixedTokenName | (string & Record<never, never>)) => `var(--jade-${name})`,
    },
    /**
     * The fixed colors (`color.fixed`, experimental) as given, by name
     * (`fixed['rarity-rare']`): the same on every theme, for what CSS can't
     * paint, such as a canvas. Their tokens for text, backgrounds and
     * outlines, placed for the theme in effect, are in `tokens`
     * (`text-fixed-rarity-rare`…).
     */
    fixed,
    mode: {
      value: core.resolvedMode,
      preference: core.modePreference,
      data: core.modeData,
      set: core.setMode,
      toggle: core.toggleMode,
    },
    modes: core.colors.modes,
    /** The custom scrollbar: `available` when the project has it on, `enabled` unless the visitor turned it off. */
    scrollbar: {
      available: core.scrollbarAvailable,
      enabled: core.scrollbarEnabled,
      set: (enabled: boolean) => { core.scrollbarEnabled.value = enabled },
    },
    /** The custom cursor, same as `scrollbar`. */
    cursor: {
      available: core.cursorAvailable,
      enabled: core.cursorEnabled,
      set: (enabled: boolean) => { core.cursorEnabled.value = enabled },
    },
    /** The custom font (`typography.customFonts`), same as `scrollbar`: off leaves the `defaultFonts`. */
    font: {
      available: core.fontAvailable,
      enabled: core.fontEnabled,
      set: (enabled: boolean) => { core.fontEnabled.value = enabled },
    },
    locale: {
      current: core.locale.currentLocale,
      set: core.locale.setLocale,
      translate: core.locale.translate,
    },
    persistence: {
      /** `color.requireConsent`: whether changes are only saved after consent. */
      required: core.requireConsent,
      hasConsent: core.hasConsent,
      grant: () => core.setConsent(true),
      revoke: () => core.setConsent(false),
      enable: () => {
        core.cookies.persistIfConsented(core.chosenPreference(), core.modePreference.value, core.getResolvedTheme())
        core.persistToggles()
      },
      disable: core.cookies.disablePersistence,
    },
  }
}
