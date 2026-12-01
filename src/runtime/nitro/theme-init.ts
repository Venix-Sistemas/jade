// runtime/nitro/theme-init.ts
import { defineNitroPlugin, useRuntimeConfig } from 'nitropack/runtime'
import scriptSources from '#jade-init-script'
import { createInitThemeOptions, renderInitThemeScript } from '../scripts/theme-init'
import { buildResolvedTheme } from '../../shared/utils/theme-config'
import { extractLocales } from '../../shared/utils/load'
import { themeStylesHref } from '../../shared/utils/theme-styles'
import { DEFAULT_LOCALE, DEFAULT_LOCALE_COOKIE_NAME, THEME_ATTRIBUTE } from '../../shared/constants'

interface RenderHtmlContext {
  head: string[]
  htmlAttrs: string[]
}

interface RenderHtmlMeta {
  event?: { context?: { security?: { nonce?: string } } }
}

export default defineNitroPlugin((nitroApp) => {
  // The same resolved theme the rest of the module uses (theme.json plus the
  // `color.themes` customizations from `nuxt.config.ts`), so the script
  // recognizes a project's own themes too. Built once at Nitro startup:
  // public runtimeConfig doesn't vary per request.
  const runtimeConfig = useRuntimeConfig()
  const themeConfig = runtimeConfig.public.venixTheme
  const theme = buildResolvedTheme(themeConfig)

  // The site's language only matters to a season with dates of its own in some
  const locale = Object.values(theme.colors.groups).some(group => group.localeDateRanges)
    ? {
        forced: themeConfig?.locale || '',
        enabled: themeConfig?.enabled?.translation !== false,
        fallback: themeConfig?.defaultLocale || DEFAULT_LOCALE,
        cookie: themeConfig?.localeCookie || DEFAULT_LOCALE_COOKIE_NAME,
        available: extractLocales(theme),
        base: runtimeConfig.app?.baseURL || '/',
      }
    : null

  // The pre-hydration script (see `runtime/scripts/theme-init.ts`), injected
  // inline at the top of `<head>`, before the Vue bundle — that's what avoids
  // the wrong-theme flash before hydration.
  // `color.splitStyles`: the themes' own stylesheets
  const themeStyles = themeConfig?.themeStyles
  const styles = themeStyles ? { href: themeStylesHref(themeStyles, runtimeConfig.app), critical: themeStyles.critical } : null

  const scriptBody = renderInitThemeScript(theme, createInitThemeOptions(themeConfig?.requireConsent !== false, themeConfig?.themeColorMeta ?? null, themeConfig?.legacyNames !== false, locale, styles), scriptSources)

  // `render:html` is added by Nuxt's own Nitro integration, it isn't part of
  // "plain" nitropack's `NitroRuntimeHooks` — cast needed for the same
  // reason as Vuetify's optional hooks in `runtime/plugins/vuetify-theme.ts`.
  const hookRenderHtml = nitroApp.hooks.hook as unknown as (
    name: 'render:html',
    fn: (html: RenderHtmlContext, meta: RenderHtmlMeta) => void,
  ) => void

  hookRenderHtml('render:html', (html, { event }) => {
    // A strict Content-Security-Policy blocks inline scripts without the
    // request's nonce; `nuxt-security` exposes it here when nonces are on.
    const nonce = event?.context?.security?.nonce
    const nonceAttr = nonce ? ` nonce="${nonce.replace(/"/g, '&quot;')}"` : ''
    // Without JavaScript, the stylesheet of the theme the server rendered
    const rendered = html.htmlAttrs.join(' ').match(new RegExp(`${THEME_ATTRIBUTE}="([^"]*)"`))?.[1]
    const file = styles && rendered && !styles.critical.includes(rendered)
      ? Object.keys(theme.colors.groups).find(name => Object.values(theme.colors.groups[name]!.variants).includes(rendered))
      : undefined
    const noScript = file ? `<noscript><link rel="stylesheet" href="${styles!.href.replace(/"/g, '&quot;')}${file}.css"></noscript>` : ''
    html.head.unshift(`<script${nonceAttr}>${scriptBody}</script>${noScript}`)
  })
})
