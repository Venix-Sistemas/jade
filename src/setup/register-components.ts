// src/setup/register-components.ts
import { addComponent } from '@nuxt/kit'
import type { Resolver } from '@nuxt/kit'

export function registerThemeComponents(resolver: Resolver) {
  addComponent({
    name: 'JadeThemeSwitcher',
    filePath: resolver.resolve('./runtime/components/JadeThemeSwitcher'),
  })
}
