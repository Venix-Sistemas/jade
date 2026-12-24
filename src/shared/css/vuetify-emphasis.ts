// src/shared/css/vuetify-emphasis.ts
// Vuetify fades labels, icons, placeholders and field outlines with `opacity`,
// after the colors were chosen. These are the opacities that keep them at the
// WCAG minimum over each theme, and the CSS for what Vuetify has no variable for.
// The same for a brand or status color used as the text of a tonal, outlined,
// text or plain component.
import type { ContrastLevel } from '../types'
import { OUTLINE_MIN, TEXT_MIN, contrastRatio } from '../utils/contrast'
import { chromaOf, colorWithHue, hexToOklab, normalizeHex } from '../utils/oklab'
import { TOKEN_ROLES } from '../token-names'

/** Vuetify's own, by mode: never faded more than this, and only less when the contrast asks. */
const DEFAULTS = {
  light: { high: 0.87, medium: 0.6, idle: 0.04, disabled: 0.38 },
  dark: { high: 1, medium: 0.7, idle: 0.1, disabled: 0.5 },
} as const
/** Vuetify's `variant="plain"` and outlined field border, hard-coded in its CSS. */
const PLAIN = 0.62
const FIELD_BORDER = 0.38

/** Slack over the target, so the browser's rounding never lands under it. */
const SLACK = 1.01
/** How much of its own color a tonal component paints behind its text (`activated-opacity`). */
const TONAL = 0.12

/** `top` at `alpha` over `bottom`, the way the browser paints it. */
function blend(top: string, bottom: string, alpha: number): string {
  const channels = (hex: string) => {
    const digits = hex.length === 4 ? hex.slice(1).replace(/./g, '$&$&') : hex.slice(1)
    return [0, 2, 4].map(i => Number.parseInt(digits.slice(i, i + 2), 16))
  }
  const under = channels(bottom)
  return `#${channels(top).map((c, i) => Math.round(c * alpha + under[i]! * (1 - alpha)).toString(16).padStart(2, '0')).join('')}`
}

/**
 * The lowest opacity from `from` up at which `ink` reaches `min` over every
 * surface, or 1. `inherited` is the opacity the color already carries: Vuetify
 * fades text to the high emphasis first, and the two multiply.
 */
function opacityFor(ink: string, surfaces: string[], inherited: number, from: number, min: number): number {
  for (let step = Math.round(from * 100); step < 100; step++) {
    if (surfaces.every(surface => contrastRatio(blend(ink, surface, inherited * step / 100), surface) >= min * SLACK)) return step / 100
  }
  return 1
}

/**
 * `color` with its lightness moved toward the ink's side (hue and chroma kept)
 * until it reads as text over every surface, alone or under its own tonal tint.
 */
function readableColor(color: string, surfaces: string[], dark: boolean, min: number): string {
  const seed = normalizeHex(color)
  const reads = (candidate: string) => surfaces.every(surface =>
    contrastRatio(candidate, blend(candidate, surface, TONAL)) >= min * SLACK)
  if (reads(seed)) return seed
  const chroma = chromaOf(seed)
  const lightness = hexToOklab(seed)[0]
  for (let step = 1; step <= 200; step++) {
    const candidate = colorWithHue(lightness + (dark ? step : -step) * 0.005, seed, chroma)
    if (candidate && reads(candidate)) return candidate
  }
  return dark ? '#FFFFFF' : '#000000'
}

/** The theme `variables` for text of color `ink` over `surfaces`, and for each role color used as text. */
export function emphasisVariables(ink: string, surfaces: string[], dark: boolean, level: ContrastLevel = 'AA', roles: Record<string, string> = {}): Record<string, number | string> {
  const { high, medium, idle, disabled } = DEFAULTS[dark ? 'dark' : 'light']
  const min = TEXT_MIN[level]
  // A filled field tints its surface with the ink
  const text = [...surfaces, ...surfaces.map(surface => blend(ink, surface, idle))]
  return {
    'medium-emphasis-opacity': opacityFor(ink, text, high, medium, min),
    // A placeholder is faded twice before its own opacity: the color and the input
    'jade-placeholder-opacity': opacityFor(ink, text, high * high, disabled, min),
    'jade-plain-opacity': opacityFor(ink, surfaces, high, PLAIN, min),
    'jade-field-border-opacity': opacityFor(ink, surfaces, high, FIELD_BORDER, OUTLINE_MIN),
    ...Object.fromEntries(Object.entries(roles).map(([role, color]) => [`jade-text-${role}`, readableColor(color, surfaces, dark, min)])),
  }
}

const PLAIN_COMPONENTS = ['btn', 'chip', 'card', 'list-item', 'alert']
/** The components whose `color` is their text on the variants without a fill (a tab is a button). */
const COLORED_TEXT = ['btn', 'chip', 'alert', 'card', 'list-item', 'avatar', 'snackbar']
const UNFILLED = ['tonal', 'outlined', 'text', 'plain']

/**
 * The stylesheet that goes with the variables. Vuetify 4's CSS is all in cascade
 * layers, so these unlayered rules win over it whatever their specificity:
 * each one leaves out the states (hover, focus, error, disabled) that Vuetify
 * must still paint its own way.
 */
export function generateVuetifyEmphasisCss(): string {
  const filled = TOKEN_ROLES.flatMap(role => [`.bg-${role}`, `.bg-${role} [class*='v-theme--']`])
  const plain = PLAIN_COMPONENTS.map(name => `.v-${name}--variant-plain:not(.v-${name}--disabled, :hover, :focus)`)

  // Vuetify's `.text-<role>` reads `--v-theme-<role>`. Vuetify 3 makes it
  // `!important`, so there only the variable can change the color. Vuetify 4
  // doesn't, and keeps it in a layer: any unlayered rule wins over it, like
  // UnoCSS's own `.text-<role>` (Jade's preset has the roles as colors) or the
  // `button { color: inherit }` of its reset. So the color is set here too,
  // with one class more than UnoCSS's rule, whichever stylesheet comes last.
  // A disabled component only gets the variable: its color stays as it was.
  const colored = TOKEN_ROLES.map((role) => {
    const elements = [
      ...COLORED_TEXT.flatMap(name => UNFILLED.map(variant => ({ name, selector: `.v-${name}--variant-${variant}.text-${role}` }))),
      // An icon has no variant: its color is always its ink, unless it sits on its own fill
      { name: 'icon', selector: `.v-icon.text-${role}:not(.bg-${role} *)` },
    ]
    return `${elements.map(({ selector }) => selector).join(',\n')} {\n  --v-theme-${role}: var(--v-jade-text-${role});\n}\n`
      + `${elements.map(({ name, selector }) => `${selector}:where(:not(.v-${name}--disabled))`).join(',\n')} {\n  color: rgb(var(--v-theme-${role}));\n}\n`
  }).join('')

  return `/* Vuetify emphasis: keeps what it fades at the WCAG contrast */\n`
    // Over a brand or status fill there is no contrast to spare for fading
    + `${filled.join(',\n')} {\n  --v-medium-emphasis-opacity: 1;\n}\n`
    + `.v-field:not(.v-field--disabled) input::placeholder,\n.v-field:not(.v-field--disabled) textarea::placeholder {\n  opacity: var(--v-jade-placeholder-opacity);\n}\n`
    + `.v-field:not(:hover, .v-field--focused, .v-field--error) .v-field__outline {\n  --v-field-border-opacity: var(--v-jade-field-border-opacity, ${FIELD_BORDER});\n}\n`
    + `${plain.join(',\n')} {\n  opacity: var(--v-jade-plain-opacity, ${PLAIN});\n}\n`
    // A colored one is its color, already readable: no fading on top
    + `${COLORED_TEXT.map(name => `.v-${name}--variant-plain[class*=' text-']:not(.v-${name}--disabled)`).join(',\n')} {\n  opacity: 1;\n}\n`
    + colored
}
