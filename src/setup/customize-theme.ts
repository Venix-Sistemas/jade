// src/setup/customize-theme.ts
import type { ThemeConfig } from '../shared/types'
import type { ModuleOptions } from '../module'
import { resolveContrast } from '../shared/utils/contrast'
import { resolveFeatureOption } from '../shared/utils/options'
import { buildResolvedTheme } from '../shared/utils/theme-config'
import { normalizeFixedColors } from '../shared/utils/fixed-colors'

export function customizeTheme(baseTheme: ThemeConfig, options: ModuleOptions): ThemeConfig {
  const customized = structuredClone(baseTheme)
  customized.vuetify0 = options.vuetify0 === true

  // ===== TYPOGRAPHY / SCROLLBAR / CURSOR =====
  customized.typography = resolveFeatureOption(options.typography, customized.typography)
  customized.customScrollbar = resolveFeatureOption(options.scrollbar, customized.customScrollbar)
  customized.customCursor = resolveFeatureOption(options.cursor, customized.customCursor)

  // ===== COLORS =====
  const colorOption = options.color

  if (colorOption === false) {
    customized.colors.enabled = false
  }
  else if (typeof colorOption === 'object' && colorOption !== null) {
    if (colorOption.enabled === false) {
      customized.colors.enabled = false
    }

    // Same merge + normalization the runtime does (`buildResolvedTheme`), so
    // the generated CSS/Vuetify themes and the client always agree. Overrides
    // an existing theme, or adds a new one.
    const resolved = buildResolvedTheme({
      defaultTheme: colorOption.defaultColor || customized.colors.defaultColor,
      colorThemes: colorOption.themes,
      seasonal: colorOption.seasonal,
      accessibility: colorOption.accessibility,
    })
    customized.colors = { ...resolved.colors, enabled: customized.colors.enabled }
    if (colorOption.contrast !== undefined) customized.colors.contrast = resolveContrast(colorOption.contrast)
    if (colorOption.highContrast !== undefined) customized.colors.highContrast = colorOption.highContrast
    if (colorOption.lab !== undefined) customized.colors.lab = colorOption.lab
    if (colorOption.transition !== undefined) customized.colors.transition = colorOption.transition
    // Checked again in color-options.ts, which warns about what was left out
    const fixed = normalizeFixedColors(colorOption.fixed).colors
    if (Object.keys(fixed).length) customized.colors.fixed = fixed
  }

  return customized
}
