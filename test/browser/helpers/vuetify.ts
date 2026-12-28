import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import type { Browser } from 'playwright-core'
import type { VuetifyThemeDefinition } from '../../../src/shared/vuetify'

/**
 * The playground's Vuetify and UnoCSS, the only place that has them installed,
 * rendered to HTML so a browser test can put the stylesheets it wants on the page.
 */

const playground = createRequire(new URL('../../../playground/package.json', import.meta.url))

/** Imports a package of the playground. */
export const fromPlayground = (id: string) => import(pathToFileURL(playground.resolve(id)).href)

/** Vue's `h`, Vuetify's components and what turns them into the markup and the theme stylesheet of a page. */
export async function loadVuetify() {
  const entry = playground.resolve('vuetify/dist/vuetify.esm.js')
  const requireVuetify = createRequire(entry)
  const { createSSRApp, h } = await import(pathToFileURL(requireVuetify.resolve('vue')).href)
  const { renderToString } = await import(pathToFileURL(requireVuetify.resolve('vue/server-renderer')).href)
  const { createVuetify, components } = await import(pathToFileURL(entry).href)

  return {
    h,
    components,
    css: readFileSync(playground.resolve('vuetify/dist/vuetify.css'), 'utf8'),
    async render(themes: Record<string, VuetifyThemeDefinition>, mode: string, samples: () => unknown): Promise<{ markup: string, themeCss: string }> {
      const vuetify = createVuetify({ ssr: true, theme: { defaultTheme: mode, themes } })
      const app = createSSRApp({ render: () => h('div', { class: `v-theme--${mode}` }, h(components.VDefaultsProvider, null, samples)) })
      app.use(vuetify)
      return { markup: await renderToString(app), themeCss: vuetify.theme.styles.value }
    },
  }
}

/**
 * Locally the Edge that is already installed; CI installs Chromium. Without the
 * graphics card, as the audit does: another program using it makes the pages wait.
 */
export const LAUNCH = { channel: process.env.CI ? undefined : 'msedge', args: ['--disable-gpu'] }
export const launchBrowser = (): Promise<Browser> => chromium.launch(LAUNCH)
