// src/shared/css/fixed.ts
import type { ContrastLevel, ThemeColors } from '../types'
import { generateFixedSteps } from '../utils/scale'
import { FIXED_TOKENS, fixedTokenName, levelOf, tokensEnabled } from '../token-names'
import { boldSelector, generateBoldSurface } from './bold'
import { generateFaintMenu } from './faint-menu'
import { generateMenuSurface, menuOf } from './menu'
import { FALLBACK_BACKGROUND, generateTokens } from './tokens'
import { themeSelector } from './selector'
import type { LabSelector } from './selector'

/**
 * The tokens of the fixed colors (`color.fixed`): colors that mean something
 * by themselves (a rarity, an element) and stay the same on every theme. The
 * color as given never changes; what goes with it (the text over it, the
 * color as text, a soft background, an outline) is placed for the surfaces of
 * each area, like the role tokens are: the page of every variant, its bold
 * panel and its side menu.
 */

/** What an area gives its fixed colors to sit on. */
export interface FixedArea {
  /** Its `bg`, `bg-subtle` and `bg-muted`. */
  surfaces: [string, string, string]
  /** Its main text, which must stay legible on the soft backgrounds; none without the semantic tokens. */
  text?: string
}

/**
 * `[name, hex]` pairs, without the `--jade-` prefix, of every fixed color over
 * `area`: `fixed-<name>`, `on-fixed-<name>`, `bg-fixed-<name>`,
 * `text-fixed-<name>`, `border-fixed-<name>`.
 */
export function generateFixedTokens(fixed: Record<string, string>, area: FixedArea, level: ContrastLevel = 'AA'): Array<[string, string]> {
  const tokens: Array<[string, string]> = []
  for (const [name, color] of Object.entries(fixed)) {
    const steps = generateFixedSteps(color, area.surfaces, level, area.text)
    for (const [, kind] of FIXED_TOKENS) tokens.push([fixedTokenName(kind, name), steps[kind]])
  }
  return tokens
}

/** The area a token map describes (the page's, a panel's), or `null` when it lacks a surface. */
function areaOf(tokens: Map<string, string>, base?: Map<string, string>): FixedArea | null {
  const read = (name: string) => tokens.get(name) ?? base?.get(name)
  const [bg, subtle, muted] = [read('bg'), read('bg-subtle'), read('bg-muted')]
  if (!bg || !subtle || !muted) return null
  return { surfaces: [bg, subtle, muted], text: read('text') }
}

/**
 * The page of a variant. With the semantic tokens, their surfaces and text;
 * without, the backgrounds the theme writes, which are what its components
 * sit on.
 */
export function fixedPageArea(colors: ThemeColors, level: ContrastLevel): FixedArea {
  if (tokensEnabled(colors)) return areaOf(new Map(generateTokens(colors, level)))!
  const bg = colors.background ?? FALLBACK_BACKGROUND[colors.dark === true ? 'dark' : 'light']
  const subtle = colors.background2 ?? bg
  return { surfaces: [bg, subtle, colors.background3 ?? subtle] }
}

/** The bold panel of a variant, or `null` when it has none. */
function boldArea(colors: ThemeColors, level: ContrastLevel): FixedArea | null {
  const bold = generateBoldSurface(colors, level)
  return bold ? areaOf(new Map(bold.tokens)) : null
}

/**
 * The side menu of a variant, or `null` when it has none (no semantic tokens).
 * A `'soft'` menu only moves the page's `bg` to `bg-primary`; the others
 * redefine their own surfaces and text.
 */
function menuArea(colors: ThemeColors, level: ContrastLevel): FixedArea | null {
  if (!tokensEnabled(colors)) return null
  const page = new Map(generateTokens(colors, level))
  const kind = menuOf(colors)
  if (kind === 'bold') {
    const bold = generateMenuSurface(colors, level)
    return bold ? areaOf(new Map(bold.tokens)) : null
  }
  if (kind === 'soft') {
    const primary = page.get('bg-primary')
    return primary ? areaOf(new Map([['bg', primary]]), page) : null
  }
  const faint = generateFaintMenu(colors, level, kind === 'faint')
  return faint ? areaOf(new Map(faint), page) : null
}

/** The areas of a variant that redefine their tokens. */
export type FixedAreaKind = 'page' | 'bold' | 'menu'

const AREAS: Record<FixedAreaKind, (colors: ThemeColors, level: ContrastLevel) => FixedArea | null> = {
  page: fixedPageArea,
  bold: boldArea,
  menu: menuArea,
}

/** Each area of a variant at `level`: always its page, and its bold panel and side menu when it has them. */
export function fixedAreasOf(colors: ThemeColors, level: ContrastLevel): Array<{ kind: FixedAreaKind, area: FixedArea }> {
  return (Object.keys(AREAS) as FixedAreaKind[]).flatMap((kind) => {
    const area = AREAS[kind](colors, level)
    return area ? [{ kind, area }] : []
  })
}

const declare = (tokens: Array<[string, string]>, indent: string) => tokens.map(([name, value]) => `${indent}--jade-${name}: ${value};`).join('\n')

/** The declarations of `area` at AAA that differ from the ones at `level`, for `prefers-contrast: more`. */
function strictChanges(fixed: Record<string, string>, base: Array<[string, string]>, strict: FixedArea | null): Array<[string, string]> {
  if (!strict) return []
  const values = new Map(base)
  return generateFixedTokens(fixed, strict, 'AAA').filter(([name, value]) => values.get(name) !== value)
}

export interface FixedCss {
  /** The page's declarations, one per line, indented for the variant's own block. */
  vars: string
  /** The blocks of the bold panel and the side menu, and the AAA values with `highContrast`. */
  css: string
}

/**
 * The CSS of the fixed colors of a variant: the page's declarations, to go in
 * its block, and the blocks of its bold panel and side menu. Empty without
 * fixed colors.
 */
export function generateFixedCss(
  mode: string,
  colors: ThemeColors,
  fixed: Record<string, string> | undefined,
  requested: ContrastLevel = 'AA',
  highContrast = false,
  lab?: LabSelector,
): FixedCss {
  if (!fixed || !Object.keys(fixed).length) return { vars: '', css: '' }
  const level = levelOf(colors, requested)
  const strict = highContrast && level !== 'AAA'

  const selectors: Record<FixedAreaKind, string> = {
    page: themeSelector(mode, lab),
    bold: boldSelector(mode, lab),
    menu: `${themeSelector(mode, lab, true)} [data-jade-surface='menu']`,
  }
  const titles: Record<FixedAreaKind, string> = { page: '', bold: 'bold surfaces', menu: 'side menu' }

  let vars = ''
  let css = ''
  for (const { kind, area } of fixedAreasOf(colors, level)) {
    const selector = selectors[kind]
    const tokens = generateFixedTokens(fixed, area, level)
    if (kind === 'page') vars = declare(tokens, '  ')
    else css += `\n/* Fixed colors - ${mode} ${titles[kind]} */\n${selector} {\n${declare(tokens, '  ')}\n}\n`
    const changed = strict ? strictChanges(fixed, tokens, AREAS[kind](colors, 'AAA')) : []
    if (changed.length) css += `@media (prefers-contrast: more) {\n  ${selector} {\n${declare(changed, '    ')}\n  }\n}\n`
  }

  return { vars, css }
}

/**
 * The page tokens of the fixed colors of every variant, by variant id and
 * token name: what `useJade().tokens` adds to each variant's own.
 */
export function collectFixedTokens(themes: Record<string, ThemeColors>, fixed: Record<string, string> | undefined, level: ContrastLevel = 'AA'): Record<string, Record<string, string>> {
  const collected: Record<string, Record<string, string>> = {}
  if (!fixed || !Object.keys(fixed).length) return collected
  for (const [id, colors] of Object.entries(themes)) {
    const own = levelOf(colors, level)
    collected[id] = Object.fromEntries(generateFixedTokens(fixed, fixedPageArea(colors, own), own))
  }
  return collected
}
