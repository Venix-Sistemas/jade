// src/shared/css/tokens.ts
import type { ContrastLevel, ThemeColors } from '../types'
import { generateBoldSurface } from './bold'
import { contrastRatio } from '../utils/contrast'
import { deriveSeeds } from '../utils/derive-seeds'
import { generateScales } from '../utils/scale'
import type { RoleScale } from '../utils/scale'
import { NEUTRAL_TOKENS, OVERRIDABLE_TOKEN_NAMES, ROLE_TOKENS, TOKEN_ROLES as ROLES, levelOf, neutralTintOf, parseStepRef, roleTokenName, tokenOverrides, tokensEnabled } from '../token-names'
import type { TokenRole } from '../token-names'

/**
 * The semantic color tokens of a theme variant (v1.4.0, experimental).
 *
 * Name: `--jade-<property>[-<role>][-<variant>][-<state>]`, where the
 * property says what the color is for (`bg`, `text`, `fill`, `on`, `border`).
 * Each token points at a step of the generated scales, whose pairs are
 * placed to meet WCAG contrast by construction (see `utils/scale.ts`).
 *
 * Roles: `primary`, `secondary`, `accent` and the status colors (`error`,
 * `info`, `success`, `warning`), each from the variant's seed of that name.
 */

/** Used when a token theme variant sets no `background`. */
export const FALLBACK_BACKGROUND = { light: '#FFFFFF', dark: '#121212' } as const

const tokenCache = new Map<string, Array<[string, string]>>()

/**
 * `[name, hex]` pairs, without the `--jade-` prefix, in the order they are
 * written. Memoized: the CSS and the build check ask for the same variant.
 */
export function generateTokens(colors: ThemeColors, requested: ContrastLevel = 'AA'): Array<[string, string]> {
  const level = levelOf(colors, requested)
  const key = JSON.stringify([colors.dark === true, colors.background, colors.surfaceBase, ROLES.map(role => colors[role]), level, neutralTintOf(colors), colors.borders, tokenOverrides(colors)])
  let tokens = tokenCache.get(key)
  if (!tokens) {
    tokens = buildTokens(colors, level)
    tokenCache.set(key, tokens)
  }
  return tokens
}

function buildTokens(colors: ThemeColors, level: ContrastLevel): Array<[string, string]> {
  const mode = colors.dark === true ? 'dark' : 'light'
  const background = colors.background ?? FALLBACK_BACKGROUND[mode]

  // The seeds the theme sets win; the roles it leaves out are derived from its
  // primary, so a theme with one color still gets every role (see `deriveSeeds`).
  const given: Record<string, string> = {}
  for (const role of ROLES) {
    const seed = colors[role]
    if (seed) given[role] = seed
  }
  const derived: Partial<Record<string, string>> = deriveSeeds(given, mode)
  const seeds: Record<string, string> = {}
  for (const role of ROLES) {
    const seed = given[role] ?? derived[role]
    if (seed) seeds[role] = seed
  }

  const overrides = tokenOverrides(colors)
  // A toned page (`backgroundTone`) is the page only: the surfaces come from the theme's own background
  const { neutral, roles } = generateScales(colors.surfaceBase ?? background, seeds, mode, level, {
    page: background,
    tint: neutralTintOf(colors) !== false,
    vivid: neutralTintOf(colors) === 'vivid',
    mutedOver: farthestNeutralSurface(overrides),
  })
  const tokens: Array<[string, string]> = NEUTRAL_TOKENS.map(([name, step]) => [name, neutral[step - 1]!])

  const primary = roles.primary
  if (primary) tokens.push(['border-focus', primary.steps[10]!])

  for (const role of ROLES) {
    const scale: RoleScale | undefined = roles[role]
    if (!scale) continue
    for (const [name, step] of ROLE_TOKENS) {
      tokens.push([roleTokenName(name, role), scale.steps[step - 1]!])
    }
    tokens.push([`on-${role}`, scale.on])
  }

  // Before the overrides, so a token re-pointed by the theme still wins
  if (colors.borders === 'soft') applyOverrides(tokens, softBorders(Object.keys(roles)), neutral, roles)
  applyOverrides(tokens, overrides, neutral, roles)

  return tokens
}

/**
 * `borders: 'soft'`: the decorative outlines move next to the surfaces they
 * surround (`bg-muted` for the neutral one, the role's `bg-hover` for its own).
 * `border-strong`, which outlines form fields at 3:1, stays.
 */
function softBorders(roles: string[]): Record<string, string> {
  return Object.fromEntries([
    ['border', 'neutral-3'],
    ...roles.map(role => [roleTokenName('border', role), `${role}-4`]),
  ])
}

/**
 * The farthest neutral step (1–12) the surfaces `text-muted` sits on were
 * moved to by `overrides` (`bg-muted: 'neutral-4'` → 4), or 0 when none moved.
 * Muted text is placed to reach the level over those, not only over the
 * default steps 1–3.
 */
function farthestNeutralSurface(overrides: Record<string, string>): number {
  let farthest = 0
  for (const name of ['bg', 'bg-subtle', 'bg-muted']) {
    const parsed = parseStepRef(overrides[name])
    if (parsed?.scale === 'neutral') farthest = Math.max(farthest, parsed.step)
  }
  return farthest
}

/**
 * Re-points the overridden tokens at another step of the same generated
 * scales (`{ 'bg-subtle': 'neutral-3' }`). Unknown names and references are
 * skipped here; `findTokenOverrideIssues` reports them at build time.
 */
function applyOverrides(
  tokens: Array<[string, string]>,
  overrides: Record<string, string>,
  neutral: string[],
  roles: Record<string, RoleScale>,
): void {
  for (const [name, ref] of Object.entries(overrides)) {
    const parsed = parseStepRef(ref)
    const entry = tokens.find(([tokenName]) => tokenName === name)
    if (!parsed || !entry || !OVERRIDABLE_TOKEN_NAMES.includes(name)) continue
    const scale = parsed.scale === 'neutral' ? neutral : roles[parsed.scale]?.steps
    const color = scale?.[parsed.step - 1]
    if (color) entry[1] = color
  }
}

/**
 * The `--jade-*` declarations for the AAA version of a variant, only for the
 * tokens whose value differs from the `level` version, or an empty string when
 * there is nothing to add (`level` is already AAA). Best effort: a pair that
 * can't reach 7:1 keeps the best the scale can do.
 */
export function generateHighContrastVars(colors: ThemeColors, level: ContrastLevel = 'AA'): string {
  if (levelOf(colors, level) === 'AAA') return ''
  const base = new Map(generateTokens(colors, level))
  return generateTokens(colors, 'AAA')
    .filter(([name, value]) => base.get(name) !== value)
    .map(([name, value]) => `    --jade-${name}: ${value};`)
    .join('\n')
}

/** The `--jade-*` declarations for `generateTokens`, one per line, indented for a theme block. */
export function generateTokenVars(colors: ThemeColors, level: ContrastLevel = 'AA'): string {
  return generateTokens(colors, level)
    .map(([name, value]) => `  --jade-${name}: ${value};`)
    .join('\n')
}

/**
 * The tokens of every variant with `tokens: true`, by variant id and token
 * name, as plain hex values — what the runtime config carries so the client
 * can read them without the color engine.
 */
export function collectTokens(themes: Record<string, ThemeColors>, level: ContrastLevel = 'AA'): Record<string, Record<string, string>> {
  const collected: Record<string, Record<string, string>> = {}
  for (const [id, colors] of Object.entries(themes)) {
    if (tokensEnabled(colors)) collected[id] = Object.fromEntries(generateTokens(colors, level))
  }
  return collected
}

/** A token used as text or outline, the tokens it sits on, and which kind of contrast it needs. */
type PairRule = [text: string, surfaces: string[], kind: 'text' | 'outline']

const NEUTRAL_SURFACES = ['bg', 'bg-subtle', 'bg-muted']

const NEUTRAL_RULES: PairRule[] = [
  ['text', [...NEUTRAL_SURFACES, 'bg-hover', 'bg-active'], 'text'],
  ['text-muted', NEUTRAL_SURFACES, 'text'],
  ['border-strong', ['bg', 'bg-subtle'], 'outline'],
  ['border-focus', ['bg', 'bg-subtle'], 'outline'],
]

function roleRules(role: string): PairRule[] {
  return [
    [`on-${role}`, [`fill-${role}`, `fill-${role}-hover`], 'text'],
    [`text-${role}`, [...NEUTRAL_SURFACES, `bg-${role}`], 'text'],
    [`text-${role}-strong`, [`bg-${role}-hover`, `bg-${role}-active`], 'text'],
    ['text', [`bg-${role}`, `bg-${role}-active`], 'text'],
    [`border-${role}-strong`, ['bg'], 'outline'],
  ]
}

/** WCAG 1.4.11: an outline that identifies a control needs 3:1 at both levels. */
const OUTLINE_MIN = 3
const TEXT_MIN: Record<ContrastLevel, number> = { AA: 4.5, AAA: 7 }

export interface TokenContrastIssue {
  /** The token used as text or outline. */
  text: string
  /** The token it sits on. */
  surface: string
  ratio: number
  min: number
}

/**
 * The pairs that fall short of `level`: text 4.5:1 (7:1 for AAA), outlines
 * 3:1. A pair is skipped when either token doesn't exist (a theme without
 * `secondary` has no `text-secondary`).
 */
export function checkTokenContrast(tokens: Array<[string, string]>, level: ContrastLevel): TokenContrastIssue[] {
  const byName = new Map(tokens)
  const roles = ROLES.filter(role => byName.has(`fill-${role}`))
  const issues: TokenContrastIssue[] = []

  for (const [text, surfaces, kind] of [...NEUTRAL_RULES, ...roles.flatMap(roleRules)]) {
    const foreground = byName.get(text)
    if (!foreground) continue
    const min = kind === 'text' ? TEXT_MIN[level] : OUTLINE_MIN
    for (const surface of surfaces) {
      const background = byName.get(surface)
      if (!background) continue
      const ratio = contrastRatio(foreground, background)
      if (ratio < min) issues.push({ text, surface, ratio, min })
    }
  }

  return issues
}

/** Truncated, not rounded, so a 4.496 doesn't read as a pass against 4.5. */
const formatRatio = (ratio: number) => (Math.floor(ratio * 100) / 100).toFixed(2)

/**
 * One build warning per token theme variant with pairs below `level`, or an
 * empty list when everything passes. Variants without tokens are skipped.
 */
export function findTokenContrastIssues(themes: Record<string, ThemeColors>, level: ContrastLevel): string[] {
  const messages: string[] = []

  for (const [id, colors] of Object.entries(themes)) {
    if (!tokensEnabled(colors)) continue
    const own = levelOf(colors, level)
    const issues = checkTokenContrast(generateTokens(colors, own), own)
    const boldIssues = checkTokenContrast(generateBoldSurface(colors, own)?.tokens ?? [], own)
    if (issues.length) messages.push(describeIssues(id, 'The semantic tokens', issues, own))
    if (boldIssues.length) messages.push(describeIssues(id, 'The bold surface tokens', boldIssues, own))
  }

  return messages
}

function describeIssues(id: string, what: string, issues: TokenContrastIssue[], level: ContrastLevel): string {
  const pairs = issues
    .map(issue => `\`${issue.text}\` on \`${issue.surface}\` ${formatRatio(issue.ratio)}:1 (needs ${issue.min}:1)`)
    .join('; ')
  const hint = level === 'AAA'
    ? 'Pick another seed, or set `color.contrast` to `\'AA\'` (or `false` to skip this check).'
    : 'Pick another seed, or set `color.contrast` to `false` to skip this check.'
  return `${what} of \`${id}\` fall short of WCAG ${level}: ${pairs}. ${hint}`
}

/** Whether the variant gets tokens for `role`: it has the seed, or a `primary` to derive one from. */
function hasRole(colors: ThemeColors, role: TokenRole): boolean {
  return Boolean(colors[role] || colors.primary)
}

/**
 * One build warning per token theme variant whose `tokens` overrides name an
 * unknown token (or `on-<role>`), a step that doesn't exist, or a role the
 * variant has no seed for. Those entries are ignored, so the warning is the
 * only sign.
 */
export function findTokenOverrideIssues(themes: Record<string, ThemeColors>): string[] {
  const messages: string[] = []

  for (const [id, colors] of Object.entries(themes)) {
    const problems: string[] = []
    for (const [name, ref] of Object.entries(tokenOverrides(colors))) {
      const parsed = parseStepRef(ref)
      if (!OVERRIDABLE_TOKEN_NAMES.includes(name)) problems.push(`\`${name}\` is not a token that can be overridden`)
      else if (!parsed) problems.push(`\`${name}\`: \`${String(ref)}\` is not a step (use \`neutral-1\` to \`neutral-12\`, \`primary-1\`…)`)
      else if (parsed.scale !== 'neutral' && !hasRole(colors, parsed.scale as TokenRole)) problems.push(`\`${name}\`: the variant has no \`${parsed.scale}\` seed and no \`primary\` to derive it from`)
    }
    if (problems.length) messages.push(`Some \`tokens\` overrides of \`${id}\` were ignored: ${problems.join('; ')}.`)
  }

  return messages
}
