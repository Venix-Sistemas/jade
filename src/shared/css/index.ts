import type { ThemeConfig } from '../types'
import { generateFontFaces, generateRootVars } from './typography'
import { generateThemeVars } from './colors'
import { generateLayersCss, needsLayers } from './layers'
import { generateCustomScrollbarCSS } from './scrollbar'
import { generateCursorThemesCSS, generateCustomCursorCSS } from './cursor'
import { generateThemeTransitionCSS } from './transition'
import { isColorTheme } from '../utils/theme-resolve'

/** The color blocks of the variants `include` accepts, in the theme's order. */
function generateColorThemesCSS(theme: ThemeConfig, include: (id: string) => boolean = () => true): string {
  if (theme.colors?.enabled === false) return ''
  const output: string[] = []
  for (const [themeName, themeColors] of Object.entries(theme.colors?.themes ?? {})) {
    if (themeName === 'system' || !isColorTheme(themeColors) || !include(themeName)) continue
    output.push(generateThemeVars(themeName, themeColors, theme.colors.contrast || undefined, theme.colors.highContrast === true, { legacyNames: theme.legacyNames, vuetify0: theme.vuetify0, lab: theme.colors.lab ? 'guard' : undefined, fixed: theme.colors.fixed }))
  }
  return output.join('\n')
}

/** What belongs to some variants only, colors and cursors: a theme's own stylesheet (`color.splitStyles`). */
export function generateDeferredCSS(theme: ThemeConfig, include: (id: string) => boolean): string {
  const colors = generateColorThemesCSS(theme, include)
  const cursors = theme.customCursor?.enabled !== false ? generateCursorThemesCSS(theme, include) : ''
  return [colors, cursors].filter(Boolean).join('\n')
}

/** The whole stylesheet; with `include`, the per-variant blocks are only those variants'. */
export function processTheme(theme: ThemeConfig, include?: (id: string) => boolean): string {
  const output: string[] = []

  // Typography
  if (theme.typography?.enabled !== false) {
    output.push(generateFontFaces(theme))
    output.push(generateRootVars(theme))
  }

  // Colors
  if (theme.colors?.enabled !== false) {
    if (theme.colors?.themes) {
      // `color.transition: false`: the switch never animates, nothing to style
      if (theme.colors.transition !== false) output.push(generateThemeTransitionCSS())
      const colors = generateColorThemesCSS(theme, include)
      if (colors) output.push(colors)
      if (needsLayers(theme.colors.themes)) output.push(generateLayersCss())
    }
  }

  // Scrollbar
  if (theme.customScrollbar?.enabled !== false) {
    const scrollbarCSS = generateCustomScrollbarCSS(theme)
    if (scrollbarCSS) output.push(scrollbarCSS)
  }

  // Cursor
  if (theme.customCursor?.enabled !== false) {
    const cursorCSS = generateCustomCursorCSS(theme, include)
    if (cursorCSS) output.push(cursorCSS)
  }

  return output.join('\n')
}
