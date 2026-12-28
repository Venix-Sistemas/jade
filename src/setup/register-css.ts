// src/setup/register-css.ts
import { addTemplate } from '@nuxt/kit'
import type { Nuxt } from '@nuxt/schema'
import type { ThemeConfig } from '../shared/types'
import { processTheme } from '../shared/css'
import { generateFocusCSS } from '../shared/css/focus'

export function registerThemeCSS(nuxt: Nuxt, theme: ThemeConfig, include?: (id: string) => boolean) {
  const css = processTheme(theme, include)

  if (css) {
    const template = addTemplate({
      filename: 'jade-theme.css',
      getContents: () => css,
      write: true,
    })
    nuxt.options.css.push(template.dst)
  }
}

/** The default focus ring. In a file of its own, since its layer has to be the first the page sees. */
export function registerFocusCSS(nuxt: Nuxt) {
  const template = addTemplate({ filename: 'jade-focus.css', getContents: generateFocusCSS, write: true })
  // After the other modules put theirs: a layer that comes first loses to all of them
  nuxt.hook('modules:done', () => {
    nuxt.options.css.unshift(template.dst)
  })
}
