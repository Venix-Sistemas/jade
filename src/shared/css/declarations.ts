// src/shared/css/declarations.ts
// How tokens are written as CSS, shared by the page, the bold panel, the side
// menu and the fixed colors.

/** `[name, hex]` pairs, without the `--jade-` prefix. */
export type TokenPairs = Array<[name: string, value: string]>

/** The `--jade-*` declarations, one per line. */
export function declareTokens(tokens: TokenPairs, indent = '  '): string {
  return tokens.map(([name, value]) => `${indent}--jade-${name}: ${value};`).join('\n')
}

/** The pairs of `strict` whose value isn't the one in `base`: all a stricter level has to write. */
export function changedTokens(base: TokenPairs, strict: TokenPairs): TokenPairs {
  const values = new Map(base)
  return strict.filter(([name, value]) => values.get(name) !== value)
}

/** The block for visitors who ask their system for more contrast, or an empty string with nothing to change. */
export function highContrastCss(selector: string, changed: TokenPairs): string {
  if (!changed.length) return ''
  return `@media (prefers-contrast: more) {\n  ${selector} {\n${declareTokens(changed, '    ')}\n  }\n}\n`
}

/** What the custom scrollbar reads inside a panel painted in the brand color (see `css/scrollbar.ts`). */
export const PANEL_SCROLLBAR_VARS = [
  '  --jade-scrollbar-thumb: var(--jade-border-strong);',
  '  --jade-scrollbar-thumb-hover: var(--jade-fill-primary);',
  '  --jade-scrollbar-track: var(--jade-bg-subtle);',
  '  --jade-scrollbar-border: var(--jade-bg-subtle);',
].join('\n')
