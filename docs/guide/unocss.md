[← Jade documentation](../../README.md#documentation)

# UnoCSS preset

<p align="center">
  <img alt="import: @venix-sistemas/jade/unocss" src="https://img.shields.io/badge/import-%40venix--sistemas%2Fjade%2Funocss-00A86B?style=for-the-badge">
  <a href="https://unocss.dev"><img alt="requires: UnoCSS" src="https://img.shields.io/badge/requires-UnoCSS-1F6FEB?style=for-the-badge"></a>
</p>

Add the preset to your `uno.config.ts` to use the theme colors as utilities (`bg-primary`, `bg-background`, `border-accent`, …):

```typescript
// uno.config.ts
import { defineConfig } from 'unocss'
import { jadeUnoPreset } from '@venix-sistemas/jade/unocss'

export default defineConfig({
  presets: [
    jadeUnoPreset(),
    // ...your other presets
  ],
})
```

It maps every [theme color](colors.md#themes), plus `inverse`, to the token of that color as the theme sets it (`primary: 'var(--jade-fill-primary)'`, `background: 'var(--jade-bg)'`, …), so utilities follow the active theme. Colors you define yourself in `uno.config.ts` take precedence.

Vuetify has classes of the same name for the brand and status colors (`text-primary`, `text-success`…). With [`vuetify: true`](vuetify.md), the components that use one as their text color still get the readable shade; on your own elements, `text-success` is the theme color as it is.

The [semantic tokens](semantic-tokens.md) are classes named after their CSS variable, with the `jade-` prefix: `--jade-bg-subtle` → `jade-bg-subtle`, `jade-text-muted`, `jade-border-strong`, `jade-fill-primary`, `jade-on-primary`, `hover:jade-bg-hover`. Each sets the property the token is for (`bg-*` and `fill-*` the background, `text-*` and `on-*` the text color, `border-*` the border color). The prefix keeps them apart from other color systems' classes (Vuetify's `text-primary`, or the `text-muted` and `bg-muted` of Bootstrap and shadcn), and from the plain `bg-primary` / `text-primary` above. They are rules, not theme colors, so there is no `/50` opacity (it doesn't apply to a `var()` anyway) and no ring, divider or gradient version. Pass `jadeUnoPreset({ tokens: false })` to leave them out.

The [fixed colors](colors.md#fixed-colors) (`color.fixed`) have classes too, once the preset knows their names: pass it the same object as the module option, from a file both configs import.

```typescript
// colors.ts
export const fixed = { rarity: { common: '#F6F8FF', rare: '#60CDFF', legendary: '#FFCE64' } }

// uno.config.ts
import { fixed } from './colors'
export default defineConfig({ presets: [jadeUnoPreset({ fixed })] })

// nuxt.config.ts
import { fixed } from './colors'
export default defineNuxtConfig({ venixJade: { color: { fixed } } })
```

Each color gets `jade-fixed-rarity-rare` (background), `jade-on-fixed-rarity-rare`, `jade-text-fixed-rarity-rare`, `jade-bg-fixed-rarity-rare` and `jade-border-fixed-rarity-rare`.

It also makes `cursor-default`, `cursor-pointer`, `cursor-text`, `cursor-grab` and `cursor-grabbing` use the [custom cursor](cursor.md#cursors-in-your-own-css) (`cursor: var(--jade-cursor-pointer, pointer)`, the system's when the module's cursor is off), with variants and `!` included (`hover:cursor-pointer`, `!cursor-default`). These replace `presetWind`'s rules of the same name wherever the preset sits in `presets`.

The preset has to be added by hand: `@unocss/nuxt` re-reads `uno.config.ts` from disk and discards a `theme` injected by other modules whenever your file declares its own `theme` key. As a preset in your own file, the colors survive that.
