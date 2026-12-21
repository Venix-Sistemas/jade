// src/shared/token-names.ts

/**
 * Names of the semantic color tokens (v1.4.0, experimental), kept apart from
 * the code that generates their values (`css/tokens.ts`, which pulls in the
 * color engine) so the UnoCSS preset can list them without loading it.
 *
 * Name: `--jade-<property>[-<role>][-<variant>][-<state>]`, where the
 * property says what the color is for (`bg`, `text`, `fill`, `on`, `border`).
 */

/**
 * The roles that get their own tokens: the brand colors, `accent` and the
 * status colors, each from the seed of the same name in the theme variant.
 * The first one a variant sets also tints its neutral scale.
 */
export const TOKEN_ROLES = ['primary', 'secondary', 'accent', 'error', 'info', 'success', 'warning'] as const

export type TokenRole = typeof TOKEN_ROLES[number]

/** Neutral tokens and the step (1–12) of the neutral scale each one uses. */
export const NEUTRAL_TOKENS = [
  ['bg', 1],
  ['bg-subtle', 2],
  ['bg-muted', 3],
  ['bg-hover', 4],
  ['bg-active', 5],
  ['border', 6],
  ['border-strong', 9],
  ['text', 12],
  ['text-muted', 11],
  ['text-disabled', 8],
] as const satisfies ReadonlyArray<readonly [name: string, step: number]>

/** Per-role tokens and the step (1–12) of the role's scale each one uses. `on` is not a step: white or black. */
export const ROLE_TOKENS = [
  ['fill', 9],
  ['fill-hover', 10],
  ['bg', 3],
  ['bg-hover', 4],
  ['bg-active', 5],
  ['text', 11],
  ['text-strong', 12],
  ['border', 7],
  ['border-strong', 11],
] as const satisfies ReadonlyArray<readonly [name: string, step: number]>

/** Every token name, as a type: `'bg-subtle'`, `'fill-primary-hover'`, `'on-error'`… Built from the same lists as `TOKEN_NAMES`. */
export type TokenName = typeof NEUTRAL_TOKENS[number][0] | 'border-focus' | RoleTokenNames<TokenRole> | `on-${TokenRole}`

type RoleTokenNames<R extends string> = typeof ROLE_TOKENS[number][0] extends infer N
  ? N extends `${infer Property}-${infer Rest}` ? `${Property}-${R}-${Rest}` : N extends string ? `${N}-${R}` : never
  : never

/** `roleTokenName('fill-hover', 'primary')` → `'fill-primary-hover'`: the role goes after the property. */
export function roleTokenName(name: string, role: string): string {
  const [property, ...rest] = name.split('-')
  return [property, role, ...rest].join('-')
}

/** Every token name a theme with all the roles gets, in the order they are written. */
export const TOKEN_NAMES: readonly string[] = [
  ...NEUTRAL_TOKENS.map(([name]) => name),
  'border-focus',
  ...TOKEN_ROLES.flatMap(role => [
    ...ROLE_TOKENS.map(([name]) => roleTokenName(name, role)),
    `on-${role}`,
  ]),
]

/**
 * Tokens made of the others, the same on every theme with tokens: written once
 * on `:root` and on every `data-jade-surface` area (`css/layers.ts`), so they
 * read the tokens of the area they are in. A workspace that sits behind what
 * floats over it (a map, a board, the gray around a page), and the shadows of
 * what floats. Not in `TOKEN_NAMES`, which are a theme's own values.
 */
export const LAYER_TOKENS = ['bg-canvas', 'shadow-color', 'shadow-color-near', 'shadow-raised', 'shadow-overlay'] as const

export type LayerTokenName = typeof LAYER_TOKENS[number]

/**
 * The tokens of each fixed color (`color.fixed`), by what they are for: the
 * color as given, the text over it, a soft background, the color as text and
 * an outline. Named `<prefix>fixed-<name>`: `fixed-rarity-rare`,
 * `text-fixed-rarity-rare`… Not in `TOKEN_NAMES`, whose names every project shares.
 */
export const FIXED_TOKENS = [
  ['', 'fill'],
  ['on-', 'on'],
  ['bg-', 'bg'],
  ['text-', 'text'],
  ['border-', 'border'],
] as const satisfies ReadonlyArray<readonly [prefix: string, kind: string]>

export type FixedTokenKind = typeof FIXED_TOKENS[number][1]

/** `fixedTokenName('text', 'rarity-rare')` → `'text-fixed-rarity-rare'`. */
export function fixedTokenName(kind: FixedTokenKind, name: string): string {
  const prefix = FIXED_TOKENS.find(([, k]) => k === kind)![0]
  return `${prefix}fixed-${name}`
}

/**
 * The fixed color a token name belongs to, and which of its tokens it is:
 * `'text-fixed-rarity-rare'` → `{ kind: 'text', name: 'rarity-rare' }`, or
 * `null` for any other name.
 */
export function parseFixedToken(token: string): { kind: FixedTokenKind, name: string } | null {
  const match = /^(on-|bg-|text-|border-)?fixed-([a-z][a-z0-9]*(?:-[a-z0-9]+)*)$/.exec(token)
  if (!match) return null
  const prefix = match[1] ?? ''
  return { kind: FIXED_TOKENS.find(([p]) => p === prefix)![1], name: match[2]! }
}

/** Tokens that can be overridden: every one except `on-<role>`, which is white or black, not a step. */
export const OVERRIDABLE_TOKEN_NAMES: readonly string[] = TOKEN_NAMES.filter(name => !name.startsWith('on-'))

/** `tokens` of a theme: `true`, or an object of overrides (which also turns the tokens on). */
export function tokensEnabled(entry: { tokens?: boolean | object }): boolean {
  return entry.tokens === true || (typeof entry.tokens === 'object' && entry.tokens !== null)
}

/** The overrides in `tokens`, or none when it's a boolean. */
export function tokenOverrides(entry: { tokens?: boolean | Record<string, string> }): Record<string, string> {
  return typeof entry.tokens === 'object' && entry.tokens !== null ? entry.tokens : {}
}

/**
 * A step of a generated scale: `neutral-3`, `primary-9`… (1–12). The scale
 * is the same in light and dark (step 1 is the page, 12 the strongest text),
 * so one reference suits both modes.
 */
export function parseStepRef(ref: unknown): { scale: string, step: number } | null {
  if (typeof ref !== 'string') return null
  const match = /^([a-z]+)-(\d{1,2})$/.exec(ref)
  if (!match) return null
  const scale = match[1]!
  const step = Number(match[2])
  if (step < 1 || step > 12) return null
  if (scale !== 'neutral' && !(TOKEN_ROLES as readonly string[]).includes(scale)) return null
  return { scale, step }
}

/**
 * The `surfaces` of a variant: the one set, else `'bold'` on a light variant
 * that doesn't choose its neutrals with `neutralTint` either. A dark variant
 * has none by default.
 */
export function surfacesOf(entry: { dark?: boolean, neutralTint?: boolean | 'vivid', surfaces?: 'soft' | 'vivid' | 'bold' }): 'soft' | 'vivid' | 'bold' | undefined {
  if (entry.surfaces) return entry.surfaces
  return entry.dark === false && entry.neutralTint === undefined ? 'bold' : undefined
}

/** The contrast level of a variant's tokens: its own `contrast: 'AAA'`, else the project's. */
export function levelOf<Level extends 'AA' | 'AAA'>(colors: { contrast?: 'AAA' }, level: Level): Level | 'AAA' {
  return colors.contrast ?? level
}

/**
 * How the neutral tokens are tinted: `true` leans slightly toward the primary's
 * hue, `false` is plain gray, `'vivid'` takes the hue at a clearly visible
 * strength. `surfaces` `'soft'` and `'vivid'` say it themselves; with `'bold'`
 * it is the `neutralTint` set, else `'vivid'`; without `surfaces`, the
 * `neutralTint`, else `true`.
 */
export function neutralTintOf(entry: Parameters<typeof surfacesOf>[0]): boolean | 'vivid' {
  const surfaces = surfacesOf(entry)
  if (surfaces === 'bold') return entry.neutralTint ?? 'vivid'
  if (surfaces === 'vivid') return 'vivid'
  if (surfaces === 'soft') return true
  return entry.neutralTint ?? true
}
