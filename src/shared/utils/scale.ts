// src/shared/utils/scale.ts
import { BackgroundColor, contrast as wcagContrast, convertColorValue, createScale } from '@adobe/leonardo-contrast-colors'
import type { CssColor } from '@adobe/leonardo-contrast-colors'
import type { ContrastLevel, ThemeMode } from '../types'
import { OUTLINE_MIN, TEXT_MIN, contrastRatio, onColor, relativeLuminance } from './contrast'
import { chromaOf, colorWithHue, hexToOklab, lightnessOf, normalizeHex, tintToward } from './oklab'

/**
 * Build-time color scales for the semantic tokens (v1.4.0, experimental).
 *
 * A scale has 12 steps, defined by their contrast ratio against the theme's
 * background (not by fixed lightness), so the same ratios work in light and
 * dark mode. Importing this file pulls in the color engine: use it only at
 * build time (module setup), never from `src/runtime/`.
 */

export type { ContrastLevel }

export interface RoleScale {
  /** The 12 steps, light to strong, as `#RRGGBB`. Step 9 (index 8) is the seed. */
  steps: string[]
  /** Text and icon color on steps 9 and 10: white or black, whichever contrasts more. */
  on: '#FFFFFF' | '#000000'
}

export interface GeneratedScales {
  /** The neutral scale; step 1 (index 0) is exactly the background. */
  neutral: string[]
  roles: Record<string, RoleScale>
}

/** Contrast ratios of the neutral steps against the background. */
const NEUTRAL_RATIOS = [1, 1.05, 1.12, 1.2, 1.3, 1.5, 1.8, 2.3, 3, 3.5, 4.5, 12]

/** Ratios of role steps 1–8 (squeezed under the seed's own ratio when needed, see `fitUnderSeed`). */
const ROLE_RATIOS = [1.05, 1.12, 1.2, 1.3, 1.5, 1.8, 2.3, 3]

/** Gap kept between each border step and the next one, as a contrast ratio. */
const STEP_GAP = 0.01
/** Distance kept between step 8 and the seed (step 9), as a contrast ratio. */
const SEED_GAP = 0.1
/** How far the hover (step 10) sits from the seed, as a factor on its ratio. */
const HOVER_FACTOR = 1.12
/** Colored text (step 11) sits at least this much farther from the background than the seed. */
const TEXT_FACTOR = 1.15
/** Strong colored text (step 12) sits at least this much farther than the seed. */
const STRONG_TEXT_FACTOR = 1.4
/** No step is placed beyond this ratio: white on a near-black background tops out around 19.5. */
const MAX_RATIO = 15
/** The neutral steps (1–N) muted and colored text must reach the level on: every neutral background, `bg` to `bg-active`. */
const DEFAULT_TEXT_OVER = 5
/** ...and the last one a theme may lift a background to and still have its text placed over it. */
const MAX_TEXT_OVER = 10
/** Extra distance asked of a text step each time it falls short of its target. */
const NUDGE = 1.01
const MAX_NUDGES = 8

/** Where strong colored text (step 12) starts from, by level: past what text needs (`TEXT_MIN`). */
const STRONG_TEXT_FROM: Record<ContrastLevel, number> = { AA: 7, AAA: 10 }

/**
 * Leonardo 1.1.0 warns about its own code: `BackgroundColor` hands `createScale`
 * the deprecated `colorspace` option, so building one logs "colorspace is
 * deprecated" even though we only pass `colorSpace`. Nothing here can avoid it,
 * so that one message is dropped while it runs (it is synchronous) and anything
 * else still gets through.
 */
const ENGINE_NOISE = '`colorspace` is deprecated'

function withoutEngineNoise<T>(run: () => T): T {
  const warn = console.warn
  console.warn = (...args: unknown[]) => {
    if (typeof args[0] === 'string' && args[0].includes(ENGINE_NOISE)) return
    warn(...args)
  }
  try {
    return run()
  }
  finally {
    console.warn = warn
  }
}

/** The color engine. Swappable: nothing outside these functions knows about it. */
function generateSteps(key: string, background: string, ratios: number[]): string[] {
  return ratios.map((raw) => {
    const ratio = engineRatio(raw)
    const id = `${key} ${background} ${ratio}`
    let step = results.get(id)
    if (!step) {
      step = searchStep(key, background, ratio)
      remember(results, id, step, MAX_RESULTS)
    }
    return step
  })
}

/**
 * Every step the engine has found, by key color, background and ratio: it
 * depends on nothing else, apart from the versions of the module and of the
 * color libraries. At build time it is kept on disk between starts (see
 * `setup/color-cache.ts`).
 */
const results = new Map<string, string>()
/** Beyond this the oldest entry goes: in the color editor, every color tried adds some. */
const MAX_RESULTS = 50_000

export function engineResults(): ReadonlyMap<string, string> {
  return results
}

/** Steps found by an earlier run with the same versions. */
export function seedEngineResults(entries: Iterable<[string, string]>): void {
  for (const [id, step] of entries) remember(results, id, step, MAX_RESULTS)
}

function remember<Value>(map: Map<string, Value>, key: string, value: Value, max: number): void {
  if (map.size >= max) map.delete(map.keys().next().value!)
  map.set(key, value)
}

/** The ratio as the engine reads it: two decimals, and nothing under 1. */
function engineRatio(ratio: number): number {
  const normalized = ratio > 1 ? (ratio - 1) + 1 : ratio < -1 ? (ratio + 1) - 1 : 1
  return Math.round(normalized * 100) / 100
}

/** The positions of a key color's scale, white to black. */
const SWATCHES = 3000

/**
 * A key color's scale, from a position (0 to `SWATCHES`) to its hex. Leonardo
 * computes all the swatches to build one, and its `Theme` does that again on
 * every call; here each key color pays for it once.
 */
const keyScales = new Map<string, (position: number) => string>()
const MAX_KEY_SCALES = 1000

function keyScale(key: string): (position: number) => string {
  let scale = keyScales.get(key)
  if (!scale) {
    scale = createScale({ swatches: SWATCHES, colorKeys: [key as CssColor], colorSpace: 'OKLCH', shift: 1, smooth: true, asFun: true }) as unknown as (position: number) => string
    remember(keyScales, key, scale, MAX_KEY_SCALES)
  }
  return scale
}

interface EngineBackground {
  rgb: [number, number, number]
  /** HSLuv lightness (0–1), which tells the engine a dark page from a light one. */
  lightness: number
}

/**
 * What the engine measures against, by hex. Building one means 1,000 swatches to
 * find its lightness steps, and it depends on nothing but the color: every scale
 * over the same background shares it.
 */
const backgrounds = new Map<string, EngineBackground>()

function engineBackground(background: string): EngineBackground {
  let found = backgrounds.get(background)
  if (!found) {
    const lightness = Math.round(lightnessOf(background))
    // The color the engine takes for that lightness, which may differ from `background` by a unit
    const swatches = withoutEngineNoise(() => new BackgroundColor({ name: 'background', colorKeys: [background as CssColor], ratios: [1], colorSpace: 'OKLCH', output: 'RGB' }).backgroundColorScale as unknown as string[])
    const value = swatches[lightness]!
    found = { rgb: rgbOf(value), lightness: lightness / 100 }
    backgrounds.set(background, found)
  }
  return found
}

function rgbOf(color: string): [number, number, number] {
  const { r, g, b } = convertColorValue(color, 'HEX', true)
  return [r!, g!, b!]
}

/**
 * The color of `key`'s scale closest to `ratio` against the background: the
 * same binary search over the same scale as Leonardo's `Theme`, through its
 * public `createScale` and `contrast`. `test/unit/engine-parity.test.ts`
 * compares the two; Leonardo's version is pinned in `package.json`.
 */
function searchStep(key: string, background: string, ratio: number): string {
  const against = engineBackground(background)
  const scale = keyScale(key)
  const contrastAt = (position: number) => wcagContrast(rgbOf(scale(position)), against.rgb, against.lightness, 'wcag2')

  const direction = contrastAt(0) < contrastAt(SWATCHES) ? 1 : -1
  const target = ratio + 0.005
  let step = SWATCHES / 2
  let position = step
  let found = contrastAt(position)
  for (let tries = 0; tries < 100 && Math.abs(found - target) > 0.01; tries++) {
    step /= 2
    position += found < target ? step * direction : -step * direction
    found = contrastAt(position)
  }
  const color = scale(Math.round(position * 1000) / 1000)
  if (!color) throw new Error(`[jade] The color engine returned no color for ratio ${ratio} (key ${key}, background ${background}).`)
  return normalizeHex(color)
}

function isGray(hex: string): boolean {
  return hex.slice(1, 3) === hex.slice(3, 5) && hex.slice(3, 5) === hex.slice(5, 7)
}

/** The gray (`#RRGGBB`, equal channels) with the same relative luminance as `hex`. */
function grayWithLuminanceOf(hex: string): string {
  const y = relativeLuminance(hex)
  const encoded = y <= 0.0031308 ? y * 12.92 : 1.055 * y ** (1 / 2.4) - 0.055
  const channel = Math.round(Math.min(1, Math.max(0, encoded)) * 255).toString(16).padStart(2, '0').toUpperCase()
  return `#${channel}${channel}${channel}`
}

/** The worst contrast of `text` over any of `surfaces`. */
function worstContrast(text: string, surfaces: string[]): number {
  return Math.min(...surfaces.map(surface => contrastRatio(text, surface)))
}

/**
 * Re-places a text step until it reaches `target` over every surface it can
 * sit on. Ratios are measured against the background, so a surface that is
 * itself 1.2× away from it eats into the text's margin: this closes that gap
 * with the real colors instead of a guess.
 */
function reachTarget(
  ratio: number,
  target: number,
  surfaces: string[],
  place: (ratio: number) => string,
): { ratio: number, color: string } {
  let current = Math.min(ratio, MAX_RATIO)
  let color = place(current)
  for (let i = 0; i < MAX_NUDGES && current < MAX_RATIO; i++) {
    const worst = worstContrast(color, surfaces)
    if (worst >= target) break
    current = Math.min(MAX_RATIO, current * (target / worst) * NUDGE)
    color = place(current)
  }
  return { ratio: current, color }
}

/** A background with at least this OKLab chroma has a color of its own (`#FFF8F0` is 0.013; `#FAFAFA` is 0). */
export const THEMED_BACKGROUND_CHROMA = 0.004
/** Surfaces (steps 2–8) of a themed background gain this much chroma per unit of contrast ratio above 1... */
const SURFACE_CHROMA_GROWTH = 6
/** ...up to this many times the background's own chroma... */
const SURFACE_MAX_GROWTH = 3
/** ...and never beyond this chroma, so a surface stays a neutral. */
const SURFACE_MAX_CHROMA = 0.04
/** How far (OKLab lightness) a surface may move to keep its contrast ratio once its chroma changes. */
const SURFACE_LIGHTNESS_RANGE = 0.03

/**
 * A surface step with the background's hue and more of its chroma, at the
 * same contrast ratio against the background. The engine keeps the chroma of
 * its key (the background, nearly white or black) along the whole scale, so
 * each step ends up as colorful as the page and no more, and in light mode
 * the sRGB gamut caps that key's chroma. Surfaces drawn by hand do the
 * opposite: the farther from the page, the more color. This gives a step the
 * chroma it would hold at its own lightness, then moves its lightness a
 * hair to land back on `ratio`.
 */
function enrichSurface(step: string, background: string, ratio: number, ownChroma: number): string {
  const growth = Math.min(SURFACE_MAX_GROWTH, 1 + SURFACE_CHROMA_GROWTH * (ratio - 1))
  return tintStep(step, background, ratio, background, Math.min(SURFACE_MAX_CHROMA, ownChroma * growth))
}

/** `vivid` neutral scale: the most chroma a step may have, however colorful the seed is. */
const VIVID_MAX_CHROMA = 0.06
/** ...a step at the ratio of a card (1.05–1.3) gets this share of it, growing to all of it by 1.5... */
const VIVID_BASE_SHARE = 0.4
const VIVID_SHARE_GROWTH = 1.2
/** ...and text (from this ratio up) keeps only this share, so it reads as dark ink, not as a colored block. */
const VIVID_TEXT_FROM = 3
const VIVID_TEXT_SHARE = 0.6

/**
 * The chroma step `ratio` has in a `vivid` neutral scale: a share of what the
 * seed has (capped), growing with the distance from the page so a card is
 * clearly colored, a border more, and text settles at a deep tone of the hue.
 */
function vividChroma(seedChroma: number, ratio: number): number {
  const cap = Math.min(seedChroma, VIVID_MAX_CHROMA)
  const share = Math.min(1, VIVID_BASE_SHARE + VIVID_SHARE_GROWTH * (ratio - 1))
  return cap * share * (ratio >= VIVID_TEXT_FROM ? VIVID_TEXT_SHARE : 1)
}

/**
 * `step` recolored to the hue of `hueSource` at `chroma` (lowered when the
 * gamut can't hold it), its lightness moved a hair so the contrast ratio
 * against `background` lands back on `ratio`.
 */
function tintStep(step: string, background: string, ratio: number, hueSource: string, chroma: number): string {
  const L = hexToOklab(step)[0]

  let best = step
  let bestOff = Number.POSITIVE_INFINITY
  for (let i = -30; i <= 30; i++) {
    const candidate = colorWithHue(L + (i / 30) * SURFACE_LIGHTNESS_RANGE, hueSource, chroma)
    if (!candidate) continue
    const off = Math.abs(contrastRatio(candidate, background) - ratio)
    if (off < bestOff) {
      best = candidate
      bestOff = off
    }
  }
  return best
}

/** The neutral steps (1–N) a field's outline must reach 3:1 on: `bg`, `bg-subtle` and `bg-muted`. */
const DEFAULT_OUTLINE_OVER = 3
/** ...and the last one a theme may lift them to and still have the outline placed over it: the last background step. */
const MAX_OUTLINE_OVER = 5

/** The neutral steps text is placed over. */
const textSurfaces = (neutral: string[], textOver: number): string[] =>
  neutral.slice(0, Math.min(MAX_TEXT_OVER, Math.max(DEFAULT_TEXT_OVER, textOver)))

/**
 * The neutral scale: the theme's background and 11 steps leaning toward the
 * hue of `tintSeed` (usually the primary), or plain grays when it is `null`.
 * Step 1 is exactly `background`.
 * A background that has a color of its own (a peach `#FFF8F0`) is not pulled
 * toward the seed: its own hue is kept, and the surfaces and borders (steps
 * 2–8) get more of it the farther they sit from the page, as a hand-made
 * palette would, so a card doesn't look grayer than the page behind it.
 * Step 9 (outline) reaches 3:1 on steps 1–`outlineOver` (3 by default) and
 * step 11 (muted text) reaches the level on steps 1–`textOver` (5 by
 * default); step 12 is main text. A theme that lifts its surfaces to a later
 * step (`bg-active: neutral-6`) passes that step, so muted text still reaches
 * the level on them without reaching for step 12, which would erase the
 * difference between the two.
 */
export function generateNeutralScale(
  background: string,
  tintSeed: string | null,
  mode: ThemeMode,
  level: ContrastLevel = 'AA',
  textOver: number = DEFAULT_TEXT_OVER,
  vivid: boolean = false,
  page?: string,
  outlineOver: number = DEFAULT_OUTLINE_OVER,
): string[] {
  const exact = normalizeHex(background)
  const ownChroma = chromaOf(exact)
  const themed = tintSeed !== null && ownChroma >= THEMED_BACKGROUND_CHROMA
  const key = tintSeed && !themed ? tintToward(exact, tintSeed) : exact

  // The engine rounds each channel on its own, so a gray comes back a unit off
  // here and there (`#79797A`). With a gray background and no tint, every step
  // is snapped to the gray of the same luminance: the contrast doesn't move.
  const keepGray = !tintSeed && isGray(exact)
  // `vivid`: every step but the page takes the seed's hue (not the background's,
  // so a cream page still gets green cards under a green primary) at a chroma
  // that grows with its distance from the page, at the same contrast ratio.
  const vividHue = vivid ? tintSeed : null
  const vividSeedChroma = vividHue ? chromaOf(vividHue) : 0
  /** A step as the engine gave it, in the colors of this scale. */
  const finish = (step: string, ratio: number): string => {
    if (vividHue) return tintStep(step, exact, ratio, vividHue, vividChroma(vividSeedChroma, ratio))
    return keepGray ? grayWithLuminanceOf(step) : step
  }

  const ratios = [...NEUTRAL_RATIOS]
  ratios[10] = TEXT_MIN[level]
  // Step 1 is the background itself, never recolored
  const steps = generateSteps(key, key, ratios).map((step, i) => i === 0 ? exact : finish(step, ratios[i]!))
  if (themed && !vividHue) {
    for (let i = 1; i <= 7; i++) steps[i] = enrichSurface(steps[i]!, exact, ratios[i]!, ownChroma)
  }

  const withRatio = (ratio: number) => finish(generateSteps(key, key, [ratio])[0]!, ratio)

  // A page of another color than the one the surfaces come from takes step 1,
  // before the texts and outlines are placed: they must read on it
  if (page) steps[0] = normalizeHex(page)

  // Step 9 outlines form fields: 3:1 on the page, a card and a muted area.
  const outlineSurfaces = steps.slice(0, Math.min(MAX_OUTLINE_OVER, Math.max(DEFAULT_OUTLINE_OVER, outlineOver)))
  steps[8] = reachTarget(ratios[8]!, OUTLINE_MIN, outlineSurfaces, withRatio).color
  steps[10] = reachTarget(ratios[10]!, TEXT_MIN[level], textSurfaces(steps, textOver), withRatio).color

  return steps
}

/**
 * Ratios for steps 1–8 so they never overtake the seed (step 9). A seed that
 * sits close to the background (orange on white: 2.29:1) leaves less room than
 * the default list needs, so the whole list is squeezed to fit under it
 * instead of piling the last steps up against the ceiling.
 */
function fitUnderSeed(seedRatio: number): number[] {
  const top = ROLE_RATIOS.at(-1)!
  const ceiling = seedRatio - SEED_GAP
  if (ceiling >= top) return [...ROLE_RATIOS]

  const squeeze = Math.max(0, (ceiling - 1) / (top - 1))
  return ROLE_RATIOS.map((ratio, i) => Math.max(1 + STEP_GAP * (i + 1), 1 + (ratio - 1) * squeeze))
}

/**
 * A role's 12 steps, generated against the neutral scale it sits on.
 *
 * - Step 9 is the seed itself (the engine only gets close to it).
 * - `on` is white or black, whichever contrasts more with the seed.
 * - Step 10 (hover) moves away from `on`: lighter when `on` is black, darker
 *   when it's white, so the text on it never loses contrast.
 * - Steps 11 and 12 (colored and strong colored text) reach the level over
 *   the surfaces they sit on: neutral steps 1–`textOver` and this role's step 3
 *   for 11, this role's steps 4–5 for 12.
 */
export function generateScale(
  seed: string,
  neutral: string[],
  mode: ThemeMode,
  level: ContrastLevel = 'AA',
  textOver: number = DEFAULT_TEXT_OVER,
): RoleScale {
  const background = neutral[0]!
  const exactSeed = normalizeHex(seed)
  const seedRatio = contrastRatio(exactSeed, background)

  const on = onColor(exactSeed)

  // A lighter hover sits closer to a light background and farther from a dark one.
  const darkBackground = contrastRatio(background, '#000000') < contrastRatio(background, '#FFFFFF')
  const hoverFarther = (on === '#000000') === darkBackground
  const hoverRatio = Math.min(MAX_RATIO, Math.max(1.05, hoverFarther ? seedRatio * HOVER_FACTOR : seedRatio / HOVER_FACTOR))

  const target = TEXT_MIN[level]
  const textRatio = Math.max(target, seedRatio * TEXT_FACTOR)
  const strongTextRatio = Math.max(STRONG_TEXT_FROM[level], seedRatio * STRONG_TEXT_FACTOR, textRatio * TEXT_FACTOR)

  const ratios = [...fitUnderSeed(seedRatio), seedRatio, hoverRatio, textRatio, strongTextRatio]
  const steps = generateSteps(exactSeed, background, ratios)
  steps[8] = exactSeed

  // Each ratio is searched on its own, so a retry asks for that one only
  const withRatio = (ratio: number) => generateSteps(exactSeed, background, [ratio])[0]!

  const text = reachTarget(textRatio, target, [...textSurfaces(neutral, textOver), steps[2]!], withRatio)
  steps[10] = text.color

  // Keep strong text ahead of colored text even after the colored text moved.
  const strongStart = Math.max(strongTextRatio, text.ratio * TEXT_FACTOR)
  const strong = reachTarget(strongStart, target, [steps[3]!, steps[4]!], withRatio)
  steps[11] = strong.color

  return { steps, on }
}

/** The tokens of a fixed color (`color.fixed`) over one set of surfaces. */
export interface FixedSteps {
  /** The color as given. */
  fill: string
  /** White or black, whichever contrasts more with `fill`. */
  on: '#FFFFFF' | '#000000'
  /** A soft background of the color, with the area's text and `text` legible on it. */
  bg: string
  /** The color as text: `fill` when it reaches the level, else the nearest tone of it that does. */
  text: string
  /** An outline: `fill` when it reaches 3:1, else the nearest tone of it that does. */
  border: string
}

/** Where a fixed color's background moves, each closer to the page, when the area's text doesn't read on step 3. */
const FIXED_BG_FALLBACKS = [1.12, 1.05]

/**
 * A fixed color over the surfaces of an area (the page, a bold panel, a side
 * menu): `surfaces` are its `bg`, `bg-subtle` and `bg-muted`, and `text` its
 * main text, when it has one. Unlike a role, the color itself is kept
 * wherever it works: as text when it reaches the level on all of the
 * surfaces and on its own background, as an outline when it reaches 3:1 on
 * the first two. Where it doesn't, the nearest tone of its own scale that
 * does is used, so the hue stays.
 */
export function generateFixedSteps(
  color: string,
  surfaces: [string, string, string],
  level: ContrastLevel = 'AA',
  text?: string,
): FixedSteps {
  const fill = normalizeHex(color)
  const page = surfaces[0]
  const target = TEXT_MIN[level]
  const place = (ratio: number) => generateSteps(fill, page, [ratio])[0]!

  const on = onColor(fill)

  // Step 3 of its scale, as a role's soft background; closer to the page when the area's text would lose the level on it
  const seedRatio = contrastRatio(fill, page)
  const candidates = [fitUnderSeed(seedRatio)[2]!, ...FIXED_BG_FALLBACKS]
  let bg = page
  for (const ratio of candidates) {
    const candidate = place(ratio)
    if (text && contrastRatio(text, candidate) < target) continue
    bg = candidate
    break
  }

  const textOver = [...surfaces, bg]
  const asText = worstContrast(fill, textOver) >= target ? fill : reachTarget(target, target, textOver, place).color

  const outlineOver = [surfaces[0], surfaces[1]]
  const border = worstContrast(fill, outlineOver) >= OUTLINE_MIN ? fill : reachTarget(OUTLINE_MIN, OUTLINE_MIN, outlineOver, place).color

  return { fill, on, bg, text: asText, border }
}

/**
 * The neutral scale and one scale per role, for one theme variant.
 * `seeds` maps each role (`primary`, `secondary`…) to its seed color; the
 * neutral scale leans toward the first one unless `options.tint` is `false`.
 */
export function generateScales(
  background: string,
  seeds: Record<string, string>,
  mode: ThemeMode,
  level: ContrastLevel = 'AA',
  options: { tint?: boolean, textOver?: number, outlineOver?: number, vivid?: boolean, page?: string } = {},
): GeneratedScales {
  const entries = Object.entries(seeds)
  const tintSeed = options.tint === false ? null : (entries[0]?.[1] ?? background)
  const neutral = generateNeutralScale(background, tintSeed, mode, level, options.textOver, options.vivid === true, options.page, options.outlineOver)

  const roles: Record<string, RoleScale> = {}
  for (const [role, seed] of entries) roles[role] = generateScale(seed, neutral, mode, level, options.textOver)

  return { neutral, roles }
}
