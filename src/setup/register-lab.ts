// src/setup/register-lab.ts
import { createHash } from 'node:crypto'
import { addPlugin } from '@nuxt/kit'
import type { Resolver } from '@nuxt/kit'
import type { Nuxt } from '@nuxt/schema'
import type { ThemeConfig, JadeRuntimeConfig } from '../shared/types'
import { processTheme } from '../shared/css'
import { labRestoreScript } from '../shared/lab/restore-script'

/** `color.lab`: what restores the visitor's colors. The editor is part of the theme switcher. */
export function registerThemeLab(nuxt: Nuxt, resolver: Resolver, theme: ThemeConfig): NonNullable<JadeRuntimeConfig['lab']> {
  const version = createHash('sha256').update(processTheme(theme)).digest('hex').slice(0, 12)

  addPlugin({ src: resolver.resolve('./runtime/plugins/theme-lab.client'), mode: 'client' })

  // Before the page is painted: the CSS saved on the last visit
  nuxt.options.app.head.script ||= []
  nuxt.options.app.head.script.push({ innerHTML: labRestoreScript(version) })

  return { version }
}

/**
 * The color engine in the browser (`theme.customize()`, `color.lab`) is only
 * imported on demand: told to Vite up front, so the first use doesn't reload
 * the page in development.
 */
export function registerColorEngine(nuxt: Nuxt): void {
  nuxt.options.vite.optimizeDeps ||= {}
  nuxt.options.vite.optimizeDeps.include ||= []
  nuxt.options.vite.optimizeDeps.include.push('@venix-sistemas/jade > @adobe/leonardo-contrast-colors')
}
