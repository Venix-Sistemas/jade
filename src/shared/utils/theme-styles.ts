// src/shared/utils/theme-styles.ts
// With `color.splitStyles`, the app's stylesheet carries only the default
// theme's variants. Each other theme has a stylesheet of its own (both modes),
// asked for only by who is on it: the pre-hydration script
// (`runtime/scripts/theme-init.ts`) writes its `<link>` before the first paint,
// and a later switch adds it here.
import { THEME_STYLES_ATTRIBUTE, THEME_STYLES_FAILED_ATTRIBUTE } from '../constants'
import type { ThemeStyles } from '../types'

/** The folder of the themes' stylesheets: under `app.cdnURL`, else `app.baseURL`. */
export function themeStylesHref(styles: ThemeStyles, app?: { baseURL?: string, cdnURL?: string }): string {
  return `${(app?.cdnURL || app?.baseURL || '/').replace(/\/$/, '')}${styles.path}`
}

/**
 * Client only. The stylesheet a variant still waits for, added to `<head>` if
 * it isn't there (or failed to load before), or `null` when its colors are
 * there: in the app's own stylesheet, or in a file that has arrived. `groups`
 * says which theme, and so which file, the variant is of.
 */
export function pendingThemeStyles(
  styles: ThemeStyles,
  href: string,
  variantId: string,
  groups: Record<string, { variants: Partial<Record<string, string>> }>,
): HTMLLinkElement | null {
  if (styles.critical.includes(variantId)) return null
  const name = Object.keys(groups).find(group => Object.values(groups[group]!.variants).includes(variantId))
  if (!name) return null

  let link = document.querySelector<HTMLLinkElement>(`link[${THEME_STYLES_ATTRIBUTE}="${name}"]`)
  if (link?.hasAttribute(THEME_STYLES_FAILED_ATTRIBUTE)) {
    link.remove()
    link = null
  }
  if (!link) {
    const added = document.createElement('link')
    added.rel = 'stylesheet'
    added.href = `${href}${name}.css`
    added.setAttribute(THEME_STYLES_ATTRIBUTE, name)
    added.addEventListener('error', () => added.setAttribute(THEME_STYLES_FAILED_ATTRIBUTE, ''))
    // First in `<head>`, where the script puts it: the site's CSS still wins
    document.head.prepend(added)
    link = added
  }
  return link.sheet ? null : link
}
