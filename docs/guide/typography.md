[← Jade documentation](../../README.md#documentation)

# Typography

<p align="center">
  <img alt="venixJade: typography" src="https://img.shields.io/badge/venixJade-typography-00A86B?style=for-the-badge">
  <img alt="default: on" src="https://img.shields.io/badge/default-on-2EA44F?style=for-the-badge">
  <a href="https://fonts.google.com/specimen/Iceberg"><img alt="font: Iceberg" src="https://img.shields.io/badge/font-Iceberg-1F6FEB?style=for-the-badge"></a>
</p>

Defines the app's base font: `--jade-font-family` and `--jade-font-size` on `:root`, plus an `@font-face` rule for each custom font. Vuetify components pick the font up by themselves (see below); in your own CSS, use the variables:

```css
body {
  font-family: var(--jade-font-family);
  font-size: var(--jade-font-size);
}
```

<p align="center">
  <img src="../images/readme/typography.png" alt="The Iceberg font at several sizes" width="800">
</p>

```typescript
venixJade: {
  typography: {
    defaultFonts: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif", // default
    fontSize: '16px', // default
    customFonts: [
      { name: 'MyFont', sources: { woff2: '/fonts/MyFont.woff2' }, weight: 'normal', style: 'normal', preload: true },
    ],
  },
}
```

`preload: true` adds a `<link rel="preload">` for the font's first source to the page `<head>`, so it downloads with the page instead of after the CSS, avoiding a flash of the fallback font. The module's own Iceberg font is preloaded.

Custom fonts come first in `--jade-font-family`, with `defaultFonts` as the fallback. The same font list also goes to Vuetify's `--v-font-body`/`--v-font-heading`, since Vuetify components don't inherit `font-family` from the page.

Visitors can turn the custom fonts off in the [switcher's settings](theme-switcher.md), or you can with `font.set(false)`: the module sets `data-jade-font="off"` on `<html>`, and those three variables keep only the `defaultFonts` (or become unset without them, so your `var(--jade-font-family, …)` fallback applies).
