// runtime/composables/useThemeLab.ts
// The visitor's own colors (`color.lab`): state, CSS and saving. Not
// auto-imported: only the editor and its plugin use it.
import { computed } from 'vue'
import { useCookie, useRuntimeConfig } from '#app'
import { useJade } from './useJade'
import { useThemePaint } from './useThemePaint'
import { applyChoice, choiceOf, decodeChoices, encodeChoices } from '../../shared/lab/choice'
import type { LabChoice, LabColor } from '../../shared/lab/choice'
import { LAB_COOKIE, LAB_STYLE_ID, THEME_COOKIE_OPTIONS } from '../../shared/constants'
import { hasCookieConsent } from '../../shared/utils/consent'

export const useThemeLab = () => {
  const config = useRuntimeConfig().public.venixJade
  const { theme } = useJade()
  const cookie = useCookie<string | null>(LAB_COOKIE, THEME_COOKIE_OPTIONS)
  const { customized: bySite, choices, options, baseOf, loadEngine, paint } = useThemePaint(theme.colors.themes)

  const canPersist = (): boolean => config?.requireConsent === false || hasCookieConsent()

  const forget = () => {
    cookie.value = null
    document.cookie = `${LAB_COOKIE}=; path=/; max-age=0; SameSite=Lax`
    try {
      localStorage.removeItem(LAB_COOKIE)
    }
    catch { /* storage can be blocked */ }
  }

  /** Saves the choices, when allowed; without consent they last for this visit only. */
  const persist = () => {
    const key = encodeChoices(choices.value)
    if (!key || !canPersist()) {
      forget()
      return
    }
    cookie.value = key
    const css = document.getElementById(LAB_STYLE_ID)?.textContent
    try {
      // Built over colors the site changed for this visit only: the next one starts from the theme again
      if (Object.keys(choices.value).some(id => bySite.value[id])) {
        localStorage.removeItem(LAB_COOKIE)
        return
      }
      localStorage.setItem(LAB_COOKIE, JSON.stringify({ v: config?.lab?.version, key, css, ids: Object.keys(choices.value).join(' ') }))
    }
    catch { /* storage can be blocked: the plugin builds the CSS again next time */ }
  }

  /**
   * Applies a choice to a variant, unless it would make some text or outline
   * lose the contrast level: then nothing changes, and those pairs are returned.
   */
  const set = async (id: string, choice: LabChoice): Promise<string[]> => {
    const base = baseOf(id)
    if (!base) return []
    const { lostContrast } = await loadEngine()
    const lost = lostContrast(base, applyChoice(base, choice), options().contrast)
    if (lost.length) return lost

    choices.value = { ...choices.value, [id]: choice }
    await paint()
    persist()
    return []
  }

  /**
   * Changes one color of a variant, or the closest tone to it that stays
   * legible. Returns the color in effect, or `null` when none was found and
   * nothing changed.
   */
  const setColor = async (id: string, name: LabColor, color: string): Promise<string | null> => {
    const base = baseOf(id)
    if (!base) return null
    const { nearestColor } = await loadEngine()
    const current = choices.value[id] ?? choiceOf(base)
    const tone = nearestColor(base, current, name, color, options().contrast)
    if (!tone) return null

    const choice = { ...current, colors: { ...current.colors, [name]: tone } }
    if ((await set(id, choice)).length) return null
    return applyChoice(base, choice)[name] ?? null
  }

  /** Back to the theme as the project set it: one variant, or all of them. */
  const reset = async (id?: string) => {
    choices.value = id ? Object.fromEntries(Object.entries(choices.value).filter(([key]) => key !== id)) : {}
    await paint()
    persist()
  }

  /** Brings back what was saved; builds the CSS only if the inline script couldn't. */
  const restore = async () => {
    const saved = decodeChoices(cookie.value, Object.keys(theme.colors.themes))
    if (!Object.keys(saved).length || !canPersist()) return
    choices.value = saved
    if (!document.getElementById(LAB_STYLE_ID)) {
      await paint()
      persist()
    }
  }

  return {
    choices,
    baseOf,
    customized: computed(() => Object.keys(choices.value).length > 0),
    set,
    setColor,
    reset,
    restore,
    persist,
  }
}
