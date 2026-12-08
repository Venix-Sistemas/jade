// src/shared/css/layers.ts
import type { ThemeColors } from '../types'
import { tokensEnabled } from '../token-names'

/**
 * The workspace and the shadows (`LAYER_TOKENS`): what is closer is lighter.
 *
 * On a dark theme a floating panel rises by taking a lighter surface, and the
 * workspace stays the page. On a light one the page is already white, the
 * ceiling: the workspace sinks instead, to `bg-muted`, the last neutral step
 * where `text-muted` still reads at the contrast level, and the panels stay
 * white. The shadows are black in both modes, light on a light theme (where
 * they mark the edge) and deep on a dark one (where a lighter panel needs
 * them to stand off the page).
 *
 * `light-dark()` follows the `color-scheme` of where it is used, which the
 * theme and each surface set, so one rule serves every theme. Declared again
 * on each `data-jade-surface` area, where `bg-muted` and `bg` are its own.
 */
export function generateLayersCss(): string {
  return '\n/* Workspace and shadows: the canvas behind floating panels sinks on a light theme */\n'
    + ':root, [data-jade-surface] {\n'
    + '  --jade-bg-canvas: light-dark(var(--jade-bg-muted), var(--jade-bg));\n'
    + '  --jade-shadow-color: light-dark(rgba(0, 0, 0, 0.1), rgba(0, 0, 0, 0.6));\n'
    + '  --jade-shadow-color-near: light-dark(rgba(0, 0, 0, 0.08), rgba(0, 0, 0, 0.5));\n'
    + '  --jade-shadow-raised: 0 1px 2px var(--jade-shadow-color-near), 0 4px 14px var(--jade-shadow-color);\n'
    + '  --jade-shadow-overlay: 0 1px 3px var(--jade-shadow-color-near), 0 12px 32px var(--jade-shadow-color);\n'
    + '}\n'
}

/** Whether any variant has the semantic tokens the layers are made of. */
export function needsLayers(themes: Record<string, ThemeColors | unknown>): boolean {
  return Object.values(themes).some(colors => typeof colors === 'object' && colors !== null && tokensEnabled(colors as ThemeColors))
}
