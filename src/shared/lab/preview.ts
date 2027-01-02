// src/shared/lab/preview.ts
// The part of `color.lab` that needs the color engine, imported on demand.
import type { ColorsConfig, ContrastLevel, ThemeColors } from '../types'
import { generateBoldSurface } from '../css/bold'
import { generateThemeVars } from '../css/colors'
import { generateMenuSurface } from '../css/menu'
import { checkTokenContrast, generateTokens } from '../css/tokens'
import { LAB_COLORS, applyChoice, asHex, choiceOf } from './choice'
import { buildVuetifyThemes } from '../vuetify'
import { LAB_ATTRIBUTE } from '../constants'
import { deriveSeeds } from '../utils/derive-seeds'
import { chromaOf, colorWithHue, hexToOklab, oklabToHex } from '../utils/oklab'
import { contrastRatio } from '../utils/contrast'
import { TOKEN_ROLES } from '../token-names'
import type { LabChoice, LabChoices, LabColor } from './choice'
import type { CustomColors } from '../types/customize'

export interface LabBuildOptions {
  contrast: ContrastLevel
  highContrast: boolean
  vuetify0: boolean
  /** Also Vuetify's `--v-theme-*` (the `vuetify` option). */
  vuetify?: boolean
  /** `color.fixed`, flattened, placed again over the visitor's surfaces. */
  fixed?: Record<string, string>
}

/**
 * What the brand and status colors keep over the page, so what a site paints
 * with them (a button, a title, an alert) can still be told apart from it.
 */
const BRAND_MIN = 3

const pairs = (colors: ThemeColors, level: ContrastLevel): string[] => {
  const tokens = generateTokens(colors, level)
  const byName = new Map(tokens)
  return [
    ...checkTokenContrast(tokens, level).map(issue => `${issue.text} / ${issue.surface}`),
    ...checkTokenContrast(generateBoldSurface(colors, level)?.tokens ?? [], level).map(issue => `bold: ${issue.text} / ${issue.surface}`),
    ...checkTokenContrast(generateMenuSurface(colors, level)?.tokens ?? [], level).map(issue => `menu: ${issue.text} / ${issue.surface}`),
    ...TOKEN_ROLES
      .filter(role => byName.has(`fill-${role}`) && contrastRatio(byName.get(`fill-${role}`)!, byName.get('bg')!) < BRAND_MIN)
      .map(role => `fill-${role} / bg`),
  ]
}

/**
 * The text and outline pairs a variant would lose the contrast level on: the
 * ones the choice brings, not those the theme already has as it is.
 */
export function lostContrast(base: ThemeColors, chosen: ThemeColors, level: ContrastLevel): string[] {
  const already = new Set(pairs(base, level))
  return pairs(chosen, level).filter(pair => !already.has(pair))
}

/** The lightness steps tried around a color (OKLab), and how many tones get the full check. */
const LIGHTNESS_STEP = 0.03
const MAX_STEPS = 30
const MAX_CHECKS = 12

/**
 * The color to use for `name` when the visitor picks `color`: itself when
 * nothing loses legibility with it, else the closest tone, of the same hue,
 * lighter or darker, that keeps everything readable. `null` when none is found.
 * What comes back may still be adjusted by `applyChoice` (a background is kept
 * on its side).
 */
export function nearestColor(base: ThemeColors, choice: LabChoice, name: LabColor, color: string, level: ContrastLevel): string | null {
  const withColor = (tone: string): ThemeColors => applyChoice(base, { ...choice, colors: { ...choice.colors, [name]: tone } })
  const passes = (tone: string): boolean => !lostContrast(base, withColor(tone), level).length
  if (passes(color)) return color

  // Cheap first filter for a brand or status color: the full check builds every scale
  const background = (TOKEN_ROLES as readonly string[]).includes(name) ? applyChoice(base, choice).background : undefined
  const lightness = hexToOklab(color)[0]
  const chroma = chromaOf(color)
  let checks = 0

  for (let step = 1; step <= MAX_STEPS; step++) {
    for (const direction of [-1, 1]) {
      const target = lightness + direction * step * LIGHTNESS_STEP
      if (target < 0 || target > 1) continue
      const tone = colorWithHue(target, color, chroma) ?? oklabToHex(target, 0, 0)
      if (!tone || (background && contrastRatio(tone, background) < BRAND_MIN)) continue
      if (passes(tone)) return tone
      if (++checks === MAX_CHECKS) return null
    }
  }
  return null
}

/** The order colors are fitted in, one over the other: the page first, then the brand. */
const FITTING_ORDER: LabColor[] = ['background', ...LAB_COLORS.filter(name => name !== 'background')]

/** The lightness a brand color gets on a dark page (OKLab), about that of the built-in dark themes, and how much livelier. */
const DARK_LIGHTNESS = 0.72
const DARK_CHROMA_FACTOR = 1.15

/**
 * A brand's colors for a dark page. A deep color (the green of a sign) is
 * legible there but looks dull, and its text comes out washed: it is
 * lightened, with the same hue. Light ones stay, and so does the background.
 */
export function forDarkMode(colors: CustomColors): CustomColors {
  return Object.fromEntries(Object.entries(colors).map(([name, color]) => {
    const hex = asHex(color)
    if (!hex || name === 'background' || hexToOklab(hex)[0] >= DARK_LIGHTNESS) return [name, color]
    return [name, colorWithHue(DARK_LIGHTNESS, hex, chromaOf(hex) * DARK_CHROMA_FACTOR) ?? oklabToHex(DARK_LIGHTNESS, 0, 0) ?? hex]
  }))
}

/**
 * `theme.customize()` for a variant: the colors asked for as they are when
 * everything stays legible with them together, else each one, or the closest
 * tone to it. A color that isn't a hex one, or has no legible tone, is left out.
 * With a new `primary`, the `secondary` and `accent` left out come from it:
 * the theme's own belong to another brand.
 */
export function customizeVariant(base: ThemeColors, wanted: CustomColors, level: ContrastLevel): { colors: ThemeColors, applied: CustomColors } {
  const colors = Object.fromEntries(FITTING_ORDER.flatMap((name) => {
    const hex = asHex(wanted[name])
    return hex ? [[name, hex]] : []
  })) as CustomColors
  let choice: LabChoice = { ...choiceOf(base), colors }

  if (lostContrast(base, applyChoice(base, choice), level).length) {
    choice = { ...choice, colors: {} }
    for (const name of FITTING_ORDER) {
      const tone = colors[name] && nearestColor(base, choice, name, colors[name], level)
      if (tone) choice = { ...choice, colors: { ...choice.colors, [name]: tone } }
    }
  }

  const primary = choice.colors!.primary
  if (primary) {
    const derived = deriveSeeds({ primary }, base.dark === true ? 'dark' : 'light')
    for (const name of ['secondary', 'accent'] as const) {
      if (colors[name]) continue
      const tone = nearestColor(base, choice, name, derived[name] ?? primary, level) ?? primary
      choice = { ...choice, colors: { ...choice.colors, [name]: tone } }
    }
  }

  const result = applyChoice(base, choice)
  const applied = Object.fromEntries(Object.keys(choice.colors!).map(name => [name, result[name as LabColor]])) as CustomColors
  return { colors: result, applied }
}

/** `#RRGGBB` as the `r,g,b` Vuetify keeps its colors in. */
const channels = (hex: string): string => {
  const digits = hex.length === 4 ? hex.slice(1).replace(/./g, '$&$&') : hex.slice(1)
  return [0, 2, 4].map(i => Number.parseInt(digits.slice(i, i + 2), 16)).join(',')
}

/**
 * Vuetify paints from its own `--v-theme-*`, which it writes from the themes
 * registered at build time: these go over them, for the variant and its bold
 * theme, so its components follow the choice, from the first paint too. What
 * a component reads in JavaScript (`useTheme().current`) keeps the project's.
 */
function vuetifyCss(id: string, colors: ThemeColors, level: ContrastLevel): string {
  const themes = buildVuetifyThemes({ themes: { [id]: colors }, contrast: level } as unknown as ColorsConfig)
  const plain = themes[id]
  if (!plain) return ''
  // A choice that isn't bold leaves a `theme="…-bold"` component like the rest of the page
  return [[id, plain], [`${id}-bold`, themes[`${id}-bold`] ?? plain]]
    .map(([name, theme]) => {
      const vars = Object.entries((theme as typeof plain).colors).map(([key, value]) => `  --v-theme-${key}: ${channels(value)};`)
      vars.push(...Object.entries((theme as typeof plain).variables).map(([key, value]) => `  --v-${key}: ${typeof value === 'string' ? channels(value) : value};`))
      return `\n:root[${LAB_ATTRIBUTE}~='${id}'] .v-theme--${name as string} {\n${vars.join('\n')}\n}\n`
    })
    .join('')
}

/** The CSS of variants changed in the browser, over the built one. */
export function variantsCss(variants: Record<string, ThemeColors>, options: LabBuildOptions): string {
  return Object.entries(variants)
    .map(([id, colors]) => {
      const css = generateThemeVars(id, colors, options.contrast, options.highContrast, {
        vuetify0: options.vuetify0,
        lab: 'preview',
        fixed: options.fixed,
      })
      return options.vuetify ? css + vuetifyCss(id, colors, options.contrast) : css
    })
    .join('\n')
}

/** The CSS of the visitor's choices. */
export function choicesCss(themes: Record<string, ThemeColors>, choices: LabChoices, options: LabBuildOptions): string {
  return variantsCss(Object.fromEntries(
    Object.entries(choices).flatMap(([id, choice]) => themes[id] ? [[id, applyChoice(themes[id], choice)]] : []),
  ), options)
}
