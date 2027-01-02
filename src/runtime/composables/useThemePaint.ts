// runtime/composables/useThemePaint.ts
// Colors changed in the browser: the site's own (`theme.customize()`) and the
// visitor's (`color.lab`), each in its <style>. Not auto-imported. The color
// engine is only downloaded when there is something to paint.
import { useRuntimeConfig, useState } from '#app'
import type { AppliedColors, ThemeColors, ThemeCustomization } from '../../shared/types'
import type { LabChoices } from '../../shared/lab/choice'
import { CUSTOM_STYLE_ID, LAB_ATTRIBUTE, LAB_STYLE_ID } from '../../shared/constants'

const loadEngine = () => import('../../shared/lab/preview')

// One change at a time, in the order they were asked for (client only)
let queue: Promise<unknown> = Promise.resolve()

/** Writes one of the two sheets, or takes it away. The visitor's comes last: it wins. */
const writeSheet = (id: string, css: string) => {
  let style = document.getElementById(id)
  if (!css) {
    style?.remove()
    return
  }
  if (!style) {
    style = document.createElement('style')
    style.id = id
    document.head.insertBefore(style, id === CUSTOM_STYLE_ID ? document.getElementById(LAB_STYLE_ID) : null)
  }
  style.textContent = css
}

export const useThemePaint = (themes: Record<string, ThemeColors>) => {
  const config = useRuntimeConfig().public.venixJade
  /** The variants the site changed, whole. */
  const customized = useState<Record<string, ThemeColors>>('jade-theme-customized', () => ({}))
  /** What the visitor changed over them. */
  const choices = useState<LabChoices>('jade-theme-lab', () => ({}))

  const options = () => ({
    contrast: config?.engine?.contrast ?? 'AA' as const,
    highContrast: config?.engine?.highContrast === true,
    vuetify0: config?.engine?.vuetify0 === true,
    vuetify: config?.enabled?.vuetify === true,
    fixed: config?.fixed,
  })

  /** A variant's colors as the site shows them, before the visitor's choices. */
  const baseOf = (id: string): ThemeColors | undefined => customized.value[id] ?? themes[id]

  const paint = async () => {
    const ids = [...new Set([...Object.keys(customized.value), ...Object.keys(choices.value)])]
    if (!ids.length) {
      writeSheet(CUSTOM_STYLE_ID, '')
      writeSheet(LAB_STYLE_ID, '')
      document.documentElement.removeAttribute(LAB_ATTRIBUTE)
      return
    }
    const { choicesCss, variantsCss } = await loadEngine()
    writeSheet(CUSTOM_STYLE_ID, variantsCss(customized.value, options()))
    writeSheet(LAB_STYLE_ID, choicesCss({ ...themes, ...customized.value }, choices.value, options()))
    document.documentElement.setAttribute(LAB_ATTRIBUTE, ids.join(' '))
  }

  /** `theme.customize()` for the theme with these variants; `null` takes the changes off. */
  const customize = (variants: Partial<Record<'light' | 'dark', string>>, colors: ThemeCustomization | null): Promise<AppliedColors> => {
    const change = queue.then(async () => {
      const applied: AppliedColors = {}
      // Always over the theme as the project set it, never over the last change
      const ids = Object.values(variants)
      const next = Object.fromEntries(Object.entries(customized.value).filter(([id]) => !ids.includes(id)))

      for (const mode of ['light', 'dark'] as const) {
        const id = variants[mode]
        if (!id || !themes[id]) continue
        if (!colors) continue
        const { customizeVariant, forDarkMode } = await loadEngine()
        const { light, dark, ...shared } = colors
        const own = mode === 'dark' ? dark : light
        const result = customizeVariant(themes[id], { ...(mode === 'dark' ? forDarkMode(shared) : shared), ...own }, options().contrast)
        if (!Object.keys(result.applied).length) continue
        next[id] = result.colors
        applied[mode] = result.applied
      }
      customized.value = next
      await paint()
      return applied
    })
    queue = change.catch(() => {})
    return change
  }

  return { customized, choices, options, baseOf, loadEngine, paint, customize }
}
