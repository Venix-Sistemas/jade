// src/shared/unocss-preset.ts
import { COLOR_PROPERTIES } from './constants'
import { FIXED_TOKENS, LAYER_TOKENS, TOKEN_NAMES } from './token-names'
import { normalizeFixedColors } from './utils/fixed-colors'
import type { FixedColorsOption } from './types'

// Minimal structural type for UnoCSS's `Preset` — we don't import from
// `unocss`/`@unocss/core` because they're optional peers (the package isn't
// always installed in the consumer, and isn't a dependency of this module);
// TS's structural typing is already compatible with their real `Preset<Theme>`.
export interface JadeUnoPreset {
  name: string
  enforce: 'post'
  theme: {
    colors: Record<string, string>
  }
  rules: Array<[string, Record<string, string>]>
}

export interface JadeUnoPresetOptions {
  /**
   * Also exposes the semantic color tokens (experimental, v1.4.0) as classes
   * named after the CSS variable, with the `jade-` prefix: `--jade-bg-subtle`
   * → `jade-bg-subtle`, `jade-text-muted`, `jade-border-strong`,
   * `jade-fill-primary`, `jade-on-primary`… The prefix keeps them from
   * clashing with the classes of other color systems (Vuetify's `text-primary`,
   * Bootstrap's or shadcn's `text-muted`/`bg-muted`). They only have a value on
   * themes with `tokens: true`. Default: `true`.
   */
  tokens?: boolean
  /**
   * The project's fixed colors, the same object as `color.fixed` (keep it in
   * a file both configs import): each one gets the classes of its tokens,
   * `jade-fixed-rarity-rare` (background), `jade-on-fixed-rarity-rare`,
   * `jade-text-fixed-rarity-rare`, `jade-bg-fixed-rarity-rare` and
   * `jade-border-fixed-rarity-rare`. Only with `tokens`.
   */
  fixed?: FixedColorsOption
}

const CURSOR_TYPES = ['default', 'pointer', 'text', 'grab', 'grabbing'] as const

/**
 * What a token's first word says it is for, and the CSS property that sets:
 * `bg` and `fill` paint a background, `text` and `on` are text colors,
 * `border` is an outline.
 */
const TOKEN_PROPERTY: Record<string, string> = {
  bg: 'background-color',
  fixed: 'background-color',
  fill: 'background-color',
  text: 'color',
  on: 'color',
  border: 'border-color',
}

/**
 * UnoCSS preset that exposes the theme's colors as `theme.colors` (`primary`,
 * `secondary`, `background2`, ...), all pointing at the CSS vars this module
 * generates (`--jade-primary`, ...) — enables utilities like `text-primary`,
 * `bg-background2/80` or `border-accent`.
 *
 * With `tokens` (the default), the semantic tokens too, one class per token
 * named after its CSS variable: `--jade-text-muted` → `jade-text-muted`. They
 * are rules and not theme colors: the class says `jade-`, not the utility, and
 * sets the property the token is for (`bg-*`/`fill-*` the background, `text-*`/`on-*`
 * the text color, `border-*` the border color). See `VenixUnoPresetOptions`.
 *
 * Also points `cursor-default`, `cursor-pointer` and `cursor-text` at the
 * module's cursor variables (`--jade-cursor-pointer`, ...), falling back to the
 * system cursor when the module's cursor is off. `enforce: 'post'` puts these
 * after `presetWind`/`presetUno`, whose own `cursor-pointer` they replace,
 * wherever the preset sits in `presets`.
 *
 * Must be added manually to your `uno.config.ts`:
 *
 * ```ts
 * import { defineConfig } from 'unocss'
 * import { jadeUnoPreset } from '@venix-sistemas/jade/unocss'
 *
 * export default defineConfig({
 *   presets: [jadeUnoPreset()],
 * })
 * ```
 *
 * Not injected automatically: `@unocss/nuxt` reloads `uno.config.ts` from
 * disk on its own (to support HMR) and shallow-merges that file against any
 * config injected via hook — that silently discards a hook-injected `theme`
 * whenever the consumer's `uno.config.ts` already declares its own `theme`
 * key (even one without any colors). As a preset inside the `presets` array
 * itself, these colors become part of what's actually read from the file and
 * survive that merge.
 */
export function jadeUnoPreset(options: JadeUnoPresetOptions = {}): JadeUnoPreset {
  const colors: Record<string, string> = {
    inverse: 'var(--jade-inverse)',
  }

  for (const property of COLOR_PROPERTIES) {
    colors[property] = `var(--jade-${property})`
  }

  const rules: JadeUnoPreset['rules'] = CURSOR_TYPES.map(type => [`cursor-${type}`, { cursor: `var(--jade-cursor-${type}, ${type})` }])

  if (options.tokens !== false) {
    for (const name of TOKEN_NAMES) {
      const property = TOKEN_PROPERTY[name.split('-')[0]!]!
      rules.push([`jade-${name}`, { [property]: `var(--jade-${name})` }])
    }
    // The workspace and the shadows: `jade-bg-canvas`, `jade-shadow-raised`, `jade-shadow-overlay`
    for (const name of LAYER_TOKENS) {
      if (name.startsWith('shadow-color')) continue
      rules.push([`jade-${name}`, name.startsWith('shadow-') ? { 'box-shadow': `var(--jade-${name})` } : { 'background-color': `var(--jade-${name})` }])
    }
    // `color.fixed`: `jade-fixed-rarity-rare`, `jade-text-fixed-rarity-rare`…
    for (const name of Object.keys(normalizeFixedColors(options.fixed).colors)) {
      for (const [prefix] of FIXED_TOKENS) {
        const token = `${prefix}fixed-${name}`
        rules.push([`jade-${token}`, { [TOKEN_PROPERTY[token.split('-')[0]!]!]: `var(--jade-${token})` }])
      }
    }
  }

  return {
    name: 'jade',
    enforce: 'post',
    theme: { colors },
    rules,
  }
}

/** @deprecated Renamed to `jadeUnoPreset`; removed in 2.0. */
export const venixUnoPreset = jadeUnoPreset
/** @deprecated Renamed to `JadeUnoPreset`; removed in 2.0. */
export type VenixUnoPreset = JadeUnoPreset
/** @deprecated Renamed to `JadeUnoPresetOptions`; removed in 2.0. */
export type VenixUnoPresetOptions = JadeUnoPresetOptions
