// src/shared/vuetify.ts
// The theme colors in Vuetify's format. Used at build time and, with
// `color.lab`, in the browser: nothing here depends on Nuxt.
import type { ColorsConfig, ContrastLevel, ThemeColors } from './types'
import { isColorTheme, getThemeHexColors } from './utils/theme-resolve'
import { generateTokens } from './css/tokens'
import { generateBoldSurface } from './css/bold'
import { onColor } from './utils/contrast'
import { emphasisVariables } from './css/vuetify-emphasis'
import { TOKEN_ROLES, tokensEnabled } from './token-names'

const HEX = /^#(?:[\da-f]{3}|[\da-f]{6})$/i

export interface VuetifyThemeDefinition {
  dark: boolean
  colors: Record<string, string>
  /** Vuetify's emphasis opacities, and Jade's own, for these colors. */
  variables: Record<string, number | string>
}

/**
 * The text color of every brand and status color the theme sets (`on-primary`,
 * `on-success`…): black or white, whichever reads better over it, the same as
 * the `on-<role>` tokens. Left to itself, Vuetify picks by its own contrast
 * model, which puts white on a bright orange (2.4:1).
 */
function onColorsForVuetify(themeColors: ThemeColors): Record<string, string> {
  return Object.fromEntries(TOKEN_ROLES.flatMap((role) => {
    const color = themeColors[role]
    return color && HEX.test(color) ? [[`on-${role}`, onColor(color)]] : []
  }))
}

/**
 * The surfaces of a token theme (`tokens: true`) for Vuetify: `surface` is
 * `bg-subtle` (unless the theme sets `background2`), and `on-background` /
 * `on-surface` are the main `text`.
 */
function tokenSurfacesForVuetify(themeColors: ThemeColors, level: ContrastLevel, hasBackground2: boolean): Record<string, string> {
  const tokens = Object.fromEntries(generateTokens(themeColors, level))
  const colors: Record<string, string> = {}

  if (tokens['bg-subtle'] && !hasBackground2) colors.surface = tokens['bg-subtle']
  if (tokens.text) {
    colors['on-background'] = tokens.text
    colors['on-surface'] = tokens.text
  }

  return colors
}

/** The Vuetify colors of the bold scope: the variant's own, with the panel as background and surface and the flipped fills. */
export function boldVuetifyColors(base: Record<string, string>, tokens: Record<string, string>, themeColors: ThemeColors): Record<string, string> {
  const colors: Record<string, string> = { ...base }
  if (tokens.bg) colors.background = tokens.bg
  if (tokens['bg-subtle']) colors.surface = tokens['bg-subtle']
  colors['on-background'] = tokens.text ?? base['on-background'] ?? '#FFFFFF'
  colors['on-surface'] = colors['on-background']
  colors.inverse = tokens.bg ?? base.inverse ?? '#000000'

  for (const role of TOKEN_ROLES) {
    if (!themeColors[role]) continue
    const fill = tokens[`fill-${role}`]
    const on = tokens[`on-${role}`]
    if (fill) colors[role] = fill
    if (on) colors[`on-${role}`] = on
  }
  return colors
}

/** Vuetify's own, for what a theme doesn't set. */
const VUETIFY_SURFACES = {
  light: { background: '#FFFFFF', surface: '#FFFFFF' },
  dark: { background: '#121212', surface: '#212121' },
}

/** A theme with the emphasis its own colors can take (see `css/vuetify-emphasis.ts`). */
export function themeDefinition(dark: boolean, colors: Record<string, string>, level: ContrastLevel): VuetifyThemeDefinition {
  const fallback = VUETIFY_SURFACES[dark ? 'dark' : 'light']
  const surfaces = [colors.background, colors.surface].map((color, i) => color && HEX.test(color) ? color : Object.values(fallback)[i]!)
  const given = colors['on-surface']
  const ink = given && HEX.test(given) ? given : onColor(surfaces[1]!)
  // Vuetify keeps its own color for the roles a theme leaves out
  const roles = Object.fromEntries(TOKEN_ROLES.flatMap(role => colors[role] && HEX.test(colors[role]) ? [[role, colors[role]]] : []))
  const surfaceLight = colors['surface-light']
  return { dark, colors, variables: emphasisVariables(ink, surfaces, dark, level, roles, surfaceLight && HEX.test(surfaceLight) ? surfaceLight : undefined) }
}

/**
 * Converts the module's color themes (real hex values, not CSS vars) to the
 * format Vuetify expects, since Vuetify computes contrast/on-colors in JS and
 * needs the concrete values, not `var(--jade-x)`.
 */
export function buildVuetifyThemes(colors: ColorsConfig): Record<string, VuetifyThemeDefinition> {
  const themes: Record<string, VuetifyThemeDefinition> = {}

  for (const [name, themeColors] of Object.entries(colors.themes)) {
    if (!isColorTheme(themeColors)) continue // e.g. the 'system' placeholder, no real colors

    const isDark = themeColors.dark === true
    const vuetifyColors: Record<string, string> = Object.fromEntries(getThemeHexColors(themeColors))

    // 'surface' is Vuetify's semantic slot for cards/toolbars/etc; we use
    // background2 as the closest equivalent in our color system.
    if (themeColors.background2) vuetifyColors.surface = themeColors.background2
    vuetifyColors.inverse = isDark ? '#FFFFFF' : '#000000'

    // Legible text on every colored component, on every theme
    Object.assign(vuetifyColors, onColorsForVuetify(themeColors))
    // (The surfaces not for the module's own default tokens on its built-in
    // themes: in 1.x Vuetify keeps theirs, see `defaultTokens`.)
    if (tokensEnabled(themeColors) && !colors.defaultTokens?.includes(name)) Object.assign(vuetifyColors, tokenSurfacesForVuetify(themeColors, colors.contrast || 'AA', !!themeColors.background2))

    const level = themeColors.contrast ?? (colors.contrast || 'AA')
    themes[name] = themeDefinition(isDark, vuetifyColors, level)

    // `surfaces: 'bold'`: a second Vuetify theme for the areas in the brand
    // color (`<v-navigation-drawer theme="christmas-light-bold">`). Its `primary`
    // is the flipped fill (a white button on the panel), so `color="primary"`
    // reads there.
    const bold = tokensEnabled(themeColors) ? generateBoldSurface(themeColors, colors.contrast || 'AA') : null
    if (bold) themes[`${name}-bold`] = themeDefinition(bold.dark, boldVuetifyColors(vuetifyColors, Object.fromEntries(bold.tokens), themeColors), level)
  }

  return themes
}
