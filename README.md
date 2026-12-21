<p align="center">
  <img src="https://raw.githubusercontent.com/Venix-Sistemas/jade/master/docs/images/jade-transparent.png" alt="Jade logo" width="200">
</p>

<h1 align="center">Jade</h1>

<p align="center">
  <code>@venix-sistemas/jade</code>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@venix-sistemas/jade"><img src="https://badge.fury.io/js/@venix-sistemas%2Fjade.svg" alt="npm version"></a>
  <a href="https://opensource.org/licenses/MIT"><img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="License: MIT"></a>
  <a href="https://venix-sistemas.github.io/jade/"><img src="https://img.shields.io/badge/Live_demo-playground-00A86B.svg" alt="Live demo"></a>
</p>

<p align="center">
  The UI foundation for Nuxt applications, in a single module: color themes (including seasonal ones),<br>
  typography, scrollbar, cursor, icons and interface translations, with UnoCSS and Vuetify integrations.
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/Venix-Sistemas/jade/master/docs/images/readme/theme-switcher.webp" alt="JadeThemeSwitcher going through the dark themes (Venix, Carnival, Easter, Christmas, Halloween, Ocean), then Ocean in light and automatic mode, and its settings turning the custom scrollbar, cursor and font off and back on" width="800">
</p>

<p align="center">
  <a href="#installation">Installation</a> · <a href="#quick-setup">Quick Setup</a> · <a href="#documentation">Documentation</a> · <a href="#development">Development</a>
</p>

## Features

* 🎨 **Color customization**, with dark and light themes included
* 🌗 **Theme and mode picked separately**: any theme (Venix, Carnival, Christmas…) in light or dark, each following the system or fixed
* 🎃 **Seasonal themes**: Carnival, Halloween, Christmas and more
* 🏷️ **Fixed colors** (experimental): colors of the art, such as a game's rarities, kept the same on every theme, with legible text, soft backgrounds and outlines worked out for each one ([`color.fixed`](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/colors.md#fixed-colors))
* 📝 **Typography and font faces customization**
* 📜 **Scrollbar customization**
* 🖱️ **Cursor customization**
* 🎛️ **Ready-made theme switcher**: accessible, phone-friendly, with no UI kit dependency
* 🎞️ **Smooth theme switch**: a native cross-fade, skipped on big pages where it would be slow ([`color.transition`](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/colors.md#theme-transition))
* 🖥️ **System preference detection**, including seasonal themes by date
* 💾 **Cookie-consent-aware persistence**: nothing is written until the user opts in
* 🌐 **i18n**: internationalization and locale detection for theme names and your own strings
* ✨ **Unified icons**: emoji, Iconify (animated `line-md`, `mdi`, both bundled and tree-shaken offline) or inline SVG through one component
* 🎯 **UnoCSS preset** for the theme's color variables
* 🎭 **Vuetify 4** theme auto-configuration, kept in sync with live theme changes
* ⚡ **Nuxt-native integration**

## Installation

```bash
pnpm add @venix-sistemas/jade
# or
npm install @venix-sistemas/jade
```

Requires Nuxt 4.1 or newer.

## Quick Setup

### 1. Add the module

```typescript
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@venix-sistemas/jade'],
})
```

No configuration is needed: every module is on by default, except the Vuetify and Vuetify0 integrations and the experimental features, with built-in values. Later, set only what you want to change under `venixJade` — for example, your own brand theme as the one new visitors start on:

```typescript
venixJade: {
  color: {
    themes: {
      acme: {
        translations: { 'en-US': 'Acme', 'pt-BR': 'Acme' },
        light: { primary: '#1565C0', background: '#F5F8FC' },
        dark: { primary: '#64B5F6', background: '#0B1420' },
      },
    },
    defaultColor: 'acme',
  },
}
```

> [!IMPORTANT]
> **Venix** (`venix`) is the brand theme of Venix Sistemas: keep its colors as shipped. For another identity, add a theme of your own (as above) and point `defaultColor` at it. Venix stays available in the switcher next to it. Overriding Venix's colors logs a `[jade]` warning at build time, unless `color.allowVenixOverride` is `true`.

See [Modules](#modules) for what each one does.

### 2. Add the theme switcher

`<JadeThemeSwitcher>` is an auto-imported dropdown where visitors pick a theme and a mode (Automatic, Dark, Light). It has no dependency on Vuetify or any other UI kit:

```vue
<template>
  <JadeThemeSwitcher label="Website color" />
</template>
```

That's it: visitors can now pick a theme and a mode, and turn the custom scrollbar, cursor and font off. See [Theme switcher](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/theme-switcher.md) for its props, settings and styling, or [`useJade()`](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/use-jade.md) to build your own controls.

> [!NOTE]
> Coming from 1.5 or earlier? `venixTheme`, `useVenixTheme()`, `<VenixThemeSwitcher>` and the other old names still work while `legacyNames` is on (the default), until 2.0.0. **On a new project, turn them off** with `venixJade: { legacyNames: false }`. See [Names and compatibility](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/compatibility.md).

## Documentation

Each module and component has its own guide in [`docs/guide/`](https://github.com/Venix-Sistemas/jade/tree/master/docs/guide).

### Modules

Jade is a set of independent modules, each configured under its own key in `venixJade`. Every key accepts `false` (disable), `true` (enable with defaults) or an object (enable and customize); `vuetify0` and `legacyNames` are only `true` or `false`:

| Module | Key | Default | What it does |
| ------ | --- | ------- | ------------ |
| [Colors](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/colors.md) | `color` | `true` | Color themes (built-in, [seasonal](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/seasonal-themes.md), [accessibility](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/accessibility-themes.md), custom) in light and dark mode, saved per user, as CSS variables and a [UnoCSS preset](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/unocss.md) |
| [Typography](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/typography.md) | `typography` | `true` | Base font family, font size and `@font-face` rules |
| [Scrollbar](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/scrollbar.md) | `scrollbar` | `true` | A custom scrollbar that follows the active theme |
| [Cursor](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/cursor.md) | `cursor` | `true` | Custom cursor images |
| [Translation](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/translation.md) | `translation` | `true` | Detects the user's locale and translates theme names and your own strings |
| [Icons](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/icons.md) | `icon` | `true` | `<JadeIcon>`: emoji, Iconify (bundled offline) or inline SVG through one component |
| [Vuetify](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/vuetify.md) | `vuetify` | `false` | Registers the color themes with Vuetify and keeps it in sync |
| [Vuetify0](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/vuetify0.md) | `vuetify0` | `false` | Paints Vuetify0 with the theme and keeps its theme state in step |
| [Experimental](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/semantic-tokens.md#built-in-themes-and-experimental) | `experimental` | `false` | Experimental features to try on a project: today, the [semantic color tokens](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/semantic-tokens.md) on your own themes too, and on Vuetify |
| [Old names](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/compatibility.md) | `legacyNames` | `true` | Also writes the names used up to 1.5; turn it off on a new project |

### Themes, components and tools

| Guide | What's in it |
| ----- | ------------ |
| [Seasonal themes](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/seasonal-themes.md) | Dates, movable holidays, dates by language, your own seasons |
| [Accessibility themes](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/accessibility-themes.md) | High contrast, color blindness, photophobia, dyslexia |
| [Semantic tokens](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/semantic-tokens.md) (experimental) | Token names, surfaces, side menu, contrast, `experimental` |
| [Theme switcher](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/theme-switcher.md) | `<JadeThemeSwitcher>`: props, events, settings, styling |
| [Theme lab](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/theme-lab.md) (experimental) | Letting the visitor edit the theme's colors |
| [`useJade()`](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/use-jade.md) | The composable behind your own controls, typed theme names |
| [Saving preferences](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/saving-preferences.md) | Cookies and cookie consent |
| [Checking colors](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/color-audit.md) | `venix-jade audit` and the guide for AI assistants |

### Integrations and reference

The [Vuetify](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/vuetify.md) and [Vuetify0](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/vuetify0.md) integrations are modules, listed above.

| Guide | What's in it |
| ----- | ------------ |
| [UnoCSS preset](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/unocss.md) | Theme colors and tokens as utility classes |
| [Content-Security-Policy](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/content-security-policy.md) | The inline theme script under a strict CSP |
| [Names and compatibility](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/compatibility.md) | The names used up to 1.5 and `legacyNames` |
| [Third-party packages](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/third-party-packages.md) | What comes from others, and the licenses |
| [Brand](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/brand.md) | The Jade logo |

## Development

Working on Jade itself? See [development](https://github.com/Venix-Sistemas/jade/blob/master/docs/development/setup.md): the commands, the [playground](https://github.com/Venix-Sistemas/jade/tree/master/playground) and the plan for 2.0.0.

## License

[MIT](https://github.com/Venix-Sistemas/jade/blob/master/LICENSE)
