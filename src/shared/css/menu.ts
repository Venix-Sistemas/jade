// src/shared/css/menu.ts
import type { ContrastLevel, ThemeColors, ThemeMenu } from '../types'
import { TEXT_MIN, contrastRatio } from '../utils/contrast'
import { TOKEN_ROLES, hasBrandAreas, levelOf, tokensEnabled } from '../token-names'
import { generateBoldSurface } from './bold'
import { PANEL_SCROLLBAR_VARS, changedTokens, declareTokens, highContrastCss } from './declarations'
import { generateFaintMenu } from './faint-menu'
import { generateTokens } from './tokens'
import { themeSelector } from './selector'
import type { LabSelector } from './selector'
import { vuetify0Vars } from './vuetify0'

/**
 * The side menu of a theme variant: an element with
 * `data-jade-surface="menu"`. Its `menu` choice says how much brand color it
 * takes: `'plain'`, none of it, in grays; `'faint'`, the page's tone with a
 * trace of `primary` (both in `faint-menu.ts`), `'soft'`, a light tone of it (`bg-primary`), or `'bold'`,
 * the same panel as the bold scope, also on a theme without brand areas.
 */

/** The `menu` of a variant: the one set, else `'bold'` on a theme with brand areas, `'faint'` on a dark one and `'soft'` on a light one. */
export function menuOf(colors: ThemeColors): ThemeMenu {
  return colors.menu ?? (hasBrandAreas(colors) ? 'bold' : colors.dark === true ? 'faint' : 'soft')
}

/** The bold panel's tokens for a `'bold'` menu, or `null` for a soft one. */
export function generateMenuSurface(colors: ThemeColors, level: ContrastLevel = 'AA') {
  return menuOf(colors) === 'bold' ? generateBoldSurface({ ...colors, brandAreas: true }, level) : null
}

/** `bg-primary` under the menu, with the page's text over it. References, so they follow the theme's own values. */
function softVars(colors: ThemeColors, level: ContrastLevel): string | null {
  const tokens = new Map(generateTokens(colors, level))
  if (!tokens.has('bg-primary')) return null
  // Muted and colored text are placed over the neutrals: where one doesn't read
  // over the tone, the next stronger one takes its place
  const reads = (text: string) => ['bg-primary', 'bg-primary-hover', 'bg-primary-active']
    .every(name => contrastRatio(tokens.get(text)!, tokens.get(name)!) >= TEXT_MIN[level])
  const stronger = [['text-muted', 'text'], ...TOKEN_ROLES.map(role => [`text-${role}`, `text-${role}-strong`])] as Array<[string, string]>
  return [
    '  --jade-bg: var(--jade-bg-primary);',
    '  --jade-bg-hover: var(--jade-bg-primary-hover);',
    '  --jade-bg-active: var(--jade-bg-primary-active);',
    ...stronger
      .filter(([text]) => tokens.has(text) && !reads(text))
      .map(([text, instead]) => `  --jade-${text}: var(--jade-${instead});`),
  ].join('\n')
}

/** The CSS of the menu of a variant, or an empty string without the semantic tokens or a `primary`. */
export function generateMenuCss(mode: string, colors: ThemeColors, requested: ContrastLevel = 'AA', highContrast = false, vuetify0 = false, lab?: LabSelector): string {
  if (!tokensEnabled(colors)) return ''
  const level = levelOf(colors, requested)
  const selector = `${themeSelector(mode, lab, true)} [data-jade-surface='menu']`
  const bold = generateMenuSurface(colors, level)
  const kind = menuOf(colors)
  // The panels barely set apart from the page: with a trace of the brand, or none
  const quiet = (at: ContrastLevel) => kind === 'faint' || kind === 'plain' ? generateFaintMenu(colors, at, kind === 'faint') : null
  const faint = quiet(level)
  const vars = bold
    ? [
        `  color-scheme: ${bold.dark ? 'dark' : 'light'};`,
        declareTokens(bold.tokens),
        PANEL_SCROLLBAR_VARS,
      ].join('\n')
    : faint ? declareTokens(faint) : softVars(colors, level)
  if (vars === null) return ''

  let css = `\n/* Side menu - ${mode} */\n${selector} {\n`
    + `${vars}\n`
    // Declared again here: resolved where it is declared, they must read the menu's tokens
    + (vuetify0 ? `${vuetify0Vars(colors)}\n` : '')
    + '  background-color: var(--jade-bg);\n'
    + '  color: var(--jade-text);\n'
    + '}\n'

  const own = bold?.tokens ?? faint
  if (own && highContrast && level !== 'AAA') {
    const strict = bold ? generateMenuSurface(colors, 'AAA')?.tokens : quiet('AAA')
    css += highContrastCss(selector, changedTokens(own, strict ?? []))
  }
  return css
}
