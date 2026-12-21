// src/shared/types/runtime-config.ts
import type { ThemeStyles } from './color-options'
import type { ThemeEntry } from './colors'

/**
 * What the module puts in `runtimeConfig.public.venixTheme`. Its own
 * interface (and not only the augmentation below) so `module.ts` can check
 * what it assigns against this shape, not against the type Nuxt infers from
 * the app's config, which names every theme of that app.
 */
export interface VenixRuntimeConfig {
  defaultTheme: string
  colorThemes: Record<string, Partial<ThemeEntry>>
  applyColors: boolean
  localeCookie: string
  defaultLocale: string
  locale: string
  iconFormat: 'emote' | 'css' | 'svg'
  requireConsent: boolean
  seasonal: boolean
  accessibility: boolean
  /** `legacyNames`: whether the names up to 1.5 are written too. */
  legacyNames: boolean
  /** The color of each variant that drives `<meta name="theme-color">` (`color.themeColorMeta`); absent when it is off. */
  themeColorMeta?: string
  /**
   * The semantic tokens of every theme variant with `tokens: true`, by
   * variant id (`{ 'light': { 'text-primary': '#CF0000', ... } }`), with
   * the tokens of the fixed colors (`color.fixed`) of every variant.
   * Generated at build time; empty when no theme uses tokens (the
   * built-in themes do, so only with `color: false` is it empty).
   */
  tokens?: Record<string, Record<string, string>>
  /** `color.fixed`, flattened: each fixed color as given (`#RRGGBB`) by name (`rarity-rare`). Absent without any. */
  fixed?: Record<string, string>
  /** `color.lab`: what the browser needs to build a visitor's colors; absent when off. */
  lab?: {
    contrast: 'AA' | 'AAA'
    highContrast: boolean
    vuetify0: boolean
    /** Changes with the built CSS, so a cached custom CSS of another build isn't reused. */
    version: string
  }
  /** `color.transition`: whether the theme switch cross-fades (`'auto'`: only on light pages). */
  transition: boolean | 'auto'
  /** `color.transitionMaxNodes`: with `'auto'`, the most elements a page may have to animate. */
  transitionMaxNodes: number
  /** `color.splitStyles`: the themes' own stylesheets; absent in development and when off. */
  themeStyles?: ThemeStyles
  icon: {
    aliases: Record<string, string>
  }
  enabled: {
    typography: boolean
    customFont: boolean
    scrollbar: boolean
    cursor: boolean
    color: boolean
    translation: boolean
    manageHtmlLang: boolean
    vuetify: boolean
    icon: boolean
  }
}

declare module '@nuxt/schema' {
  interface PublicRuntimeConfig {
    venixTheme?: VenixRuntimeConfig
  }
}

declare global {
  interface Window {
    __VENIX_INITIAL_THEME__?: string
  }
}

export { }
