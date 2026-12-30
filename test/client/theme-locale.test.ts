import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Ref } from 'vue'
import { loadTheme } from '../../src/shared/utils/load'
import { useThemeLocale } from '../../src/runtime/composables/useThemeLocale'

/** A prerendered page comes with the language of the build: the browser detects the visitor's once it hydrated. */

let state: Record<string, Ref<unknown>> = {}
let app = { payload: {} as { prerenderedAt?: number }, isHydrating: true, hooks: { hookOnce: (_: string, fn: () => void) => void hydrated.push(fn) } }
let hydrated: Array<() => void> = []
let path = '/'

// Vue isn't a dependency of the package itself; nothing here needs reactivity
const ref = <T>(value: T) => ({ value }) as Ref<T>
vi.mock('vue', () => ({ watch: () => {} }))
vi.mock('#app', () => ({
  useNuxtApp: () => app,
  useRequestHeaders: () => ({}),
  useRoute: () => ({ path }),
  useState: (key: string, init: () => unknown) => (state[key] ??= ref(init())),
}))

const theme = loadTheme()

function open(options: { prerendered?: boolean, hydrating?: boolean, at?: string, payload?: Record<string, unknown> } = {}) {
  hydrated = []
  path = options.at ?? '/'
  app = { ...app, payload: options.prerendered === false ? {} : { prerenderedAt: 1 }, isHydrating: options.hydrating ?? true }
  state = Object.fromEntries(Object.entries({ 'jade-theme-locale': 'en-US', 'jade-theme-locale-settled': false, ...options.payload }).map(([key, value]) => [key, ref(value)]))
  vi.stubGlobal('navigator', { language: 'pt-BR' })
  return useThemeLocale(theme, ref(undefined))
}
const hydrate = () => hydrated.splice(0).forEach(fn => fn())

describe('useThemeLocale on a prerendered page', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('keeps the language of the HTML while hydrating and takes the browser\'s after', () => {
    const { currentLocale } = open()
    expect(currentLocale.value).toBe('en-US')
    hydrate()
    expect(currentLocale.value).toBe('pt-BR')
  })

  it('takes it right away when first used after hydration', () => {
    expect(open({ hydrating: false }).currentLocale.value).toBe('pt-BR')
  })

  it('still puts the language of the URL first', () => {
    const { currentLocale } = open({ at: '/en/contact' })
    hydrate()
    expect(currentLocale.value).toBe('en-US')
  })

  it('keeps the language chosen with `setLocale`, at build time or while hydrating', () => {
    const built = open({ payload: { 'jade-theme-locale': 'es-ES', 'jade-theme-locale-settled': true } })
    hydrate()
    expect(built.currentLocale.value).toBe('es-ES')

    const chosen = open()
    chosen.setLocale('fr-FR')
    hydrate()
    expect(chosen.currentLocale.value).toBe('fr-FR')
  })

  it('detects only once, and never on a page rendered for the visitor', () => {
    const { currentLocale } = open()
    hydrate()
    path = '/en/contact'
    app.isHydrating = false
    useThemeLocale(theme, ref(undefined))
    expect(currentLocale.value).toBe('pt-BR')

    const ssr = open({ prerendered: false })
    hydrate()
    expect(ssr.currentLocale.value).toBe('en-US')
  })
})
