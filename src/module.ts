import { fileURLToPath } from 'node:url'
import { defineNuxtModule, createResolver, addImports, useLogger } from '@nuxt/kit'
import type { NuxtModule } from '@nuxt/schema'
import { loadTheme } from './shared/utils/load'
import type { TypographyConfig, ScrollbarConfig, CursorConfig, ColorOptions, TranslationConfig, VuetifyOptions, IconOptions, ExperimentalConfig, VenixRuntimeConfig } from './shared/types'
import { COLOR_PROPERTIES, DEFAULT_LOCALE, DEFAULT_LOCALE_COOKIE_NAME, DEFAULT_THEME } from './shared/constants'
import { resolveThemeColorName } from './shared/utils/theme-color'
import { DEFAULT_TRANSITION_MAX_NODES, resolveTransitionMaxNodes, resolveTransitionMode } from './shared/utils/theme-transition'
import { withAppBaseURL } from './shared/utils/base-url'
import { resolveFeatureOption } from './shared/utils/options'
import { findDeprecatedThemeEntries, findThemeConfigIssues, overridesBrandColors } from './shared/utils/merge-themes'
import { buildResolvedTheme, findInvalidDefaultColor, getBaseThemeEntries } from './shared/utils/theme-config'
import { collectTokens, findTokenContrastIssues, findTokenOverrideIssues } from './shared/css/tokens'
import { collectFixedTokens } from './shared/css/fixed'
import { normalizeFixedColors } from './shared/utils/fixed-colors'
import { registerAudit } from './setup/register-audit'
import type { AuditOptions } from './setup/register-audit'
import { openColorCache } from './setup/color-cache'
import { customizeTheme } from './setup/customize-theme'
import { registerPublicAssets } from './setup/register-assets'
import { registerThemeComponents } from './setup/register-components'
import { registerLabPrefetch } from './setup/lab-prefetch'
import { withLegacyConfigKey } from './setup/legacy-config'
import type { ConfigKeys } from './setup/legacy-config'
import { registerThemePlugins } from './setup/register-plugins'
import { registerThemeCSS } from './setup/register-css'
import { registerThemeTypes } from './setup/register-types'
import { registerFontPreloads } from './setup/register-fonts'
import { registerOverlayScrollbars } from './setup/register-scrollbar'
import { registerThemeVuetify } from './setup/register-vuetify'
import { registerThemeVuetify0 } from './setup/register-vuetify0'
import { registerThemeLab } from './setup/register-lab'
import { needsRuntimeTokens } from './setup/runtime-tokens'
import { criticalThemes, registerThemeFiles } from './setup/split-styles'
import { registerThemeIcon } from './setup/register-icon'
import { iconDependencies, inlineModuleOptions, resolveIconOptions } from './setup/icon-dependency'

export type { FixedColorName, FixedColorsOption, FixedTokenName, LayerTokenName, ThemeName, ThemeOrVariantName, TokenName } from './shared/types'

export interface ModuleOptions {
  translation?: boolean | Partial<TranslationConfig>
  color?: boolean | Partial<ColorOptions>
  scrollbar?: boolean | Partial<ScrollbarConfig>
  cursor?: boolean | Partial<CursorConfig>
  typography?: boolean | Partial<TypographyConfig>
  /**
   * Registers the color themes with Vuetify (`vuetify-nuxt-module`), if
   * installed. Off by default — enable explicitly in projects using Vuetify.
   * Must come BEFORE the Vuetify module in `modules`.
   */
  vuetify?: boolean | Partial<VuetifyOptions>
  /**
   * Integrates Vuetify0 (`@vuetify/v0`, installed by the project): fills its
   * `--v0-*` variables with the theme colors, registers the themes in it and
   * keeps its `useTheme()` on the same one. Needs `legacyNames: false`, since
   * Vuetify0 uses `data-theme`. Off by default.
   */
  vuetify0?: boolean
  /**
   * Also writes and registers the names used up to 1.5, next to the new
   * `jade` ones: `data-theme` and the bare theme class on `<html>`,
   * `--color-*`, `--cursor-*`, `--font-family-base`, `data-venix-*`, the files
   * at the site root, `useVenixTheme`, `<VenixThemeSwitcher>`, `<VenixIcon>`.
   * Turn it off to avoid clashing with other packages. Default: `true`;
   * removed, with those names, in 2.0.
   */
  legacyNames?: boolean
  /**
   * Integrates `@nuxt/icon` and registers `<JadeIcon>` / `useJadeIcon`,
   * able to render an emoji, an Iconify icon (e.g. `line-md:home`, animated)
   * or an inline SVG from a single value. Installs `@nuxt/icon` automatically.
   */
  icon?: boolean | Partial<IconOptions>
  /**
   * Experimental features, to try them on a project. Off by default; a
   * build-time choice, with nothing for the visitor to switch. Today: the
   * semantic color tokens for every theme, built-in ones included (see
   * `ExperimentalConfig`).
   */
  experimental?: boolean | Partial<ExperimentalConfig>
  /**
   * Runs the color code audit (`venix-jade audit`) in `nuxt dev` and
   * `nuxt build` and warns in the terminal. `failOnError` stops the build;
   * `ignore` leaves files or folders out. Default: `true`.
   */
  audit?: boolean | Partial<Omit<AuditOptions, 'enabled'>>
}

// `venixTheme`, the config key up to 1.5, is still accepted by `nuxt.config`
// until 2.0. Under both names of the schema: a project is typed through one or the other.
declare module '@nuxt/schema' {
  interface NuxtConfig {
    /** @deprecated Renamed to `venixJade`; removed in 2.0. */
    venixTheme?: ModuleOptions
  }
}

declare module 'nuxt/schema' {
  interface NuxtConfig {
    /** @deprecated Renamed to `venixJade`; removed in 2.0. */
    venixTheme?: ModuleOptions
  }
}

const DEFAULT_OPTIONS: ModuleOptions = {
  translation: true,
  color: true,
  scrollbar: true,
  cursor: true,
  typography: true,
  vuetify: false,
  vuetify0: false,
  legacyNames: true,
  icon: true,
  experimental: false,
  audit: true,
}

const jadeModule: NuxtModule<ModuleOptions> = defineNuxtModule<ModuleOptions>({
  meta: {
    name: '@venix-sistemas/jade',
    configKey: 'venixJade',
    // The module is built and tested on Nuxt 4 (`@nuxt/kit` ^4); module
    // dependencies need 4.1. Older versions get a clear message, not the
    // first error that comes up.
    compatibility: { nuxt: '>=4.1.0' },
  },
  defaults: DEFAULT_OPTIONS,

  // `@nuxt/icon`, unless `icon` is off. Must stay synchronous (Nuxt 4.1)
  moduleDependencies(nuxt) {
    const inline = inlineModuleOptions(nuxt, jadeModule, fileURLToPath(import.meta.url))
    return iconDependencies(nuxt, inline, DEFAULT_OPTIONS)
  },

  async setup(moduleOptions, nuxt) {
    const resolver = createResolver(import.meta.url)

    // `venixTheme`, the config key up to 1.5
    const { options, warning } = withLegacyConfigKey(moduleOptions, nuxt.options as unknown as ConfigKeys)
    if (warning) useLogger('jade').warn(warning)
    const legacyNames = options.legacyNames !== false

    // 1. Register public assets
    registerPublicAssets(nuxt, resolver, legacyNames)

    // 2. Load and customize the theme
    const baseTheme = loadTheme()
    const theme = customizeTheme(baseTheme, options)

    // 3. Register the composable and the ready-made theme switcher component
    for (const name of legacyNames ? ['useJade', 'useVenixTheme'] : ['useJade']) {
      addImports({ name, from: resolver.resolve('./runtime/composables/useVenixTheme') })
    }
    registerThemeComponents(resolver, legacyNames)
    // Also without `color.lab`: the editor's chunk is built with the switcher either way
    registerLabPrefetch(nuxt)

    // The color engine's results from earlier starts, before anything asks for a color
    const colorCache = openColorCache(nuxt.options.rootDir)

    // 4. Resolve color and translation options
    const colorOptions = resolveFeatureOption<ColorOptions>(options.color, {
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
    })
    const themeColorMeta = resolveThemeColorName(colorOptions.themeColorMeta)
    if (colorOptions.themeColorMeta && !themeColorMeta) {
      useLogger('jade').warn(`\`color.themeColorMeta\` is \`${String(colorOptions.themeColorMeta)}\`, which is not a theme color (${COLOR_PROPERTIES.join(', ')}): \`theme-color\` is left alone.`)
    }
    if (resolveTransitionMode(colorOptions.transition) !== colorOptions.transition) {
      useLogger('jade').warn(`\`color.transition\` is \`${String(colorOptions.transition)}\`, which is not \`true\`, \`false\` or \`'auto'\`: using \`'auto'\`.`)
    }
    if (resolveTransitionMaxNodes(colorOptions.transitionMaxNodes) !== colorOptions.transitionMaxNodes) {
      useLogger('jade').warn(`\`color.transitionMaxNodes\` is \`${String(colorOptions.transitionMaxNodes)}\`, which is not a positive whole number: using ${DEFAULT_TRANSITION_MAX_NODES}.`)
    }
    for (const message of findDeprecatedThemeEntries(getBaseThemeEntries(), colorOptions.themes)) {
      useLogger('jade').warn(message)
    }
    if (colorOptions.enabled) {
      for (const message of findThemeConfigIssues(getBaseThemeEntries(), colorOptions.themes)) {
        useLogger('jade').warn(message)
      }
      for (const message of normalizeFixedColors(colorOptions.fixed).issues) {
        useLogger('jade').warn(`${message} It was left out of \`color.fixed\`.`)
      }
    }
    if (colorOptions.enabled && !colorOptions.allowVenixOverride && overridesBrandColors(getBaseThemeEntries(), colorOptions.themes)) {
      useLogger('jade').warn('`color.themes` changes the colors of `venix`, the Venix Sistemas brand theme. For another identity, add a theme of your own (e.g. `color.themes.myBrand`) and set `color.defaultColor` to its name; Venix stays in the switcher next to it. Set `color.allowVenixOverride: true` if changing Venix is intended.')
    }
    if (colorOptions.enabled) {
      const resolvedColors = buildResolvedTheme({
        defaultTheme: colorOptions.defaultColor,
        colorThemes: colorOptions.themes,
        seasonal: colorOptions.seasonal,
        accessibility: colorOptions.accessibility,
      }).colors
      const defaultColorMessage = findInvalidDefaultColor(resolvedColors)
      if (defaultColorMessage) useLogger('jade').warn(defaultColorMessage)
      for (const message of findTokenOverrideIssues(theme.colors.themes)) {
        useLogger('jade').warn(message)
      }
      if (colorOptions.contrast) {
        // The module's own default tokens (built-in themes) are not the
        // project's to fix, so they stay out of this check: at `'AAA'` a
        // seed can't reach 7:1 and the warning would have no cure.
        const projectThemes = Object.fromEntries(Object.entries(theme.colors.themes).filter(([id]) => !theme.colors.defaultTokens?.includes(id)))
        for (const message of findTokenContrastIssues(projectThemes, colorOptions.contrast)) {
          useLogger('jade').warn(message)
        }
      }
    }
    if (typeof options.cursor === 'object' && options.cursor?.cursors) {
      useLogger('jade').warn('`cursor.cursors` is deprecated and stops working in 2.0. Use `cursor.defaultCursors` instead.')
    }

    const shouldApplyColors = colorOptions.enabled && colorOptions.apply && theme.colors?.defaults !== false

    const translationOptions = resolveFeatureOption<TranslationConfig>(options.translation, {
      enabled: true,
      locale: '',
      defaultLocale: DEFAULT_LOCALE,
      cookieSync: DEFAULT_LOCALE_COOKIE_NAME,
      manageHtmlLang: false,
    })

    // 5. Register CSS
    registerOverlayScrollbars(nuxt, resolver, theme)
    // Fonts and cursors are files of the app: under `app.baseURL` when it isn't `/`
    const assetTheme = withAppBaseURL(theme, nuxt.options.app.baseURL)
    // Only in the build: in development one stylesheet keeps updating on its own
    const critical = shouldApplyColors && colorOptions.splitStyles && !nuxt.options.dev ? criticalThemes(colorOptions) : undefined
    const themeStyles = critical && await registerThemeFiles(nuxt, assetTheme, critical)
    registerThemeCSS(nuxt, assetTheme, themeStyles ? id => themeStyles.critical.includes(id) : undefined)
    registerThemeTypes(theme)
    registerFontPreloads(nuxt, assetTheme)

    // 6. Register plugins
    await registerThemePlugins(nuxt, resolver, shouldApplyColors)

    if (shouldApplyColors) {
      registerAudit(nuxt, resolveFeatureOption<AuditOptions>(options.audit, { enabled: true, failOnError: false, ignore: [] }), theme.customCursor?.enabled !== false, Object.keys(theme.colors.fixed ?? {}))
    }

    // 7. Register the color themes with Vuetify, if enabled
    const vuetifyOptions = resolveFeatureOption<VuetifyOptions>(options.vuetify, {
      enabled: true,
    })
    registerThemeVuetify(nuxt, resolver, theme, colorOptions.defaultColor, vuetifyOptions.enabled)

    // 8. Register <JadeIcon> / useJadeIcon (`@nuxt/icon` is a module dependency)
    const iconOptions = resolveIconOptions(options.icon)
    registerThemeIcon(resolver, iconOptions, legacyNames)

    // After the icons: Vuetify0 follows the theme state above
    const vuetify0 = options.vuetify0 === true && colorOptions.enabled
    if (vuetify0) await registerThemeVuetify0(nuxt, resolver, legacyNames)

    // The visitor's own colors (`color.lab`)
    const lab = colorOptions.enabled && colorOptions.lab ? registerThemeLab(nuxt, resolver, assetTheme) : undefined

    // 9. Configure runtimeConfig
    // Only for `useJade().tokens`: they'd weigh on every page's HTML for nothing otherwise
    const tokens = colorOptions.enabled && needsRuntimeTokens(nuxt, colorOptions.runtimeTokens)
      ? withFixedTokens(collectTokens(theme.colors.themes, colorOptions.contrast || 'AA'), collectFixedTokens(theme.colors.themes, theme.colors.fixed, colorOptions.contrast || 'AA'))
      : {}
    const runtimeConfig: VenixRuntimeConfig = {
      defaultTheme: theme.colors?.defaultColor || DEFAULT_THEME,
      colorThemes: colorOptions.themes,
      applyColors: shouldApplyColors,
      localeCookie: translationOptions.cookieSync,
      defaultLocale: translationOptions.defaultLocale,
      locale: translationOptions.locale,
      // Without the icon module, @nuxt/icon isn't installed — only emoji can render
      iconFormat: iconOptions.enabled ? colorOptions.iconFormat : 'emote',
      requireConsent: colorOptions.requireConsent,
      seasonal: colorOptions.seasonal,
      accessibility: colorOptions.accessibility,
      transition: resolveTransitionMode(colorOptions.transition),
      transitionMaxNodes: resolveTransitionMaxNodes(colorOptions.transitionMaxNodes),
      legacyNames,
      ...(themeColorMeta && { themeColorMeta }),
      ...(lab && { lab }),
      ...(themeStyles && { themeStyles }),
      tokens,
      ...(colorOptions.enabled && theme.colors.fixed && { fixed: theme.colors.fixed }),
      icon: {
        aliases: iconOptions.aliases,
      },
      enabled: {
        typography: theme.typography?.enabled !== false,
        // Something for the visitor to turn off (`font.available`)
        customFont: theme.typography?.enabled !== false && !!theme.typography?.customFonts?.length,
        scrollbar: theme.customScrollbar?.enabled !== false,
        cursor: theme.customCursor?.enabled !== false,
        color: colorOptions.enabled,
        translation: translationOptions.enabled,
        manageHtmlLang: translationOptions.manageHtmlLang,
        vuetify: vuetifyOptions.enabled,
        icon: iconOptions.enabled,
      },
    }
    // Not assigned by property: Nuxt infers that property's type from the app's own config
    Object.assign(nuxt.options.runtimeConfig.public, { venixTheme: runtimeConfig })

    // Every color is generated by now
    colorCache.save()
  },
})

/** Each variant's tokens with its fixed colors' added, also for a variant without semantic tokens. */
function withFixedTokens(tokens: Record<string, Record<string, string>>, fixed: Record<string, Record<string, string>>): Record<string, Record<string, string>> {
  const merged = { ...tokens }
  for (const [id, values] of Object.entries(fixed)) merged[id] = { ...merged[id], ...values }
  return merged
}

export default jadeModule
