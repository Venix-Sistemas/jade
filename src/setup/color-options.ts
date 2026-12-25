// src/setup/color-options.ts
// The `color` option: its defaults, and what the build says about a value that
// would otherwise be dropped or fixed without a word.
import type { ColorOptions, ThemeConfig } from '../shared/types'
import type { ModuleOptions } from '../module'
import { COLOR_PROPERTIES, DEFAULT_THEME } from '../shared/constants'
import { findTokenContrastIssues, findTokenOverrideIssues } from '../shared/css/tokens'
import { resolveContrast } from '../shared/utils/contrast'
import { normalizeFixedColors } from '../shared/utils/fixed-colors'
import { findThemeConfigIssues, overridesBrandColors } from '../shared/utils/merge-themes'
import { didYouMean, findUnknownKeys } from '../shared/utils/options'
import { resolveThemeColorName } from '../shared/utils/theme-color'
import { currentThemeName } from '../shared/utils/theme-resolve'
import { buildResolvedTheme, findInvalidDefaultColor, getBaseThemeEntries } from '../shared/utils/theme-config'
import { DEFAULT_TRANSITION_MAX_NODES, resolveTransitionMaxNodes, resolveTransitionMode } from '../shared/utils/theme-transition'

export function defaultColorOptions(theme: ThemeConfig): ColorOptions {
  return {
    enabled: theme.colors?.enabled !== false,
    apply: true,
    defaultColor: theme.colors?.defaultColor || DEFAULT_THEME,
    themes: {},
    iconFormat: 'svg',
    requireConsent: true,
    seasonal: true,
    accessibility: true,
    allowVenixOverride: false,
    contrast: 'AA',
    themeColorMeta: false,
    highContrast: false,
    lab: false,
    runtimeTokens: 'auto',
    splitStyles: true,
    transition: 'auto',
    transitionMaxNodes: DEFAULT_TRANSITION_MAX_NODES,
    fixed: {},
  }
}

/**
 * The build warnings about the `color` option: `option` as the project wrote
 * it, `colors` with the defaults filled in, and `theme` already customized with
 * it.
 */
export function findColorOptionIssues(option: ModuleOptions['color'], colors: ColorOptions, theme: ThemeConfig): string[] {
  const messages = findUnknownKeys('color', option, Object.keys(defaultColorOptions(theme)))
  const invalid = (name: keyof ColorOptions, rest: string) => messages.push(`\`color.${name}\` is \`${String(colors[name])}\`, which is not ${rest}`)

  if (colors.themeColorMeta && !resolveThemeColorName(colors.themeColorMeta)) {
    invalid('themeColorMeta', `a theme color (${COLOR_PROPERTIES.join(', ')}): \`theme-color\` is left alone.`)
  }
  if (resolveTransitionMode(colors.transition) !== colors.transition) {
    invalid('transition', '`true`, `false` or `\'auto\'`: using `\'auto\'`.')
  }
  if (resolveTransitionMaxNodes(colors.transitionMaxNodes) !== colors.transitionMaxNodes) {
    invalid('transitionMaxNodes', `a positive whole number: using ${DEFAULT_TRANSITION_MAX_NODES}.`)
  }
  if (resolveContrast(colors.contrast) !== colors.contrast) {
    invalid('contrast', '`\'AA\'`, `\'AAA\'` or `false`: using `\'AA\'`.')
  }

  const baseThemes = getBaseThemeEntries()
  if (!colors.enabled) return messages

  messages.push(...findThemeConfigIssues(baseThemes, colors.themes))
  messages.push(...normalizeFixedColors(colors.fixed).issues.map(message => `${message} It was left out of \`color.fixed\`.`))
  if (!colors.allowVenixOverride && overridesBrandColors(colors.themes)) {
    messages.push('`color.themes` changes the colors of `venix`, the Venix Sistemas brand theme. For another identity, add a theme of your own (e.g. `color.themes.myBrand`) and set `color.defaultColor` to its name; Venix stays in the switcher next to it. Set `color.allowVenixOverride: true` if changing Venix is intended.')
  }

  const defaultColorMessage = findInvalidDefaultColor(buildResolvedTheme({
    defaultTheme: colors.defaultColor,
    colorThemes: colors.themes,
    seasonal: colors.seasonal,
    accessibility: colors.accessibility,
  }).colors)
  if (defaultColorMessage) messages.push(defaultColorMessage)

  messages.push(...findTokenOverrideIssues(theme.colors.themes))
  const level = resolveContrast(colors.contrast)
  if (level) {
    // Only the themes the project changed or added: at `'AAA'` some built-in
    // colors can't reach 7:1 under black or white text, which isn't its to fix
    const own = new Set(Object.keys(colors.themes).flatMap(name => Object.values(theme.colors.groups[name]?.variants ?? {})))
    const projectThemes = Object.fromEntries(Object.entries(theme.colors.themes).filter(([id]) => own.has(id)))
    messages.push(...findTokenContrastIssues(projectThemes, level))
  }
  return messages
}

/** The keys of `cursor.themeCursors` that name no theme or variant, so their cursors never show. */
export function findCursorThemeIssues(themeCursors: Record<string, unknown> | undefined, { colors }: ThemeConfig): string[] {
  const known = [...Object.keys(colors.groups), ...Object.keys(colors.themes)]
  return Object.keys(themeCursors ?? {})
    .filter(name => !known.includes(name))
    .map((name) => {
      const renamed = currentThemeName(name)
      return `\`cursor.themeCursors.${name}\` matches no theme or variant, so it is ignored.${known.includes(renamed) ? ` It is called \`${renamed}\` since 2.0.` : didYouMean(name, known)}`
    })
}
