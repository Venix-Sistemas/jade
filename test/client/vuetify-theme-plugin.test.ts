import { afterEach, describe, expect, it, vi } from 'vitest'

/**
 * The first theme Vuetify renders with. On a prerendered or cached page the
 * HTML was rendered without the visitor's cookies: Vuetify has to hydrate with
 * the HTML's theme and only then change to the visitor's, because hydration
 * keeps the classes the HTML came with.
 */

type Hook = (...args: unknown[]) => void

const state: { rendered: { value: string | undefined }, hooks: Record<string, Hook> } = { rendered: { value: undefined }, hooks: {} }

vi.mock('#app', () => ({
  defineNuxtPlugin: (plugin: unknown) => plugin,
  useRuntimeConfig: () => ({ public: { venixJade: {} } }),
  useCookie: () => ({ value: undefined }),
  useState: () => state.rendered,
}))

async function start(rendered: string | undefined, onScreen: string) {
  state.rendered = { value: rendered }
  state.hooks = {}
  vi.stubGlobal('window', { __JADE_INITIAL_THEME__: onScreen, addEventListener: vi.fn() })
  vi.stubGlobal('document', { documentElement: { getAttribute: () => onScreen } })

  const { default: plugin } = await import('../../src/runtime/plugins/vuetify-theme') as unknown as { default: { setup: (app: unknown) => void } }
  const hook = (name: string, fn: Hook) => {
    state.hooks[name] = fn
  }
  plugin.setup({ hook, hooks: { hookOnce: hook }, payload: { serverRendered: true } })

  const themes = { light: {}, dark: {} }
  const vuetifyOptions = { theme: { themes, defaultTheme: 'dark' } }
  state.hooks['vuetify:before-create']!({ vuetifyOptions })

  const name = { value: vuetifyOptions.theme.defaultTheme }
  const change = vi.fn((id: string) => {
    name.value = id
  })
  state.hooks['vuetify:ready']!({ theme: { change, global: { name }, themes: { value: themes } } })
  return { name, change }
}

describe('vuetify-theme plugin on the client', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('hydrates with the theme of the HTML and changes to the visitor\'s after', async () => {
    const { name, change } = await start('dark', 'light')
    expect(name.value).toBe('dark')
    state.hooks['app:suspense:resolve']!()
    expect(change).toHaveBeenCalledExactlyOnceWith('light')
  })

  it('changes nothing when the HTML already has the visitor\'s theme', async () => {
    const { name, change } = await start('light', 'light')
    expect(name.value).toBe('light')
    state.hooks['app:suspense:resolve']!()
    expect(change).not.toHaveBeenCalled()
  })

  it('starts on the visitor\'s theme when the HTML doesn\'t say its own', async () => {
    expect((await start(undefined, 'light')).name.value).toBe('light')
  })

  it('ignores a theme Vuetify doesn\'t have', async () => {
    const { change } = await start('dark', 'unknown')
    state.hooks['app:suspense:resolve']!()
    expect(change).not.toHaveBeenCalled()
  })
})
