// runtime/plugins/theme-init.server.ts
import { defineNuxtPlugin, useRuntimeConfig, useCookie, useHead } from '#app'
import { THEME_PREFERENCE_COOKIE, THEME_RESOLVED_COOKIE, THEME_MODE_COOKIE, THEME_COOKIE_OPTIONS, DEFAULT_LOCALE_COOKIE_NAME, DEFAULT_LOCALE, THEME_ATTRIBUTE, LEGACY_THEME_ATTRIBUTE, themeClasses } from '../../shared/constants'
import { useThemeLocale } from '../composables/useThemeLocale'
import { buildResolvedTheme } from '../../shared/utils/theme-config'
import { resolveServerTheme } from '../../shared/utils/theme-resolve'

export default defineNuxtPlugin({
  name: 'venix-theme-init-server',
  enforce: 'pre',
  setup() {
    const config = useRuntimeConfig()
    const themeConfig = config.public.venixTheme

    const resolvedCookie = useCookie<string>(THEME_RESOLVED_COOKIE, THEME_COOKIE_OPTIONS)
    const preferenceCookie = useCookie<string>(THEME_PREFERENCE_COOKIE, THEME_COOKIE_OPTIONS)
    const modeCookie = useCookie<string>(THEME_MODE_COOKIE, THEME_COOKIE_OPTIONS)

    const theme = buildResolvedTheme(themeConfig)

    // The site's language, when it is needed: for `lang`, or for a season with
    // dates of its own in some
    const manageHtmlLang = themeConfig?.enabled?.manageHtmlLang
    let siteLocale: string | undefined
    if (manageHtmlLang || Object.values(theme.colors.groups).some(group => group.localeDateRanges)) {
      const localeCookie = useCookie<string>(themeConfig?.localeCookie || DEFAULT_LOCALE_COOKIE_NAME, THEME_COOKIE_OPTIONS)
      siteLocale = useThemeLocale(theme, localeCookie, {
        enabled: themeConfig?.enabled?.translation !== false,
        forcedLocale: themeConfig?.locale,
        defaultLocale: themeConfig?.defaultLocale || DEFAULT_LOCALE,
      }).currentLocale.value
    }

    // No `matchMedia` on the server: for mode 'system' (i.e. "Automatic") the
    // resolved cookie only hints light/dark (see `resolveServerTheme`), and
    // the pre-hydration script (`runtime/scripts/theme-init.ts`) corrects it
    // on the client before the first paint, if needed. 'system' is never a
    // variant id itself (no CSS is generated for it), so it can't end up in
    // `data-jade-theme`.
    const resolvedTheme = resolveServerTheme(preferenceCookie.value, modeCookie.value, resolvedCookie.value, theme.colors, new Date(), siteLocale)

    const legacyNames = themeConfig?.legacyNames !== false
    const htmlAttrs: Record<string, string> = {
      [THEME_ATTRIBUTE]: resolvedTheme,
      ...(legacyNames && { [LEGACY_THEME_ATTRIBUTE]: resolvedTheme }),
      class: themeClasses(resolvedTheme, legacyNames).join(' '),
    }

    // `lang` needs to reflect the resolved locale (WCAG 3.1.1) — but only
    // when enabled explicitly (see `translation.manageHtmlLang` and the same
    // comment in useVenixTheme.ts): if the project already uses a routing
    // i18n module, that one should own this attribute.
    if (manageHtmlLang && siteLocale) htmlAttrs.lang = siteLocale

    // Applies directly during SSR
    useHead({ htmlAttrs })
  },
})
