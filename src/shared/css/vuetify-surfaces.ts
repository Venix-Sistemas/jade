// src/shared/css/vuetify-surfaces.ts
// Vuetify inside the areas of `data-jade-surface`: the bold scope and the side
// menu redefine the `--jade-*` tokens, but Vuetify reads its own variables
// (`--v-theme-surface`, `--v-theme-primary`…), which kept the page's. These
// rules give the area the Vuetify theme of its own surface, so a `v-list`,
// `v-btn` or `v-text-field` put in it follows with no `theme` prop.
import type { ColorsConfig, ContrastLevel, ThemeColors } from '../types'
import { isColorTheme } from '../utils/theme-resolve'
import { onColor, relativeLuminance } from '../utils/contrast'
import { levelOf, tokensEnabled } from '../token-names'
import { boldVuetifyColors, buildVuetifyThemes, themeDefinition } from '../vuetify'
import type { VuetifyThemeDefinition } from '../vuetify'
import { generateFaintMenu } from './faint-menu'
import { generateMenuSurface, menuOf } from './menu'
import { generateTokens } from './tokens'
import { themeSelector } from './selector'

const HEX = /^#(?:[\da-f]{3}|[\da-f]{6})$/i

/**
 * Vuetify's own defaults by mode (`lib/composables/theme.js`), for what a theme
 * leaves out: an area of the other mode (a dark panel on a light page) needs
 * them too, or it keeps the page's borders, overlays and faded text.
 */
const DEFAULTS = {
  light: {
    colors: { 'surface-bright': '#FFFFFF', 'surface-light': '#EEEEEE', 'surface-variant': '#424242', 'on-surface-variant': '#EEEEEE' },
    variables: {
      'border-color': '#000000', 'border-opacity': 0.12, 'high-emphasis-opacity': 0.87, 'medium-emphasis-opacity': 0.6,
      'disabled-opacity': 0.38, 'idle-opacity': 0.04, 'hover-opacity': 0.04, 'focus-opacity': 0.12, 'selected-opacity': 0.08,
      'activated-opacity': 0.12, 'pressed-opacity': 0.12, 'dragged-opacity': 0.08, 'theme-kbd': '#EEEEEE', 'theme-on-kbd': '#000000',
      'theme-code': '#F5F5F5', 'theme-on-code': '#000000', 'elevation-overlay-color': 'black', 'highlight-opacity': '8%',
    },
  },
  dark: {
    colors: { 'surface-bright': '#ccbfd6', 'surface-light': '#424242', 'surface-variant': '#c8c8c8', 'on-surface-variant': '#000000' },
    variables: {
      'border-color': '#FFFFFF', 'border-opacity': 0.12, 'high-emphasis-opacity': 1, 'medium-emphasis-opacity': 0.7,
      'disabled-opacity': 0.5, 'idle-opacity': 0.1, 'hover-opacity': 0.04, 'focus-opacity': 0.12, 'selected-opacity': 0.08,
      'activated-opacity': 0.12, 'pressed-opacity': 0.16, 'dragged-opacity': 0.08, 'theme-kbd': '#424242', 'theme-on-kbd': '#FFFFFF',
      'theme-code': '#343434', 'theme-on-code': '#CCCCCC', 'elevation-overlay-color': 'white', 'highlight-opacity': '20%',
    },
  },
} as const

const triplet = (hex: string) => {
  const digits = hex.length === 4 ? hex.slice(1).replace(/./g, '$&$&') : hex.slice(1)
  return [0, 2, 4].map(i => Number.parseInt(digits.slice(i, i + 2), 16))
}

/** The `--v-*` declarations of a theme as Vuetify writes them, defaults of its mode included, by name. */
function declarationsOf(definition: VuetifyThemeDefinition): Map<string, string> {
  const defaults = DEFAULTS[definition.dark ? 'dark' : 'light']
  const colors: Record<string, string> = { ...defaults.colors, ...definition.colors }
  for (const [name, value] of Object.entries(colors)) {
    if (!name.startsWith('on-') && !colors[`on-${name}`] && HEX.test(value)) colors[`on-${name}`] = onColor(value)
  }
  const result = new Map<string, string>([['color-scheme', definition.dark ? 'dark' : 'light']])
  for (const [name, value] of Object.entries(colors)) {
    if (!HEX.test(value)) continue
    result.set(`--v-theme-${name}`, triplet(value).join(','))
    // The overlay of a hover or a press: lighter over a dark color, darker over a light one
    if (!name.startsWith('on-')) result.set(`--v-theme-${name}-overlay-multiplier`, relativeLuminance(value) > 0.18 ? (definition.dark ? '2' : '1') : (definition.dark ? '1' : '2'))
  }
  for (const [name, value] of Object.entries({ ...defaults.variables, ...definition.variables })) {
    result.set(`--v-${name}`, typeof value === 'string' && HEX.test(value) ? triplet(value).join(', ') : String(value))
  }
  return result
}

/** The rule of an area: only what differs from the page's theme, on the area and on every component of the page's theme in it. */
function areaRule(selector: string, id: string, page: VuetifyThemeDefinition, area: VuetifyThemeDefinition): string {
  const own = declarationsOf(page)
  const lines = [...declarationsOf(area)].filter(([name, value]) => own.get(name) !== value).map(([name, value]) => `  ${name}: ${value};`)
  if (!lines.length) return ''
  // Each Vuetify component sets its theme's variables on itself (`.v-theme--<id>`), in a cascade layer: these unlayered rules win there too
  return `${selector},\n${selector} .v-theme--${id} {\n${lines.join('\n')}\n}\n`
}

/** The Vuetify colors of a variant's side menu, or `null` when it has none. */
function menuVuetifyColors(base: Record<string, string>, themeColors: ThemeColors, level: ContrastLevel): { dark: boolean, colors: Record<string, string> } | null {
  const bold = generateMenuSurface(themeColors, level)
  if (bold) return { dark: bold.dark, colors: boldVuetifyColors(base, Object.fromEntries(bold.tokens), themeColors) }

  const kind = menuOf(themeColors)
  const page = Object.fromEntries(generateTokens(themeColors, level))
  const quiet = kind === 'faint' || kind === 'plain' ? generateFaintMenu(themeColors, level, kind === 'faint') : null
  const tokens: Record<string, string> = quiet ? { ...page, ...Object.fromEntries(quiet) } : { ...page, bg: page['bg-primary']! }
  if (!tokens.bg) return null
  // The menu is one panel: its lists and fields sit on its own color
  const text = tokens.text ?? base['on-surface'] ?? onColor(tokens.bg)
  return {
    dark: themeColors.dark === true,
    colors: { ...base, 'background': tokens.bg, 'surface': tokens.bg, 'on-background': text, 'on-surface': text },
  }
}

/**
 * The stylesheet that gives every `data-jade-surface` area of each token theme
 * the Vuetify theme of its surface. Empty when no theme has the tokens.
 */
export function generateVuetifySurfacesCss(colors: ColorsConfig, themes: Record<string, VuetifyThemeDefinition> = buildVuetifyThemes(colors)): string {
  let css = ''
  for (const [id, themeColors] of Object.entries(colors.themes)) {
    const page = themes[id]
    if (!page || !isColorTheme(themeColors) || !tokensEnabled(themeColors) || !themeColors.primary) continue
    const root = themeSelector(id)

    const bold = themes[`${id}-bold`]
    if (bold) css += areaRule(`${root} [data-jade-surface='bold']`, id, page, bold)

    const level = levelOf(themeColors, colors.contrast || 'AA')
    const menu = menuVuetifyColors(page.colors, themeColors, level)
    if (menu) css += areaRule(`${root} [data-jade-surface='menu']`, id, page, themeDefinition(menu.dark, menu.colors, level))
  }
  return css ? `/* Vuetify inside data-jade-surface: the theme of the area's own surface */\n${css}` : ''
}
