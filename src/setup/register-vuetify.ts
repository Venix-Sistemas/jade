// src/setup/register-vuetify.ts
import { addPlugin, addTemplate } from '@nuxt/kit'
import type { Resolver } from '@nuxt/kit'
import type { Nuxt } from '@nuxt/schema'
import type { ThemeConfig } from '../shared/types'
import { buildVuetifyThemes } from '../shared/vuetify'
import { generateVuetifyEmphasisCss } from '../shared/css/vuetify-emphasis'
import { generateVuetifySurfacesCss } from '../shared/css/vuetify-surfaces'
import type { VuetifyThemeDefinition } from '../shared/vuetify'

export { buildVuetifyThemes }

interface VuetifyRegisterModuleConfig {
  vuetifyOptions?: {
    theme?: {
      defaultTheme?: string
      themes?: Record<string, VuetifyThemeDefinition>
    }
  }
}

type RegisterModuleFn = (config: VuetifyRegisterModuleConfig) => void

/**
 * Registers the color themes with Vuetify (`vuetify-nuxt-module`) via the
 * `vuetify:registerModule` build hook, and adds a runtime plugin that
 * resolves the active theme (cookie) to keep Vuetify in sync with the rest
 * of the module. A safe no-op if vuetify-nuxt-module isn't installed.
 *
 * Requires `@venix-sistemas/jade` to appear BEFORE the Vuetify module
 * in `modules`, since the registration needs to happen before Vuetify
 * resolves its theme configuration.
 */
export function registerThemeVuetify(nuxt: Nuxt, resolver: Resolver, theme: ThemeConfig, defaultColor: string, enabled: boolean) {
  if (!enabled || theme.colors?.enabled === false) return

  const themes = buildVuetifyThemes(theme.colors)
  if (Object.keys(themes).length === 0) return

  const hookRegisterModule = nuxt.hook as unknown as (
    name: 'vuetify:registerModule',
    fn: (register: RegisterModuleFn) => void,
  ) => void

  hookRegisterModule('vuetify:registerModule', (register) => {
    register({
      vuetifyOptions: {
        theme: {
          defaultTheme: defaultColor,
          themes,
        },
      },
    })
  })

  addPlugin(resolver.resolve('./runtime/plugins/vuetify-theme'))

  const styles = addTemplate({ filename: 'venix-vuetify-emphasis.css', getContents: generateVuetifyEmphasisCss, write: true })
  nuxt.options.css.push(styles.dst)

  // The areas of `data-jade-surface`, with the Vuetify theme of their own surface
  const surfaces = generateVuetifySurfacesCss(theme.colors, themes)
  if (surfaces) {
    const template = addTemplate({ filename: 'venix-vuetify-surfaces.css', getContents: () => surfaces, write: true })
    nuxt.options.css.push(template.dst)
  }
}
