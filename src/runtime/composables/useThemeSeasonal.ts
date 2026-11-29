// runtime/composables/useThemeSeasonal.ts
import type { Ref } from 'vue'
import type { ResolvedTheme, ThemeMode } from '../../shared/types'
import { getActiveSeasonalTheme } from '../../shared/utils/theme-resolve'

export const useThemeSeasonal = (theme: ResolvedTheme, locale?: Ref<string>) => {
  const getActiveSeasonalThemeFor = (mode?: ThemeMode): string | null =>
    getActiveSeasonalTheme(theme.colors.groups, mode, new Date(), locale?.value)

  return {
    getActiveSeasonalTheme: getActiveSeasonalThemeFor,
  }
}
