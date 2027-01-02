import { fileURLToPath } from 'node:url'
import { defineNuxtModule, createResolver, addImports, useLogger } from '@nuxt/kit'
import type { NuxtModule } from '@nuxt/schema'
import { findScrollbarColorIssues } from './shared/css/scrollbar'
import { loadTheme } from './shared/utils/load'
import type { TypographyConfig, ScrollbarConfig, CursorConfig, ColorOptions, TranslationConfig, VuetifyOptions, IconOptions, JadeRuntimeConfig } from './shared/types'
import { DEFAULT_LOCALE, DEFAULT_LOCALE_COOKIE_NAME, DEFAULT_THEME } from './shared/constants'
import { resolveThemeColorName } from './shared/utils/theme-color'
import { resolveTransitionMaxNodes, resolveTransitionMode } from './shared/utils/theme-transition'
import { withAppBaseURL } from './shared/utils/base-url'
import { resolveContrast } from './shared/utils/contrast'
import { findUnknownKeys, resolveFeatureOption } from './shared/utils/options'
import { collectTokens } from './shared/css/tokens'
import { collectFixedTokens } from './shared/css/fixed'
import { registerAudit } from './setup/register-audit'
import type { AuditOptions } from './setup/register-audit'
import { openColorCache } from './setup/color-cache'
import { defaultColorOptions, findColorOptionIssues, findCursorThemeIssues } from './setup/color-options'
import { customizeTheme } from './setup/customize-theme'
import { registerPublicAssets } from './setup/register-assets'
import { registerThemeComponents } from './setup/register-components'
import { registerLabPrefetch } from './setup/lab-prefetch'
import { registerThemePlugins } from './setup/register-plugins'
import { registerColorRoles } from './setup/register-color-roles'
import { registerFocusCSS, registerThemeCSS } from './setup/register-css'
import { registerThemeTypes } from './setup/register-types'
import { registerFontPreloads } from './setup/register-fonts'
import { registerOverlayScrollbars } from './setup/register-scrollbar'
import { registerThemeVuetify } from './setup/register-vuetify'
import { registerThemeVuetify0 } from './setup/register-vuetify0'
import { registerColorEngine, registerThemeLab } from './setup/register-lab'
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
   * keeps its `useTheme()` on the same one. Off by default.
   */
  vuetify0?: boolean
  /**
   * Integrates `@nuxt/icon` and registers `<JadeIcon>` / `useJadeIcon`,
   * able to render an emoji, an Iconify icon (e.g. `line-md:home`, animated)
   * or an inline SVG from a single value. Installs `@nuxt/icon` automatically.
   */
  icon?: boolean | Partial<IconOptions>
  /**
   * Runs the color code audit (`venix-jade audit`) in `nuxt dev` and
   * `nuxt build` and warns in the terminal. `failOnError` stops the build;
   * `ignore` leaves files or folders out. Default: `true`.
   */
  audit?: boolean | Partial<Omit<AuditOptions, 'enabled'>>
}

const DEFAULT_OPTIONS: ModuleOptions = {
  translation: true,
  color: true,
  scrollbar: true,
  cursor: true,
  typography: true,
  vuetify: false,
  vuetify0: false,
  icon: true,
  audit: true,
}

/** The options up to 1.x that are gone, and what to do instead. */
const REMOVED_OPTIONS = {
  legacyNames: 'The names up to 1.5 (`useVenixTheme`, `--color-*`, `data-theme`…) no longer exist: see the migration guide.',
  experimental: 'Every theme has the semantic tokens now.',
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

  async setup(options, nuxt) {
    const resolver = createResolver(import.meta.url)

    if ((nuxt.options as unknown as { venixTheme?: unknown }).venixTheme) {
      useLogger('jade').warn('`venixTheme` was removed in 2.0, so everything in it is ignored. Rename it to `venixJade` in `nuxt.config`.')
    }

    // 1. Register public assets
    registerPublicAssets(nuxt, resolver)

    // 2. Load and customize the theme
    const baseTheme = loadTheme()
    const theme = customizeTheme(baseTheme, options)

    // 3. Register the composable and the ready-made theme switcher component
    addImports({ name: 'useJade', from: resolver.resolve('./runtime/composables/useJade') })
    registerThemeComponents(resolver)
    // Also without `color.lab`: the editor's chunk is built with the switcher either way
    registerLabPrefetch(nuxt)

    // The color engine's results from earlier starts, before anything asks for a color
    const colorCache = openColorCache(nuxt.options.rootDir)

    // 4. Resolve color and translation options
    const colorOptions = resolveFeatureOption<ColorOptions>(options.color, defaultColorOptions(theme))
    const issues = [
      ...findUnknownKeys('venixJade', options, Object.keys(DEFAULT_OPTIONS), REMOVED_OPTIONS),
      ...findColorOptionIssues(options.color, colorOptions, theme),
      ...findUnknownKeys('cursor', options.cursor, ['enabled', 'themed', 'defaultCursors', 'themeCursors'], { cursors: 'Use `defaultCursors`.' }),
      ...findScrollbarColorIssues(theme.customScrollbar.colors),
      ...findCursorThemeIssues(theme.customCursor.themeCursors, theme),
    ]
    for (const message of issues) useLogger('jade').warn(message)
    colorOptions.contrast = resolveContrast(colorOptions.contrast)
    const themeColorMeta = resolveThemeColorName(colorOptions.themeColorMeta)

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
    if (shouldApplyColors) registerFocusCSS(nuxt)
    registerThemeTypes(theme)
    registerFontPreloads(nuxt, assetTheme)

    // 6. Register plugins
    await registerThemePlugins(nuxt, resolver, shouldApplyColors)

    if (shouldApplyColors) {
      const auditOptions = resolveFeatureOption<AuditOptions>(options.audit, { enabled: true, failOnError: false, ignore: [] })
      registerAudit(nuxt, auditOptions, theme.customCursor?.enabled !== false, Object.keys(theme.colors.fixed ?? {}))
      if (auditOptions.enabled) registerColorRoles(nuxt, resolver)
    }

    // 7. Register the color themes with Vuetify, if enabled
    const vuetifyOptions = resolveFeatureOption<VuetifyOptions>(options.vuetify, {
      enabled: true,
    })
    registerThemeVuetify(nuxt, resolver, theme, colorOptions.defaultColor, vuetifyOptions.enabled)

    // 8. Register <JadeIcon> / useJadeIcon (`@nuxt/icon` is a module dependency)
    const iconOptions = resolveIconOptions(options.icon)
    registerThemeIcon(resolver, iconOptions)

    // After the icons: Vuetify0 follows the theme state above
    const vuetify0 = options.vuetify0 === true && colorOptions.enabled
    if (vuetify0) await registerThemeVuetify0(nuxt, resolver)

    if (shouldApplyColors) registerColorEngine(nuxt)

    // The visitor's own colors (`color.lab`)
    const lab = colorOptions.enabled && colorOptions.lab ? registerThemeLab(nuxt, resolver, assetTheme) : undefined

    // 9. Configure runtimeConfig
    // Only for `useJade().tokens`: they'd weigh on every page's HTML for nothing otherwise
    const tokens = colorOptions.enabled && needsRuntimeTokens(nuxt, colorOptions.runtimeTokens)
      ? withFixedTokens(collectTokens(theme.colors.themes, colorOptions.contrast || 'AA'), collectFixedTokens(theme.colors.themes, theme.colors.fixed, colorOptions.contrast || 'AA'))
      : {}
    const runtimeConfig: JadeRuntimeConfig = {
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
      ...(themeColorMeta && { themeColorMeta }),
      engine: {
        contrast: colorOptions.contrast || 'AA',
        highContrast: theme.colors.highContrast === true,
        vuetify0: theme.vuetify0 === true,
      },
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
    Object.assign(nuxt.options.runtimeConfig.public, { venixJade: runtimeConfig })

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
