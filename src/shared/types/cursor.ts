/** The cursors the module replaces. `grab` is the open hand over what can be moved, `grabbing` the closed one while moving it. */
export type CursorType = 'default' | 'pointer' | 'text' | 'grab' | 'grabbing'

export interface CursorImage {
  /** Image served from `public/`. */
  path: string
  /** The click point ("x y"). */
  hotspot?: string
}

/**
 * What a color theme shows as its cursor:
 * - `'themed'`: drawn in a very light tint of the theme's `primary`
 * - `'base'`: the project's `defaultCursors` images; a cursor without one is
 *   the operating system's, but a hand (`grab`, `grabbing`) is drawn in the
 *   theme's color, unless `themed` is `false`
 * - `'none'`: no custom cursor, the operating system's own
 * - an object: its own images; a cursor it leaves out is shown as if the
 *   theme had no entry
 */
export type ThemeCursor = 'themed' | 'base' | 'none' | Partial<Record<CursorType, CursorImage>>

export interface CursorConfig {
  enabled: boolean
  /**
   * What the themes without an entry in `themeCursors` show. Left out: the
   * `defaultCursors` images, and the cursors without one drawn as an SVG in
   * the theme's `primary`. `true` draws them all; `false` draws none.
   */
  themed?: boolean
  /** The project's own images, for every theme (see `themed`). Default: none. A drawn cursor falls back to the system's, not to these. */
  defaultCursors: Partial<Record<CursorType, CursorImage>>
  /**
   * Cursor per color theme, by theme name (both its variants, e.g. `venix`)
   * or variant id (just that one, e.g. `carnival-light`), which wins over
   * the theme name.
   */
  themeCursors?: Record<string, ThemeCursor>
}
