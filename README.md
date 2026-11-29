<p align="center">
  <img src="./docs/images/jade-transparent.png" alt="Jade logo" width="200">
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
  <img src="./docs/images/readme/theme-switcher.webp" alt="JadeThemeSwitcher going through the dark themes (Venix, Carnival, Easter, Christmas, Halloween, Ocean), then Ocean in light and automatic mode, and its settings turning the custom scrollbar, cursor and font off and back on" width="800">
</p>

## Features

* 🎨 **Color customization**, with dark and light themes included
* 🌗 **Theme and mode picked separately**: any theme (Venix, Carnival, Christmas…) in light or dark, each following the system or fixed
* 🎃 **Seasonal themes**: Carnival, Halloween, Christmas and more
* 📝 **Typography and font faces customization**
* 📜 **Scrollbar customization**
* 🖱️ **Cursor customization**
* 🎛️ **Ready-made theme switcher**: accessible, phone-friendly, with no UI kit dependency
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

<br>

## Quick Setup

### 1. Add the module

```typescript
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@venix-sistemas/jade'],
})
```

No configuration is needed: every module except Vuetify is on by default with built-in values. Later, set only what you want to change under `venixJade` — for example, your own brand theme as the one new visitors start on:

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

`<JadeThemeSwitcher>` is an auto-imported dropdown with a **Mode** section (Automatic, Dark, Light) and a **Theme** section (Automatic, Venix and Neutral), with the [seasonal themes](#seasonal-themes) and the [accessibility themes](#accessibility-themes) each on a screen of its own, followed, below a divider, by the themes your project adds itself. It has no dependency on Vuetify or any other UI kit:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="./docs/images/readme/switcher-light.png">
    <img src="./docs/images/readme/switcher-dark.png" alt="JadeThemeSwitcher open next to the page: the theme lab's pencil and the settings gear, then the Mode, Theme (each name in its color, with the seasonal dates) and Custom theme sections" width="800">
  </picture>
</p>

```vue
<template>
  <JadeThemeSwitcher label="Website color" />
</template>
```

That's it: visitors can now pick a theme and a mode, and turn the custom scrollbar, cursor and font off. See [Theme switcher](#theme-switcher) for its props, settings and styling, or [`useJade()`](#usevenixtheme) to build your own controls.

<br>

## Names and compatibility

Everything Jade puts on a page is under its own `jade` name, so it doesn't collide with other packages: Vuetify0 owns `data-theme`, Tailwind 4 uses `--color-*`, and a `dark` class means something else to UnoCSS and Tailwind. The names up to 1.5 **still work**: they are written and registered next to the new ones while `legacyNames` is on (the default), and they are removed in 2.0.0.

| Up to 1.5 | Now |
| --- | --- |
| `venixTheme` (config key) | `venixJade` |
| `<html data-theme="natal">` | `<html data-jade-theme="natal">` |
| the class `natal` on `<html>` | `jade-theme-natal` |
| `--color-primary`, `--color-background`… | `--jade-primary`, `--jade-background`… |
| `--cursor-pointer`… | `--jade-cursor-pointer`… |
| `--font-family-base`, `--font-size-base` | `--jade-font-family`, `--jade-font-size` |
| `data-venix-scrollbar`, `-cursor`, `-font`, `-scroll` | `data-jade-scrollbar`, `-cursor`, `-font`, `-scroll` |
| `/fonts/…`, `/images/ui/cursor/…` | `/_jade/fonts/…`, `/_jade/images/ui/cursor/…` |
| `useVenixTheme()`, `useVenixIcon()` | `useJade()`, `useJadeIcon()` |
| `<VenixThemeSwitcher>`, `<VenixIcon>` | `<JadeThemeSwitcher>`, `<JadeIcon>` |
| `venixUnoPreset()` | `jadeUnoPreset()` |

**On a new project, turn the old ones off:**

```ts
venixJade: {
  legacyNames: false,
}
```

The cookies (`venix-theme-preference`, `venix-theme-mode`…) and the consent key keep their names, so no visitor loses a saved theme. `venixUnoPreset` is a separate import, available until 2.0 whatever the option says.

> [!NOTE]
> With `legacyNames` on, the old variables are aliases of the new ones (`--color-primary: var(--jade-primary)`): override the `--jade-*` name and both change. CSS of yours that *sets* an old name no longer reaches the module.

<br>

## Modules

Jade is a set of independent modules, each configured under its own key in `venixJade`. Every key accepts `false` (disable), `true` (enable with defaults) or an object (enable and customize):

| Module                      | Key           | Default | What it does                                                          |
| --------------------------- | ------------- | ------- | --------------------------------------------------------------------- |
| [Colors](#colors)           | `color`       | `true`  | Color themes (built-in, seasonal, custom) in light and dark mode, saved per user, as CSS variables and a UnoCSS preset |
| [Typography](#typography)   | `typography`  | `true`  | Base font family, font size and `@font-face` rules                    |
| [Scrollbar](#scrollbar)     | `scrollbar`   | `true`  | A custom scrollbar that follows the active theme                      |
| [Cursor](#cursor)           | `cursor`      | `true`  | Custom cursor images                                                  |
| [Translation](#translation) | `translation` | `true`  | Detects the user's locale and translates theme names and your own strings |
| [Icons](#icons)             | `icon`        | `true`  | `<JadeIcon>`: emoji, Iconify (bundled offline) or inline SVG through one component |
| [Vuetify](#vuetify)         | `vuetify`     | `false` | Registers the color themes with Vuetify and keeps it in sync          |
| [Vuetify0](#vuetify0)       | `vuetify0`    | `false` | Paints Vuetify0 with the theme and keeps its theme state in step |
| [Experimental](#built-in-themes-and-experimental) | `experimental` | `false` | Experimental features to try on a project: today, the semantic color tokens on your own themes too, and on Vuetify |
| [Old names](#names-and-compatibility) | `legacyNames` | `true` | Also writes the names used up to 1.5; turn it off on a new project |

<br>

## Colors

<p align="center">
  <img alt="venixJade: color" src="https://img.shields.io/badge/venixJade-color-00A86B?style=for-the-badge">
  <img alt="default: on" src="https://img.shields.io/badge/default-on-2EA44F?style=for-the-badge">
  <img alt="third-party: none" src="https://img.shields.io/badge/third--party-none-6E7781?style=for-the-badge">
</p>

Every theme has a light and a dark palette, exposed as CSS variables (`--jade-primary`, `--jade-background2`…):

<p align="center">
  <img src="./docs/images/readme/palettes.png" alt="Color palettes: Venix dark and light, Halloween dark, Christmas light" width="800">
</p>

| Option           | Type                        | Default  | Description                                                   |
| ---------------- | --------------------------- | -------- | ------------------------------------------------------------- |
| `apply`          | `boolean`                   | `true`   | Apply the resolved theme to `<html>` (`data-jade-theme` and class) |
| `defaultColor`   | `string`                    | `'dark'` | Initial choice with no saved preference: a theme (mode follows the OS), a variant id like `'dark'` (that theme in that mode) or `'system'`. A value that matches no available theme warns at build time and falls back to `'system'` |
| `themes`         | `object`                    | `{}`     | Override or add themes — see [Themes](#themes)                |
| `iconFormat`     | `'emote' \| 'css' \| 'svg'` | `'svg'`  | Preferred theme icon variant — see [Theme icons](#theme-icons) |
| `requireConsent` | `boolean`                   | `true`   | Only save the chosen theme after cookie consent — see [Saving preferences](#saving-preferences-cookie-consent) |
| `seasonal`       | `boolean`                   | `true`   | Seasonal themes — `false` removes them entirely, see [Seasonal themes](#seasonal-themes) |
| `accessibility`  | `boolean`                   | `true`   | Accessibility themes — `false` removes them entirely, see [Accessibility themes](#accessibility-themes) |
| `allowVenixOverride` | `boolean`               | `false`  | Override the colors of the Venix brand theme without the build warning — see [Themes](#themes) |
| `contrast`       | `'AA' \| 'AAA' \| false`    | `'AA'`   | Experimental. Contrast the [semantic tokens](#semantic-tokens-experimental) aim for, and what the build warns about; `false` skips the warning |
| `highContrast`   | `boolean`                   | `false`  | Experimental. Also write the AAA token values (text 7:1) inside `@media (prefers-contrast: more)`, so visitors who ask their system for more contrast get them with no setting on the site — see [Contrast](#semantic-tokens-experimental) |
| `themeColorMeta` | `boolean \| string`      | `false`  | Keep `<meta name="theme-color">` in step with the theme, so the browser bar on phones and installed apps follows it: `true` uses the variant's `background`, a color name (`'primary'`, `'background2'`…) uses that one. Written before the first paint and updated on each switch; remove a `theme-color` of your own, or there will be two |
| `lab`            | `boolean`                | `false`  | Experimental. A pencil in the switcher, where the visitor changes the style and colors of the theme — see [Theme lab](#theme-lab-experimental) |

### Themes

Each theme has a `light` and a `dark` variant, plus a name (`translations`) and an `icon` shared by both. The module ships with **Venix** (`venix`), **Neutral** (`neutral`: black, white and grays, with color only on the error, warning, success and info roles) and the [seasonal themes](#seasonal-themes), all in both modes. To start new visitors on Neutral, set `color.defaultColor: 'neutral'`. `color.themes` extends that set:

- An **existing** name overrides only the properties you set; the rest of the theme (the other variant, other colors, translations, icon) stays as shipped. Venix's colors are the exception: they're the Venix Sistemas brand, so overriding them warns at build time unless `allowVenixOverride` is `true`. Add your own theme instead.
- A **new** name adds a theme that works like a built-in one: its own CSS variables, an entry in `useJade().themes` (so it appears in `<JadeThemeSwitcher>`), and UnoCSS/Vuetify support when enabled. A theme with only one variant uses it in both modes.

```typescript
color: {
  themes: {
    // Overrides only the name of a built-in seasonal theme
    natal: {
      translations: { 'en-US': 'Holidays', 'pt-BR': 'Festas' },
    },

    // Adds a project-specific theme
    summerSale: {
      translations: { 'en-US': 'Summer sale', 'pt-BR': 'Liquidação de verão' },
      icon: '🏖️',
      light: { primary: '#FF8A00', background: '#FFF8EE' },
      dark: { primary: '#FFB04C', background: '#1A1206' },
    },
  },
}
```

Available colors: `primary`, `secondary`, `accent`, `error`, `info`, `success`, `warning`, `background`, `background2`, `background3`. Each becomes a `--jade-<name>` CSS variable, plus `--jade-inverse` (white on dark variants, black on light ones). For colors that meet WCAG contrast by construction, the built-in themes also ship [semantic tokens](#semantic-tokens-experimental) (experimental), and your own themes can opt in.

Each variant is applied as `<html data-jade-theme="<id>">`, and the id is also its Vuetify theme name. It defaults to `<theme>-<mode>` (`summerSale-light`); set `id` on a variant to choose it. The built-in themes keep the ids they had before light/dark became separate: `dark` and `light` for Venix, `carnaval`, `natal` and `halloween` for the dark seasonal variants (their light ones are `carnaval-light` and so on). Easter and Valentine's Day, added later, use the default ids (`pascoa-light`, `namorados-dark`…).

### Seasonal themes

Built in: 🎭 Carnival, 🐰 Easter, 💘 Valentine's Day, 🎃 Halloween and 🎄 Christmas, each in light and dark. While the theme is `'system'` (Automatic) and today is inside a seasonal theme's `dateRange`, it replaces the base theme, in the variant matching the mode. Seasonal themes can also be picked directly, any day.

Add your own with `seasonal: true` and a `dateRange`. The range is inclusive and wraps across the new year when `end` comes before `start`. Each bound is a fixed `MM-DD` date or, for movable holidays, a number of days relative to Easter Sunday (`easter`, `easter-47`, `easter+1`):

```typescript
color: {
  themes: {
    blackFriday: {
      seasonal: true,
      dateRange: { start: '11-24', end: '11-30' },
      dark: { primary: '#FFD400', background: '#000000' },
      light: { primary: '#111111', background: '#FFF8D6' },
    },
    corpusChristi: {
      seasonal: true,
      dateRange: { start: 'easter+60', end: 'easter+60' }, // a single day, every year
      light: { primary: '#B8860B', background: '#FFFBEF' },
      dark: { primary: '#F2C94C', background: '#17130A' },
    },
  },
}
```

A seasonal theme with a single variant only takes over automatically when the mode matches it.

To turn seasonal themes off, set `color.seasonal: false`. All of them, built-in and custom, are removed: they get no CSS, aren't listed in pickers and never take over by date. "Automatic" then always means the base theme, so it's left out of the theme list too.

The built-in Carnival theme uses `easter-65` to `easter-46`: 20 days, from the pre-Carnival weeks up to Ash Wednesday. Easter uses `easter-7` to `easter+1`: from Palm Sunday to Easter Monday. Valentine's Day (`namorados`) uses `02-07` to `02-14`, and `06-01` to `06-12`, the date in Brazil, for who sees the site in Brazilian Portuguese (see [dates by language](#dates-by-language)). When two seasons overlap, the shorter one wins, so it takes over from Carnival for its week.

<a id="dates-by-language"></a>**Dates by language.** A holiday that isn't on the same day everywhere can set `localeDateRanges`, next to `dateRange`: the keys are locales (`'pt-BR'`) or languages (`'pt'`), and `dateRange` serves everyone else. The language is the one the site is shown in (`translation.locale`, the language cookie, the URL prefix or the browser, as for the theme names), so it also follows [`locale.set()`](#usejade):

```ts
namorados: {
  dateRange: { start: '02-07', end: '02-14' },
  localeDateRanges: {
    'pt-BR': { start: '06-01', end: '06-12' },
    'es-CO': { start: '09-12', end: '09-19' },
  },
}
```

Only languages the theme names are translated to are told apart: any other is shown as the closest one, or the default. Setting just `dateRange` on a built-in theme replaces its dates in every language.

### Accessibility themes

Built in, each in light and dark, listed in the switcher under **Accessibility themes**:

| Theme            | Name            | What changes |
| ---------------- | --------------- | ------------ |
| `highContrast`   | High contrast   | Pure black or white page, visible outlines, and tokens at WCAG AAA (text 7:1) whatever `color.contrast` says |
| `protanopia`     | Protanopia      | Status colors on the blue–yellow axis, set apart by lightness too |
| `deuteranopia`   | Deuteranopia    | The same idea, tuned for deuteranopia |
| `tritanopia`     | Tritanopia      | Status colors on the red–teal axis, set apart by lightness too |
| `achromatopsia`  | Achromatopsia   | No hue at all: the statuses differ by lightness only |
| `photophobia`    | Photophobia     | Low glare, for light sensitivity: a dimmed page instead of white, a warm dark one instead of black, muted colors |
| `dyslexia`       | Dyslexia        | A cream page (deep blue-gray in dark) without pure white or black. The typeface helps more than color: this theme doesn't change it |

- **Automatic high contrast.** A visitor who never picked a theme and whose system asks for more contrast (`prefers-contrast: more`) gets High contrast, from the first paint. It isn't saved as their choice: turn the system setting off and the default theme returns. Once they pick a theme, it stays.
- **A chosen theme stays.** Seasonal themes only replace the base theme while the theme is Automatic, so they never replace an accessibility theme someone picked.
- **Color is never enough.** Keep an icon or text next to every status (WCAG 1.4.1), above all for achromatopsia, where four lightness steps are all that is left. Only what uses the theme's variables follows these themes: colors written into your own CSS don't change. The palettes are checked with a color vision simulation, which doesn't replace testing with people.
- **The switcher** keeps its own neutral colors, and the custom font and cursor stay as the visitor set them, in the switcher's settings.

Add your own with `accessibility: true`; `contrast: 'AAA'` places its tokens at 7:1, and `prefersContrast: true` makes it the automatic one (the first theme marked wins, so set `highContrast: { prefersContrast: false }` to replace it). `color.accessibility: false` removes all of them.

### Semantic tokens (experimental)

> **Experimental.** Additive, and the names or steps may still change before it's declared stable. Everything above (`--jade-primary`, `--jade-background2`…) keeps working exactly as before, next to the tokens: the built-in themes ship both, and your own themes opt in per theme (or all at once with [`experimental`](#built-in-themes-and-experimental)).

A theme with `tokens: true` (the built-in themes have it already) also gets **semantic tokens**: CSS variables named for where the color goes (`--jade-text-primary`, `--jade-fill-primary`, `--jade-bg-subtle`…), generated from the variant's `primary`, `secondary` and `background`. Each token points at a step of a 12-step scale whose pairs are placed so they meet WCAG 2.1 contrast, so you don't have to guess which shade is readable on which background.

```typescript
color: {
  themes: {
    brand: {
      tokens: true,
      translations: { 'en-US': 'Brand', 'pt-BR': 'Marca' },
      light: { primary: '#FF0000', secondary: '#FF8800', background: '#FAFAFA' },
      dark: { primary: '#FF6B6B', secondary: '#FFB96A', background: '#0C0C0C' },
    },
  },
  contrast: 'AA', // 'AA' | 'AAA' | false
}
```

```css
.card {
  background: var(--jade-bg-subtle);
  color: var(--jade-text);
  border: 1px solid var(--jade-border);
}

.button {
  background: var(--jade-fill-primary);
  color: var(--jade-on-primary);
}

.button:hover {
  background: var(--jade-fill-primary-hover);
}
```

The old variables stay: a token theme still emits `--jade-primary` and `--jade-secondary` (the seeds), so CSS written for the original model works on it too. A token theme should set `background`; without one the tokens are built on `#FFFFFF` (light) or `#121212` (dark).

**Names.** `--jade-<property>[-<role>][-<variant>][-<state>]`: the property says what the color is for (`bg`, `text`, `fill`, `on`, `border`), the role is `primary`, `secondary`, `accent`, `error`, `info`, `success` or `warning`, the variant is `subtle`, `muted`, `strong` or `focus`, and the state is `hover` or `active`. None of them repeats a name from the original model, so both live side by side.

Neutral tokens, built from the theme's `background` (`--jade-bg` *is* the background, exactly). On a dark variant they lean very slightly toward the hue of `primary` by default, so the surfaces feel of one piece with the theme (a light variant is [bold](#surfaces) by default, with the stronger tint described below). A `background` that already has a color of its own (a peach `#FFF8F0`, say) is not pulled toward `primary`: its own hue is kept, and the surfaces and borders get more of it the farther they sit from the page, the way a hand-made palette does, so a card doesn't look grayer than the page behind it. A gray `background` (`#FAFAFA`, `#0C0C0C`) works as described above. Set `neutralTint: false` next to `tokens: true` for plain grays instead (contrast is the same either way):

| Token | Use |
| ----- | --- |
| `bg` | Page |
| `bg-subtle` | Card, sidebar, striped row |
| `bg-muted` | Neutral component at rest: chip, quiet button, disabled field |
| `bg-hover` / `bg-active` | Neutral item under the pointer / pressed or selected |
| `border` | Divider, decorative outline |
| `border-strong` | Outline that identifies a control, like a form field (3:1) |
| `border-focus` | Keyboard focus ring (3:1) |
| `text` | Main text |
| `text-muted` | Helper text, dates, captions |
| `text-disabled` | Disabled controls (WCAG exempts them) |

**A colorful light theme.** `neutralTint: 'vivid'` keeps the page (`bg`) exactly as the `background` and gives every other neutral the hue of `primary` at a clearly visible strength: cards and panels (`bg-subtle`, `bg-muted`) come out tinted, borders colored and text a deep tone of the hue, so a white page full of cards reads as colorful instead of white on white. The contrast pairs and the steps are the same as the default; only the chroma changes. For a stronger card, lift it to a later step: `tokens: { 'bg-subtle': 'neutral-4' }` (muted text is placed to reach the level over it). Combine it with the role tokens (`bg-success`, `bg-warning`, `fill-primary`…) for status cards and headers in their own colors.

```ts
color: {
  themes: {
    meu: {
      tokens: { 'bg-subtle': 'neutral-4' },
      neutralTint: 'vivid',
      light: { primary: '#0B7A24', background: '#FFFFFF' },
      dark: { primary: '#4CAF50', background: '#121212' },
    },
  },
}
```

<a id="surfaces"></a>**Surfaces: how much of the page is the brand's.** `surfaces` is a preference with three levels: `'soft'` (the subtle tint), `'vivid'` (the colorful neutrals above, same as `neutralTint: 'vivid'`) and `'bold'`, for a client who wants the brand color on a big part of the page (a side menu, a header, some cards) instead of white or black everywhere. `'soft'` and `'vivid'` win over `neutralTint`; `'bold'` takes the page's neutrals from a `neutralTint` that is set, and uses the vivid ones otherwise, so `surfaces: 'bold'` with `neutralTint: false` is brand panels on a gray page.

**The default depends on the mode:** a light variant is `'bold'`, a dark one is not (it keeps the subtle tint). Set it on the theme for both variants, or inside `light`/`dark` for one of them, which wins. A light variant that sets `neutralTint` and no `surfaces` follows its `neutralTint` and is not bold.

`'bold'` is `'vivid'` for the page (unless `neutralTint` says otherwise) plus a **scope**. Inside an element with `data-jade-surface="bold"` the tokens are redefined on a deep tone of `primary`, so what you put in it adapts by itself:

```vue
<aside data-jade-surface="bold">
  <nav class="text-[var(--jade-text-muted)]">…</nav>
  <button class="bg-[var(--jade-fill-primary)] text-[var(--jade-on-primary)]">Open</button>
  <div class="bg-[var(--jade-bg-subtle)]">a nested panel, a shade deeper</div>
</aside>
```

- **The panel.** `bg` is the seed, moved only as far as needed so the text reaches the level over it with some room (white text 5.6:1 for AA, 8.75:1 for AAA): `#2D900C` becomes `#2B7617`. A light seed (a yellow) keeps its color and gets black text instead. The element is painted too (`background-color`, `color`, `color-scheme`), so the attribute alone gives a colored panel.
- **Inside it.** `bg-subtle` … `bg-active` go *away* from the text (darker under white), so contrast only grows with them; `text-muted` is the lightest tone that still reaches the level; `border-strong` keeps 3:1. `fill-primary` flips: a white button on the green panel, with the panel color as `on-primary`. The other roles (`success`, `error`…) are generated against the panel, like any role is against the page, and the build checks every pair as it does for the page (a warning names `The bold surface tokens of …`).
- **Scrollbars.** With the custom scrollbar on, the ones inside a panel (and the panel's own) take its colors, through `--jade-scrollbar-thumb`, `-thumb-hover`, `-track` and `-border`, which you can set on the panel to change them. A literal color in `customScrollbar.colors` stays as it is everywhere.
- **You choose the coverage.** The module doesn't paint the page: put the attribute on the menu, the header or the cards that should carry the color, as much of the page as the design asks.
- **Both modes.** Each light and dark variant gets its own scope, and with `color.highContrast` its AAA values too. A dark variant gets a deep panel with white text even when its seed is a light tone (a light green becomes a deep green), so the page stays dark and the brand shows in the panels, not as a neon block.
- **Vuetify.** Each bold variant also registers a `<variant>-bold` theme (`natal-light-bold`) with the panel as `background`/`surface` and the flipped `primary`, so `<v-navigation-drawer theme="natal-light-bold">` or `<v-card theme="natal-light-bold">` paint and read right with no extra CSS.

```ts
color: {
  themes: {
    marca: {
      tokens: true,
      light: { primary: '#2D900C', background: '#FFFFFF' }, // bold by default
      dark: { primary: '#4CAF50', background: '#0C1A0C', surfaces: 'bold' },
    },
  },
}
```

<a id="background-tone"></a>**Page background.** `backgroundTone` says what color the page is, without rewriting the theme's colors: `'theme'` (default) keeps the `background` it writes, `'neutral'` makes it a gray, and `'brand'` gives it a trace of `primary`, as a seasonal theme's page has. Only the page changes: cards and other surfaces still come from the theme's own `background` (and `neutralTint`), `background2` and `background3` stay, and the lightness is the same, so texts and outlines keep their contrast. Set it on the theme or inside `light`/`dark`; the theme editor offers it too.

```ts
color: {
  themes: {
    venix: { dark: { backgroundTone: 'brand' } }, // the gray page of Venix, with a touch of its red (its cards are red already)
  },
}
```

<a id="side-menu"></a>**Side menu.** Put `data-jade-surface="menu"` on a side menu and the tokens inside it are redefined so it stands apart from the page. `menu` chooses how much brand color it takes: `'plain'`, none (black on a dark theme, white on a light one, in grays; only when you ask for it); `'faint'`, the page's own tone with a trace of `primary`, barely set apart (on a `background` with a color of its own, as a seasonal theme's, the menu takes that hue and only its selected item the primary's); `'soft'`, a light tone of `primary`; or `'bold'`, the same panel as the bold scope, also on a theme that isn't bold. Left out, it is `'bold'` on a bold variant, `'faint'` on a dark one and `'soft'` on a light one. In every one of them the text reads at the `color.contrast` level. Like `surfaces`, set it on the theme or inside `light`/`dark`.

```vue
<aside data-jade-surface="menu">
  <a class="hover:bg-[var(--jade-bg-hover)]">Home</a>
</aside>
```

<a id="borders"></a>**Quiet outlines.** On a dark theme, a line much lighter than the card it surrounds can read as a neon glow. `borders: 'soft'` brings the outlines of cards, panels and menus next to the color of the card: `--jade-border` and `--jade-border-<role>`, also inside a bold scope. The outlines of form fields (`border-strong`) and the focus ring keep their contrast. Like `surfaces`, set it on the theme or inside `light`/`dark`; `'default'` is the standard line.

```ts
color: {
  themes: {
    marca: {
      tokens: true,
      light: { primary: '#2D900C', background: '#FFFFFF' },
      dark: { primary: '#4CAF50', background: '#0C1A0C', borders: 'soft' },
    },
  },
}
```

Tokens for each role (`primary`, `secondary`, `accent`, `error`, `info`, `success`, `warning`), shown for `primary`:

| Token | Use |
| ----- | --- |
| `fill-primary` | Main button, strong badge, toggle on. It is the seed, exactly |
| `fill-primary-hover` | The same under the pointer |
| `on-primary` | Text and icons on `fill-primary`: white or black, whichever contrasts more |
| `bg-primary` / `bg-primary-hover` / `bg-primary-active` | Soft tinted background: selected item, highlight box, soft badge |
| `text-primary` | Link, colored text on neutral backgrounds and on `bg-primary` |
| `text-primary-strong` | Colored text on `bg-primary-hover` and `bg-primary-active` |
| `border-primary` | Decorative outline of something on `bg-primary` |
| `border-primary-strong` | Outline that must be seen (3:1) |

**Status colors and `accent`.** They are roles like the others: `fill-error`, `on-error`, `bg-warning`, `text-success`, `border-info-strong`, `fill-accent`… (the UnoCSS classes are `jade-fill-error`, `jade-text-warning`…). `warning` shows why the tokens exist: a yellow seed stays vivid as `fill-warning` with black `on-warning`, while `text-warning` comes out a dark amber that is readable on the page.

<img src="./docs/images/readme/tokens.png" alt="The warning tokens of Venix, dark and light: the yellow fill and the dark amber text" width="800">

Set the seeds in the variant, or leave them out and they are derived from `primary`:

```ts
color: {
  themes: {
    brand: {
      light: { primary: '#0B6E8A', error: '#C62828', warning: '#F9A825', background: '#F4FAFC' },
      dark: { primary: '#4FC3D9', background: '#08141A' }, // the rest is derived
    },
  },
}
```

**The scale.** Each seed becomes 12 steps defined by their contrast ratio against the background, not by fixed lightness, so the same ratios work in light and dark mode: 1–2 area backgrounds, 3–5 component backgrounds (rest, hover, pressed), 6–8 borders, 9–10 solid fill (the seed and its hover), 11–12 text. The hover moves away from the text on it: lighter when `on-*` is black, darker when it's white, so the text never loses contrast. A seed that sits close to the background (orange on white) gets its steps squeezed to fit under it.

**Stronger or weaker surfaces.** `tokens` can also be an object that re-points individual tokens at another step (1–12) of the generated scales, instead of a fixed color. The reference is `neutral-<n>` or `<role>-<n>`, and the steps mean the same in light and dark, so one entry covers both modes and still follows the seeds. Handy when a surface reads too faint or too heavy for a theme:

```ts
color: {
  themes: {
    brand: {
      tokens: { 'bg-subtle': 'neutral-3', 'border-strong': 'neutral-10' }, // cards a step above the default
      light: { primary: '#0B6E8A', background: '#F4FAFC' },
      dark: { primary: '#4FC3D9', background: '#08141A' },
    },
  },
}
```

The overridden tokens go through the same contrast check, and moving a surface moves what sits on it: `bg-subtle` at `neutral-3` warns that `border-strong` falls to 2.85:1 on it until that one moves too. `text-muted` is the exception: it is placed over the surfaces you moved (`bg-muted` at `neutral-4`), so it keeps its contrast and stays weaker than `text` without an override. Any token can be overridden except `on-<role>`, which is white or black. A token, step or role that doesn't exist is ignored, with a `[jade]` warning. A hex color isn't accepted: it would be the same in both modes.

**Contrast.** `color.contrast` sets the target: `'AA'` (default: text 4.5:1, outlines 3:1) or `'AAA'` (text 7:1). At build time each token variant is checked for these pairs, and one `[jade]` warning per variant lists every pair that falls short, with its ratio:

- `text` on `bg`, `bg-subtle`, `bg-muted`, `bg-hover`, `bg-active`; `text-muted` on `bg`, `bg-subtle`, `bg-muted`
- `border-strong` and `border-focus` on `bg` and `bg-subtle`
- per role: `on-<role>` on `fill-<role>` and `fill-<role>-hover`; `text-<role>` on `bg`, `bg-subtle`, `bg-muted` and `bg-<role>`; `text-<role>-strong` on `bg-<role>-hover` and `bg-<role>-active`; `text` on `bg-<role>` and `bg-<role>-active`; `border-<role>-strong` on `bg`

A warning usually means the seed itself can't get there, not that the scale is wrong. The light Venix red (`#d80000`) reaches 5.36:1 with white text, so at `'AAA'` the light variant warns about `on-primary`; pick a darker seed or stay on `'AA'`. `false` skips the warning but still generates the tokens, as AA. With `'AA'`, `on-*` can never fail: the better of black and white always reaches at least 4.58:1.

**Where the tokens show up.**

- **CSS:** in the variant's `[data-jade-theme]` block, after the usual variables.
- **`useJade().tokens`:** `all` (every variant's tokens by `data-jade-theme` id), `current` (the applied theme's, `undefined` when it has none) and `cssVar('text-primary')` → `'var(--jade-text-primary)'`. See [`useJade()`](#usevenixtheme).
- **UnoCSS:** one class per token, with the `jade-` prefix: `jade-bg-subtle`, `jade-text-muted`, `jade-fill-primary`. See [UnoCSS preset](#unocss-preset).
- **Vuetify:** `surface`, `on-surface` and `on-background` (the text on the colors goes to every theme, with or without tokens). See [Vuetify](#vuetify).
- **Not in `<JadeThemeSwitcher>`:** it never takes theme colors, with or without tokens (see [Theme switcher](#theme-switcher)).

**High contrast.** `color.highContrast: true` (experimental, off by default) also writes the AAA version of every token that changes, per variant, inside `@media (prefers-contrast: more)`: visitors who ask their system for more contrast get text at 7:1 with no setting on the site. With the built-in themes it adds about 7 kB of CSS (before compression) and under a second to the build. Seeds don't change (`fill-*` stays the exact seed), and a pair that can't reach 7:1 with black or white (`on-*` on a mid-tone seed) keeps the best the scale can do, with no build warning. The CSS variables follow the preference; `useJade().tokens` keeps reporting the regular values. There is nothing to add when `color.contrast` is already `'AAA'`.

The tokens are generated at build time with [Adobe Leonardo](https://github.com/adobe/leonardo); the client only receives the resulting hex values, and the engine reaches the browser only with the [theme lab](#theme-lab-experimental), loaded on demand. The roles are `primary`, `secondary`, `accent` and the status colors `error`, `info`, `success` and `warning`: each gets the tokens below from the seed of the same name. A theme that sets only `primary` gets the rest derived from it: `secondary` is the primary's hue turned 30° and `accent` the opposite hue, calmer, both at the primary's lightness; `error`, `info`, `success` and `warning` use the usual red, blue, green and amber, deeper on a light page and lighter on a dark one. A seed the theme sets always wins over the derived one, and a gray `primary` (no hue to turn) derives only the status colors. Without a `primary` nothing is derived.

#### Built-in themes and `experimental`

Venix, Neutral, the seasonal themes and the accessibility themes ship with `tokens: true`, **next to** the old model: `--jade-primary`, `--jade-background2`… keep the values they had (the light Venix red is the one change: `#d80000`, so the text on it is white). Their light variants (the accessibility themes aside) are bold, as any light variant is by default: the page keeps its `background`, cards, borders and text take the hue of the theme's `primary`, and elements with `data-jade-surface="bold"` are painted in it. The dark Venix has vivid neutrals (`neutralTint: 'vivid'`): cards, borders and text take its red over the gray page; the dark seasonal themes keep the hue of their own `background`. Set `surfaces: 'soft'` on a theme to give its light variant the subtle tint too, or `surfaces: 'bold'` to make the dark one bold. Neutral keeps plain grays in both modes (`neutralTint: false`), with a `'soft'` side menu. The accessibility themes have no bold areas, which would blur the difference between their status colors.

Two things are left as they were for projects that already exist:

- **Vuetify's surfaces.** The tokens of the built-in themes don't feed Vuetify's `surface` and `on-surface` in 1.x. The text on the colors is another matter: every theme gives Vuetify a legible `on-*` for each of them.
- **The build's contrast check.** It skips the built-in themes: at `'AAA'` some of their seeds can't reach 7:1, and that isn't yours to fix.

Your own themes opt in per theme with `tokens`. To get the tokens on all of them at once, turn on the `experimental` option. It's **off by default**:

```typescript
venixJade: {
  experimental: true, // or { enabled: true }
}
```

Every theme that doesn't set `tokens` itself then gets them, built from its own `primary`, `secondary` and `background`, so `jade-bg-subtle`, `var(--jade-text-primary)` and `useJade().tokens` work on whichever theme is applied. A theme with `tokens: false` stays out, and one with its own `tokens` keeps them as written. The contrast check covers them, and asking for the tokens everywhere includes Vuetify's colors (see [Vuetify](#vuetify)), the built-in themes' too.

It is a build-time choice, equivalent to writing `tokens: true` on every theme: there is no switch for the visitor. Both models live side by side until 2.0.0, when the old `--jade-*` variables and `background2`/`3` go and the tokens become the only model.

### Theme transition

Every theme switch — manual, through the switcher, or an automatic system/seasonal change — cross-fades using the browser's native [View Transitions API](https://developer.mozilla.org/en-US/docs/Web/API/View_Transitions_API), with no setup. Browsers without support switch instantly, and the animation is skipped for users with `prefers-reduced-motion: reduce`.

### Flat format (deprecated)

Before themes had two variants, each one was a single flat set of colors with a `dark` flag (`summerSale: { dark: false, primary: '#FF8A00' }`), and built-in themes were overridden by variant name (`dark: { primary: '#FF6B6B' }`). Both still work: a flat theme becomes a theme with only that variant (same `data-jade-theme` id as before), and an override by variant name lands on that variant. Each one logs a `[jade]` warning at build time pointing at the new format; the flat format will be removed in 2.0.

<br>

## Typography

<p align="center">
  <img alt="venixJade: typography" src="https://img.shields.io/badge/venixJade-typography-00A86B?style=for-the-badge">
  <img alt="default: on" src="https://img.shields.io/badge/default-on-2EA44F?style=for-the-badge">
  <a href="https://fonts.google.com/specimen/Iceberg"><img alt="font: Iceberg" src="https://img.shields.io/badge/font-Iceberg-1F6FEB?style=for-the-badge"></a>
</p>

Sets the base font for the whole app: `--jade-font-family` and `--jade-font-size` on `:root`, plus an `@font-face` rule for each custom font.

<p align="center">
  <img src="./docs/images/readme/typography.png" alt="The Iceberg font at several sizes" width="800">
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

Visitors can turn the custom fonts off in the [switcher's settings](#theme-switcher), or you can with `font.set(false)`: the module sets `data-jade-font="off"` on `<html>`, and those three variables keep only the `defaultFonts` (or become unset without them, so your `var(--jade-font-family, …)` fallback applies).

<br>

## Scrollbar

<p align="center">
  <img alt="venixJade: scrollbar" src="https://img.shields.io/badge/venixJade-scrollbar-00A86B?style=for-the-badge">
  <img alt="default: on" src="https://img.shields.io/badge/default-on-2EA44F?style=for-the-badge">
  <img alt="third-party: OverlayScrollbars (optional)" src="https://img.shields.io/badge/third--party-OverlayScrollbars_(optional)-6E7781?style=for-the-badge">
</p>

A custom scrollbar whose colors follow the active theme. The values below are the defaults:

<p align="center">
  <img src="./docs/images/readme/scrollbar.png" alt="Vertical and horizontal scrollbars in the theme colors" width="800">
</p>

```typescript
venixJade: {
  scrollbar: {
    // Draws the scrollbars with OverlayScrollbars, so the custom cursor shows over them (see below)
    overlay: false,
    width: 'auto', // 10px for the overlay scrollbar
    borderRadius: '8px',
    borderWidth: '3px', // native scrollbar only
    // A theme color name (follows the active theme) or any CSS color; `border` is native only
    colors: { thumb: 'primary', thumbHover: 'secondary', track: 'background2', border: 'background3' },
  },
}
```

The scrollbars are the browser's own, styled with CSS. The CSS-styled scrollbar uses `::-webkit-scrollbar` in Chromium-based browsers and Safari, and `scrollbar-color` in Firefox, which only takes the colors (no border, radius or hover color). Chromium-based browsers (Chrome, Edge, Brave, Opera) draw a scrollbar styled this way as part of the page, so the [custom cursor](#cursor) shows over it too, the pointer over the thumb.

Visitors can turn it off in the [switcher's settings](#theme-switcher), or you can with `scrollbar.set(false)` from `useJade()`: the module then sets `data-jade-scrollbar="off"` on `<html>` and the browser's own scrollbar comes back.

### Overlay scrollbar (optional)

Firefox draws its scrollbar outside the page, and so does every browser for an unstyled one: those ignore the CSS `cursor`, so hovering them shows the system cursor even with the [custom cursor](#cursor) on. With `overlay: true` the scrollbars are drawn by [OverlayScrollbars](https://github.com/KingSora/OverlayScrollbars) instead, as page elements, which the custom cursor applies to (the pointer, since they can be dragged and clicked). It's off by default while it gets tried out in more sites and on phones.

OverlayScrollbars doesn't come with the module (it's an optional peer dependency): add it to your project, then turn the option on. With the option on and the package missing, the build warns and keeps the CSS-styled scrollbar.

```bash
pnpm add overlayscrollbars
```

```typescript
venixJade: {
  scrollbar: { overlay: true },
}
```

It covers:

- the page itself (`window.scrollTo` and the like keep working);
- Vuetify's scroll containers: navigation drawers, scrollable dialogs, `v-select` menus and tables, including the page and containers behind an open dialog staying locked;
- any element of yours that scrolls, marked with `data-jade-scroll`:

```html
<div data-jade-scroll style="height: 300px; overflow: auto">…</div>
```

Everything else keeps the browser's scrollbar, styled with CSS. Scrolling itself stays the browser's own, so smooth scrolling (`scroll-behavior: smooth`, `scrollTo({ behavior: 'smooth' })`), GSAP's ScrollTrigger, ScrollToPlugin and ScrollSmoother, and Lenis keep working. With `overlay: false` OverlayScrollbars isn't added to the bundle at all.

<br>

## Cursor

<p align="center">
  <img alt="venixJade: cursor" src="https://img.shields.io/badge/venixJade-cursor-00A86B?style=for-the-badge">
  <img alt="default: on" src="https://img.shields.io/badge/default-on-2EA44F?style=for-the-badge">
  <img alt="third-party: none" src="https://img.shields.io/badge/third--party-none-6E7781?style=for-the-badge">
</p>

Replaces the default, pointer and text cursors, and the open and closed hands for dragging (`grab` and `grabbing`). On by default; set `cursor: false` to keep the system's cursors. Visitors can also turn it off for themselves in the [switcher's settings](#theme-switcher) (or you with `cursor.set(false)`), which sets `data-jade-cursor="off"` on `<html>`:

<p align="center">
  <img src="./docs/images/readme/cursor.png" alt="The default, pointer and text cursors, and the open hand for dragging" width="800">
</p>

- **`defaultCursors`**: the default cursors, the module's fire images unless you set your own. They show with `themed: false`, in browsers that can't load the drawn cursors and for themes without a `primary`.
- **`themed`** (on by default): draws each cursor as an SVG in the active color theme's `primary`, so it changes along with the theme. Custom themes get one too, with nothing to draw. The fill is a very light tint of that color, close to the system's white arrow, so the cursor is easy to find in both modes; the black outline keeps it visible on a light page.
- **The hands** show over elements marked `draggable="true"` (closed while held), Vuetify's draggable components and the `cursor-grab`/`cursor-grabbing` classes. The module's fire images have no hands, so on a theme set to `'base'` (Venix) they are drawn in its color, unless you add `grab` and `grabbing` images to `defaultCursors` (or set `themed: false`, for the system's). During a native drag and drop the browser picks the cursor.
- **`themeCursors`**: the cursor of a single color theme, by theme name (both modes) or variant id (just that one, which wins over the theme name). It is merged with the module's own entry, `venix: 'base'`, which keeps the Venix theme on the default cursors.

<p align="center">
  <img src="./docs/images/readme/cursor-themes.png" alt="The cursors of each built-in theme, dark and light: Venix on the fire images ('base'), Carnival, Easter, Christmas and Halloween drawn in their own color ('themed')" width="800">
</p>

| `themeCursors` value | Cursor shown |
| --- | --- |
| `'base'` | the `defaultCursors` (the module's fire cursors, unless you set your own); a hand without an image is drawn |
| `'themed'` | drawn in a light tint of the theme's `primary` |
| `'none'` | no custom cursor: the operating system's own |
| `{ pointer: { path, hotspot } }` | its own images; the cursors left out show as if the theme had no entry |

```typescript
venixJade: {
  cursor: {
    // `false` shows the default cursors in every theme without an entry in `themeCursors`
    themed: true,
    // Images served from `public/`; `hotspot` is the click point ("x y")
    defaultCursors: {
      default: { path: '/cursors/default.png', hotspot: '0 0' },
      pointer: { path: '/cursors/pointer.png', hotspot: '0 0' },
      text: { path: '/cursors/text.png', hotspot: '0 0' },
    },
    themeCursors: {
      // Its own pointer; default and text are still drawn in its color
      'halloween': { pointer: { path: '/cursors/pumpkin.png', hotspot: '8 0' } },
      'natal': 'none',
      // Drawn in its color, instead of the default cursors
      'venix': 'themed',
      // Only the light variant of Carnival
      'carnaval-light': 'base',
    },
  },
}
```

### Cursors in your own CSS

The custom cursor is set on `<html>` and reaches the rest of the page by inheritance. Any element with a `cursor` of its own shows that one instead, so a fixed `cursor: pointer` in your CSS shows the **system's** hand. Use the module's variables:

```css
.my-clickable { cursor: var(--jade-cursor-pointer); }
.my-readonly  { cursor: var(--jade-cursor-default); }
.my-editor    { cursor: var(--jade-cursor-text); }
.my-card      { cursor: var(--jade-cursor-grab); }
.my-card:active { cursor: var(--jade-cursor-grabbing); }
```

They follow the color theme and switch to the system's cursors when the visitor turns the custom cursor off. The utility classes `cursor-default`, `cursor-pointer`, `cursor-text`, `cursor-grab` and `cursor-grabbing` (Vuetify's, and UnoCSS's with the [UnoCSS preset](#unocss-preset)) use them too.

The module already gives the variables to what browsers and Vuetify 4 style with a fixed cursor: links, buttons, form fields, and Vuetify's clickable components (table rows with `@click:row`, sortable headers, `v-card` with `hover`, chip close buttons, `v-select`, switches, sliders, menu activators and so on). Its CSS is outside any `@layer`, so it wins over Vuetify's, which is layered, without `!important`. Your own rules (outside a layer, too) still win over it when they are more specific. For a table with `@click:row` where only some rows do something:

```css
.orders .v-data-table__tr--clickable.no-action { cursor: var(--jade-cursor-default); }
```

Or the class `cursor-default` on those rows (`:row-props="row => ({ class: row.item.locked && 'cursor-default' })"`). Links, buttons, `[role="button"]`, text fields and disabled elements keep `!important`, so the pointer shows over everything inside a link or button and the arrow over a disabled one; for these, change the cursor with `!important` too (`!cursor-default` in UnoCSS).

> [!NOTE]
> `defaultCursors` was called `cursors` up to 1.2. The old name still works, with a warning, until 2.0.

> [!NOTE]
> Keep cursor images at **32×32 pixels or smaller**. Browsers accept larger cursors (Chromium up to 128×128), but Chromium falls back to the system cursor whenever a cursor larger than 32×32 would overlap the browser UI, so it flickers near the edges of the window.
>
> Browser-drawn UI ignores the CSS `cursor` property and always shows the system cursor. That includes native scrollbars, `<select>` dropdowns, date and color pickers, and the `<textarea>` resize handle.

<br>

## Theme switcher

<p align="center">
  <img alt="component: &lt;JadeThemeSwitcher&gt;" src="https://img.shields.io/badge/component-%3CJadeThemeSwitcher%3E-00A86B?style=for-the-badge">
  <img alt="UI kit: none needed" src="https://img.shields.io/badge/UI_kit-none_needed-2EA44F?style=for-the-badge">
</p>

`<JadeThemeSwitcher>` (see [Quick Setup](#2-add-the-theme-switcher)) takes these props:

| Prop        | Type      | Default                 | Description                                         |
| ----------- | --------- | ----------------------- | --------------------------------------------------- |
| `label`     | `string`  | translated, per locale  | Accessible label for the button and the menu        |
| `showLabel` | `boolean` | `false`                 | Show the theme and mode names next to the icon      |
| `hideConsent` | `boolean` | `false`               | Leave "Save changes" and the save reminder out, when your own cookie banner already asks |
| `buttonColors` | `{ light?, dark? }` | black, white and grays | Colors of the button that opens the menu — see [Button colors](#button-colors) |
| `exportConfig` | `boolean` | `false` | With [`color.lab`](#theme-lab-experimental): the editor also offers "Copy configuration" |

<a id="button-colors"></a>**Button colors.** By default the button is white with a dark icon in light mode, and the other way around in dark mode. `buttonColors` changes it, per mode; each takes `background`, `icon` (the icon and the label), `border` and `hover` (the fill under the pointer or keyboard focus, `background` when left out), as any CSS color:

```vue
<JadeThemeSwitcher
  :button-colors="{
    light: { background: '#0B6E8A', icon: '#FFFFFF', border: '#0B6E8A', hover: '#095A71' },
    dark: { background: '#0E1E26', icon: '#4FC3D9', border: '#2A4A57' },
  }"
/>
```

Only the button changes: the menu stays neutral. A mode or a color you leave out keeps the standard one. The contrast of the colors you pick is yours to check (3:1 or more between the icon and the background, 4.5:1 with `showLabel`). Colored icons, such as emoji, keep their own colors.

And emits one event:

| Event            | When                                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------ |
| `consent-needed` | The visitor's first change on this visit that won't be remembered (no consent yet, with `color.requireConsent`) |

With your own cookie banner, use it to bring the banner up at the moment it matters:

```vue
<JadeThemeSwitcher hide-consent @consent-needed="openCookieBanner()" />
```

The gear next to the title opens the **settings**, a few switches for the visitor:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="./docs/images/readme/switcher-settings-light.png">
    <img src="./docs/images/readme/switcher-settings-dark.png" alt="JadeThemeSwitcher settings: Save changes, Custom scrollbar, Custom cursor and Custom font switches" width="800">
  </picture>
</p>

- **Save changes** — whether their choices are remembered on the next visit: it grants or revokes [cookie consent](#saving-preferences-cookie-consent) (`persistence.grant()`/`revoke()`). Shown only while `color.requireConsent` is on, and not with `hideConsent`.
- **Custom scrollbar**, **Custom cursor** and **Custom font** — turn the module's [scrollbar](#scrollbar), [cursor](#cursor) or [custom fonts](#typography) off and back on (`scrollbar.set()`/`cursor.set()`/`font.set()`). Each shown only when the project has it on (for the font: `typography` with at least one `customFonts` entry).

Without any of them, the gear isn't shown. At the bottom, in small faint print, the settings credit the module with a link to its repository.

Since "Save changes" is easy to miss, a change that won't be remembered (a theme, a mode or one of the switches, without consent yet) opens a small reminder at the bottom of the menu: **Remember your choices? · Uses cookies**, with **Save** and **×** (not now). **Save** grants consent right there (`persistence.grant()`) and briefly confirms; **×** hides the reminder for the rest of the visit. Nothing is stored for "not now" (that would itself need consent), so it can come back on the next visit after another change. It never shows with `hideConsent`, once consent is recorded, or after the visitor revoked it on this visit.

- **Accessible:** arrow keys, Home/End and Esc navigate the menu, focus returns to the button on close, and each change is announced to screen readers.
- **Always legible:** the button and the menu are black, white and grays, never the theme's colors, so a visitor can always get out of a theme that is hard to read. The only thing they follow is the light or dark mode, and their text reaches WCAG AA (4.5:1) in both. The button's colors can be changed on purpose, with [`buttonColors`](#button-colors).
- **A preview of each theme:** each theme's name and icon are in its `primary`, in the mode in effect, toned when needed to stay at AA on the menu. Everything else stays neutral.
- **Seasons at a glance:** the seasonal themes have a screen of their own, opened from the bottom of the menu. During a season, the way to it already names that theme, in its color, with its dates below; outside one, it names only the seasonal theme in use, if any, without dates. On the screen, each theme shows its dates in small faint print beside its name (e.g. `01/10 a 31/10` in Portuguese, `10/01 – 10/31` in English) — the running occurrence, or the next one once this year's is over, so themes relative to Easter show the right year's dates.
- **Lively:** animated icons (e.g. `line-md`) replay on every switch, and the button fades in on mount. The button shows the mode's icon on the base theme, and the theme's own icon when a seasonal or other theme is in effect.
- **Quick:** picking a mode or a theme keeps the menu open, so both can be set in one go; it closes on the button, a click or tap outside, or Esc.
- **Fits on phones:** the menu always stays on screen: it opens upward when there's more room above the button, shifts sideways near an edge, and scrolls inside itself when it's taller than the space left (refitted when the screen rotates). On touch screens its targets are bigger, hover highlights are off, and the custom cursor's switch is hidden, since there's no cursor to show.

It ships with minimal CSS of its own. To restyle it, target `.venix-theme-switcher`, `.venix-theme-switcher__trigger`, `.venix-theme-switcher__menu`, `.venix-theme-switcher__subheading`, `.venix-theme-switcher__item` (`--mode` for the mode buttons, `--toggle` for the settings), `.venix-theme-switcher__icon-button` (the gear and back buttons), `.venix-theme-switcher__prompt` (the save reminder) and `.venix-theme-switcher__switch` (see [`VenixThemeSwitcher.vue`](./src/runtime/components/VenixThemeSwitcher.vue)).

<br>

## Theme lab (experimental)

With `color.lab: true`, [`<JadeThemeSwitcher>`](#theme-switcher) gets a pencil next to its title. It opens a drawer on the right side of the screen (on a phone, leaving a strip of the page in sight) where the visitor changes the theme in effect, per mode. It stays open while they look around the page, until closed (× or Esc):

```ts
venixJade: { color: { lab: true } }
```

```vue
<JadeThemeSwitcher />
<!-- For who builds the site: also "Copy configuration" -->
<JadeThemeSwitcher export-config />
```

- **Light and dark:** each is edited on its own; picking one in the panel switches the site to it.
- **What changes:** brand areas on or off (`surfaces: 'bold'`), gray, soft or vivid neutrals, standard or soft card outlines, the [page background](#background-tone), a neutral, faint, discreet or strong [side menu](#side-menu) (the [semantic tokens](#semantic-tokens-experimental), turned on for a customized variant), and every color of the theme: brand, status and backgrounds. The drawer also switches the theme.
- **Legible by construction:** the backgrounds stay light on a light variant and dark on a dark one. A color that would make some text or outline fall below `color.contrast`, or leave a brand or status color under 3:1 on the background, is swapped for the closest tone of the same hue that doesn't, and the panel says which; a style choice that would do it is refused. The switcher and the panel keep their neutral grays, so there is always a way back (**Reset**).
- **Saved like the theme:** in the `jade-theme-custom` cookie, under the same consent rule (`color.requireConsent`); without consent the choices last for the visit. The CSS is also kept in `localStorage`, and an inline script puts it back before the page is painted.
- **Weight:** the color engine (about 42 kB gzipped) goes to the browser only when it is needed: on a change, or to rebuild the CSS after a new deploy.
- **Vuetify and Vuetify0:** their components follow the choices, through their CSS variables. What is read in JavaScript (Vuetify's `useTheme().current`) keeps the project's colors.
- **Not covered yet:** the drawn cursors, `theme-color` and `useJade().tokens` keep the project's colors.

<br>

## Checking colors

Themes, modes and the visitor's choices change the colors at runtime, so a color picked by eye can be unreadable on another theme. `venix-jade` checks for that:

```bash
# The code: .vue, .css, .scss and .less files of the project
npx venix-jade audit

# Also the screen: every theme variant, in a real browser (the dev server running)
npx venix-jade audit --url http://localhost:3000 --url http://localhost:3000/settings
```

| Code finding | What it catches |
| --- | --- |
| `brand-text` | A theme color as it is (`--jade-primary`, `--jade-fill-*`) used as text, also through your own variables |
| `on-mismatch` | Text over a fill that isn't its `--jade-on-*`, or an `on-*` color off its fill |
| `fixed-color` | A literal color in text or backgrounds (a warning on outlines) |
| `unknown-var` | A `--jade-*` variable that doesn't exist, with the closest one |
| `faded`, `mixed-color` | Warnings: text faded with `opacity`, colors mixed with `color-mix()` |

The screen check measures the contrast of each visible text against WCAG AA (4.5:1, 3:1 for large text), so it catches mistakes however they are written; it needs Playwright (`npm install -D playwright`) and uses the installed Chrome or Edge when there is no browser of its own. It sees what the page shows when it loads: menus and tabs that are closed aren't measured, and neither is text over an image or a gradient. Neither check judges taste, like an area that barely stands out from the page.

It exits with `1` on an error, so it can run in CI. A comment with `jade-audit-ignore` on a line, or the line above, silences the code check there; `--json` prints the findings as data.

### For AI assistants

The package ships [`AI.md`](./AI.md), a short guide with the color rules, ready combinations and the order to run the audit. For Claude, this adds it to your project's `CLAUDE.md`:

```bash
npx venix-jade claude
```

<br>

## `useJade()`

<p align="center">
  <img alt="composable: useJade()" src="https://img.shields.io/badge/composable-useJade()-00A86B?style=for-the-badge">
  <img alt="auto-imported: yes" src="https://img.shields.io/badge/auto--imported-yes-2EA44F?style=for-the-badge">
</p>

The auto-imported `useJade()` composable gives access to the theme. It isn't called `useTheme` to avoid colliding with UI libraries (like Vuetify) that auto-import a composable with that name.

The **theme** (Venix, Carnival, Christmas…) and the **mode** (light or dark) are chosen independently; the applied colors are the theme's variant for that mode. Either can be `'system'`: an automatic theme follows the calendar ([seasonal themes](#seasonal-themes)), an automatic mode follows the OS.

```vue
<template>
  <button @click="mode.set('dark')">Dark</button>
  <button @click="mode.set('light')">Light</button>
  <button @click="theme.set('natal')">Christmas</button>
</template>

<script setup lang="ts">
const { theme, mode } = useJade()
</script>
```

It returns:

- `theme` — the theme choice:
  - `preference`: the chosen theme (`'system'`, `'venix'`, `'carnaval'`…)
  - `value`: the variant actually applied, as in `data-jade-theme` (e.g. `'natal-light'`, or `'dark'` for Venix in dark mode)
  - `data`: the chosen theme's `{ value, name, icon }`
  - `set(name)`: picks a theme, keeping the mode
  - `toggle(name?)`: kept for compatibility — without a name switches the mode; `'dark'`/`'light'` select Venix in that mode; `'system'` makes both theme and mode automatic
  - `isSeasonalActive`, `activeSeasonalTheme`: whether a [seasonal theme](#seasonal-themes) is currently in effect, and which one
  - `shouldApplyColors`, `colors`: whether the module applies colors, and the resolved color config
- `themes` — every selectable theme as `{ value, name, icon, custom }`, ready to render a picker (see [Theme icons](#theme-icons)); `custom` is `true` for themes your project added in `color.themes`.
- `mode` — the mode choice: `preference` (`'system'`, `'light'`, `'dark'`), `value` (the mode applied, `'light'` or `'dark'`), `data`, `set(mode)` and `toggle()`.
- `modes` — the three mode options with names and icons, ready to render.
- `tokens` — the [semantic tokens](#semantic-tokens-experimental) (experimental) of the themes with `tokens: true` (the built-in ones included): `all` (every variant's tokens by `data-jade-theme` id), `current` (a computed with the applied theme's tokens, `undefined` when it has none) and `cssVar('text-primary')`, which returns `'var(--jade-text-primary)'`.
- `scrollbar` / `cursor` / `font` — the visitor's switch for the custom [scrollbar](#scrollbar), [cursor](#cursor) and [font](#typography): `available` (the project has it on), `enabled` (a `Ref<boolean>`, `true` unless the visitor turned it off) and `set(enabled)`.
- `locale` — `current`, `set()` and `translate()` (see [Translation](#translation)).
- `persistence` — cookie consent controls (see [Saving preferences](#saving-preferences-cookie-consent)).

**Typed names.** The module writes your project's theme names and variant ids to `.nuxt/types/venix-theme.d.ts`, so `theme.set('')` and `theme.toggle('')` autocomplete the themes you really have (the built-in ones and your own), and `tokens.cssVar('')` the token names (`'fill-warning'`, `'text-error-strong'`…). The types stay open to any string, so a name built at runtime compiles; in development, `theme.set()` and `theme.toggle()` log a `[jade]` warning when a name matches no theme, instead of silently doing nothing. `ThemeName`, `ThemeOrVariantName` and `TokenName` are exported from `@venix-sistemas/jade` if you need the types.

The state is shared app-wide (via Nuxt's `useState`): every component calling `useJade()` reads and writes the same theme, so they never go out of sync.

<br>

## Saving preferences (cookie consent)

<p align="center">
  <img alt="venixJade: color.requireConsent" src="https://img.shields.io/badge/venixJade-color.requireConsent-00A86B?style=for-the-badge">
  <img alt="default: waits for consent" src="https://img.shields.io/badge/default-waits_for_consent-2EA44F?style=for-the-badge">
</p>

These cookies remember the visitor's choices between visits, for a year:

| Cookie                   | Stores                                                                                                  |
| ------------------------ | ------------------------------------------------------------------------------------------------------- |
| `venix-theme-preference` | The theme the visitor picked (`'system'`, `'venix'`, a custom theme…); not written until they pick one |
| `venix-theme-mode`       | The chosen mode (`'system'`, `'light'`, `'dark'`)                                                        |
| `venix-theme-resolved`   | The variant last applied (e.g. `'natal-light'`) — lets SSR guess light or dark when the mode is `'system'` |
| `venix-scrollbar`, `venix-cursor`, `venix-font` | `'off'` when the visitor turned the custom scrollbar, cursor or font off, `'on'` otherwise |

The theme itself is always recomputed from the first two (with `'system'`, by today's date and the OS color scheme), so a saved seasonal theme never outlives its season.

Open pages follow these cookies live: a choice saved in another tab, or by another site on the same host using this module (cookies are shared by host, not by port — e.g. two apps on `localhost`, or subdomains sharing a cookie domain), is applied without a reload. Browsers with the [Cookie Store API](https://developer.mozilla.org/docs/Web/API/Cookie_Store_API) apply it right away; the others when the page is focused again. A page only follows them while it can save its own choices (see consent below).

Choices saved before theme and mode were separate (e.g. a theme cookie of `'dark'`) are read as the equivalent theme and mode, so users keep their theme.

By default, none of them is written without consent. Switching themes always works; without consent it just isn't remembered on the next visit. In development, the first unsaved theme change logs a `[jade]` warning in the console, so a missing consent setup doesn't go unnoticed.

Consent is read from `localStorage['venix-cookie-consent']`, a JSON object with a `functionality: boolean` field — the "functional cookies" category most consent banners already use. The module never writes this key by itself. For a minimal banner, use the built-in helpers:

```vue
<script setup lang="ts">
const { persistence } = useJade()
</script>

<template>
  <p>Cookies: {{ persistence.hasConsent.value ? 'allowed' : 'not allowed' }}</p>
  <button @click="persistence.grant()">Allow cookies</button>
  <button @click="persistence.revoke()">Revoke cookies</button>
</template>
```

- `persistence.required` — `color.requireConsent`: whether anything waits for consent at all.
- `persistence.hasConsent` — reactive `Ref<boolean>`, shared app-wide.
- `persistence.grant()` — records consent and saves the current theme to the cookies right away.
- `persistence.revoke()` — records the refusal and deletes the theme cookies right away.
- `persistence.enable()` / `persistence.disable()` — lower-level: write or delete the cookies directly (`enable()` still does nothing without consent).

If you already have a consent banner or CMP, have it write the same key and then dispatch `venix-cookie-preferences-updated` on `window`, so the module re-syncs immediately:

```ts
localStorage.setItem('venix-cookie-consent', JSON.stringify({ functionality: true }))
window.dispatchEvent(new Event('venix-cookie-preferences-updated'))
```

For apps without a consent banner — e.g. an internal tool — turn the requirement off, and the theme is always saved:

```typescript
venixJade: {
  color: {
    requireConsent: false,
  },
}
```

Consent is then ignored for the theme cookies and for the locale cookie written by `locale.set()` (see [Translation](#translation)): `persistence.revoke()` no longer deletes them. Whether that's acceptable is a decision for each app.

<br>

## Translation

<p align="center">
  <img alt="venixJade: translation" src="https://img.shields.io/badge/venixJade-translation-00A86B?style=for-the-badge">
  <img alt="default: on" src="https://img.shields.io/badge/default-on-2EA44F?style=for-the-badge">
  <a href="https://i18n.nuxtjs.org"><img alt="works with: @nuxtjs/i18n" src="https://img.shields.io/badge/works_with-%40nuxtjs%2Fi18n-1F6FEB?style=for-the-badge"></a>
</p>

Detects the user's locale to translate the theme names (each theme's `translations`), `<JadeThemeSwitcher>`'s own strings and, optionally, your own strings.

| Option           | Type      | Default             | Description                                              |
| ---------------- | --------- | ------------------- | -------------------------------------------------------- |
| `locale`         | `string`  | —                   | Force a locale, skipping detection                       |
| `defaultLocale`  | `string`  | `'en-US'`           | Fallback when no locale can be detected                  |
| `cookieSync`     | `string`  | `'i18n_redirected'` | Cookie the locale is read from (and written by `locale.set()`) |
| `manageHtmlLang` | `boolean` | `false`             | Keep `<html lang>` in sync — see [below](#integrating-with-a-routing-based-i18n-module-eg-nuxtjsi18n) |

The locale is detected in this order:

1. `translation.locale`, if set (skips every other step)
2. The locale cookie (`translation.cookieSync`)
3. The URL's locale prefix (e.g. `/en/...`), if a theme has a translation for it
4. The `Accept-Language` header (SSR) or `navigator.language` (client)
5. `translation.defaultLocale`

With `translation: false`, detection is off: theme names and the switcher's strings always use `defaultLocale`, and `locale.set()` never writes the cookie. When it's on, `locale.set()` only writes the cookie after [cookie consent](#saving-preferences-cookie-consent), unless `color.requireConsent` is `false`.

### Using your own translations

`locale.translate()` applies the same matching and fallbacks to your own strings:

```ts
const { locale } = useJade()

locale.translate({ 'en-US': 'Hello', 'pt-BR': 'Olá' }, 'Hello') // second argument: fallback
```

### Integrating with a routing-based i18n module (e.g. `@nuxtjs/i18n`)

`translation.cookieSync` defaults to `'i18n_redirected'`, the same cookie `@nuxtjs/i18n` uses, so theme names follow your app's locale with no extra setup. If you renamed the cookie on either side, point `cookieSync` at the same name.

`<html lang>` isn't touched by default. If your app has **no** routing i18n module, turn on `manageHtmlLang` so `lang` reflects the resolved locale (WCAG 3.1.1 — screen readers pronounce the theme names correctly):

```ts
venixJade: {
  translation: {
    manageHtmlLang: true,
  },
}
```

Keep it off with `@nuxtjs/i18n` or similar: that module follows the current route and should own `lang`, while this module's detection can briefly disagree with it (e.g. right after navigating to a localized route) and the two would fight over the attribute.

<br>

## Icons

<p align="center">
  <img alt="venixJade: icon" src="https://img.shields.io/badge/venixJade-icon-00A86B?style=for-the-badge">
  <img alt="default: on" src="https://img.shields.io/badge/default-on-2EA44F?style=for-the-badge">
  <a href="https://github.com/nuxt/icon"><img alt="uses: @nuxt/icon" src="https://img.shields.io/badge/uses-%40nuxt%2Ficon-1F6FEB?style=for-the-badge"></a>
  <a href="https://icon-sets.iconify.design/"><img alt="icons: Iconify" src="https://img.shields.io/badge/icons-Iconify-1F6FEB?style=for-the-badge"></a>
</p>

<p align="center">
  <img src="./docs/images/readme/icons.png" alt="JadeIcon rendering an animated Iconify icon, an emoji, inline SVG and aliases" width="528">
</p>

Installs and configures [`@nuxt/icon`](https://github.com/nuxt/icon), so every [Iconify](https://icon-sets.iconify.design/) icon is available in your app.

**For regular icons, use `@nuxt/icon`'s own `<Icon>`** — Jade doesn't replace it, and the Iconify aliases from `icon.aliases` work there too:

```vue
<template>
  <Icon name="mdi:home" />
  <Icon name="line-md:home" mode="svg" /> <!-- `mode="svg"` is needed for line-md's animations -->
</template>
```

**For special cases, use `<JadeIcon>`** (or the matching `useJadeIcon()` composable): when the same value may be an Iconify name, an emoji or an inline SVG — for example an icon that comes from configuration or data, like the [theme icons](#theme-icons):

```vue
<template>
  <JadeIcon icon="line-md:home" />
  <JadeIcon icon="<svg viewBox=&quot;0 0 24 24&quot;>...</svg>" />
  <JadeIcon icon="🎨" />
</template>
```

- **Iconify name** — `collection:name` (e.g. `line-md:home`, `mdi:home`), rendered with `<Icon>` in CSS mode by default (lighter, but never animated); pass `mode="svg"` for a real `<svg>`, needed for animations.
- **Inline SVG** — a string starting with `<svg`, rendered with `v-html`. It isn't sanitized, so only pass SVGs you control, never user input.
- **Emoji or text** — anything else.

| Option        | Type                     | Default       | Description                                        |
| ------------- | ------------------------ | ------------- | -------------------------------------------------- |
| `collections` | `string[]`               | `['line-md']` | Iconify collections bundled whole — see [below](#offline-icon-collections) |
| `aliases`     | `Record<string, string>` | `{}`          | Short names for any icon value — see [below](#aliases) |

Set `icon: false` to skip `@nuxt/icon` entirely, e.g. if your project already configures it. `<JadeIcon>` isn't registered then, and theme icons always use their emoji (`emote`), so `<JadeThemeSwitcher>` keeps working.

### Aliases

`icon.aliases` gives short names to any of the three formats:

```typescript
venixJade: {
  icon: {
    aliases: {
      home: 'line-md:home',
      favorite: 'line-md:heart-filled',
      brand: '🎨',
    },
  },
}
```

```vue
<JadeIcon icon="home" />
```

### Offline icon collections

Icons are bundled at build time, so they work offline instead of being fetched from the Iconify API:

- **`line-md`** is bundled whole by default.
- **Icons used in theme `icon`s or in `icon.aliases`** are detected automatically, and only those icons are bundled, not their whole collection. That's how the built-in themes' `mdi` icons are included. The collection is looked up in this module's dependencies first, then in your project's `node_modules`.
- **To use any icon of a collection anywhere in your app**, install its `@iconify-json/<collection>` package and list it in `icon.collections` to bundle it whole. The list replaces the default, so keep `line-md` in it if you still want it:

```typescript
venixJade: {
  icon: {
    collections: ['line-md', 'tabler'],
  },
}
```

If a referenced collection can't be found, `@nuxt/icon` fetches it from the Iconify API at runtime, which needs internet.

### Theme icons

A theme's `icon` (shown by pickers such as `<JadeThemeSwitcher>`) is either a plain emoji, like `"icon": "🌙"`, or an object with up to three variants:

```json
"natal": {
  "icon": {
    "emote": "🎄",
    "css": "mdi:pine-tree-variant",
    "svg": "line-md:star-filled"
  }
}
```

- `emote` — an emoji. Required, it's the fallback.
- `css` — an Iconify name rendered in CSS mode: lighter, but never animated.
- `svg` — an Iconify name rendered as a real `<svg>`, needed for animated icons like `line-md`'s.

`color.iconFormat` picks the variant for every theme (default `'svg'`, so the built-in `line-md` icons animate). When a theme doesn't define it, the other Iconify variant is tried before the emoji: `svg` → `css` → `emote` (or `css` → `svg` → `emote`). The mode options (Automatic, Light, Dark) use the same formats. `useJade().themes` and `.modes` already resolve it to `{ format, value }`, ready for `<JadeIcon>`:

```vue
<JadeIcon
  v-if="item.icon"
  :icon="item.icon.value"
  :mode="item.icon.format === 'emote' ? undefined : item.icon.format"
/>
```

<br>

## Integrations

### UnoCSS preset

<p align="center">
  <img alt="import: @venix-sistemas/jade/unocss" src="https://img.shields.io/badge/import-%40venix--sistemas%2Fjade%2Funocss-00A86B?style=for-the-badge">
  <a href="https://unocss.dev"><img alt="requires: UnoCSS" src="https://img.shields.io/badge/requires-UnoCSS-1F6FEB?style=for-the-badge"></a>
</p>

Add the preset to your `uno.config.ts` to use the theme colors as utilities (`text-primary`, `bg-background2`, `border-accent`, …):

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

It maps every [theme color](#themes), plus `inverse`, to its CSS variable (`primary: 'var(--jade-primary)'`, …), so utilities follow the active theme. Colors you define yourself in `uno.config.ts` take precedence.

The [semantic tokens](#semantic-tokens-experimental) (experimental) are classes named after their CSS variable, with the `jade-` prefix: `--jade-bg-subtle` → `jade-bg-subtle`, `jade-text-muted`, `jade-border-strong`, `jade-fill-primary`, `jade-on-primary`, `hover:jade-bg-hover`. Each sets the property the token is for (`bg-*` and `fill-*` the background, `text-*` and `on-*` the text color, `border-*` the border color). The prefix keeps them apart from other color systems' classes (Vuetify's `text-primary`, or the `text-muted` and `bg-muted` of Bootstrap and shadcn), and from the plain `bg-primary` / `text-primary` above. They are rules, not theme colors, so there is no `/50` opacity (it doesn't apply to a `var()` anyway) and no ring, divider or gradient version. They only have a value on themes with `tokens: true`. Pass `jadeUnoPreset({ tokens: false })` to leave them out.

It also makes `cursor-default`, `cursor-pointer` and `cursor-text` use the [custom cursor](#cursors-in-your-own-css) (`cursor: var(--jade-cursor-pointer, pointer)`, the system's when the module's cursor is off), with variants and `!` included (`hover:cursor-pointer`, `!cursor-default`). These replace `presetWind`'s rules of the same name wherever the preset sits in `presets`.

The preset has to be added by hand: `@unocss/nuxt` re-reads `uno.config.ts` from disk and discards a `theme` injected by other modules whenever your file declares its own `theme` key. As a preset in your own file, the colors survive that.

### Vuetify

<p align="center">
  <img alt="venixJade: vuetify" src="https://img.shields.io/badge/venixJade-vuetify-00A86B?style=for-the-badge">
  <img alt="default: off" src="https://img.shields.io/badge/default-off-6E7781?style=for-the-badge">
  <a href="https://nuxt.vuetifyjs.com"><img alt="requires: vuetify-nuxt-module" src="https://img.shields.io/badge/requires-vuetify--nuxt--module-1F6FEB?style=for-the-badge"></a>
</p>

With [`vuetify-nuxt-module`](https://nuxt.vuetifyjs.com) installed, `vuetify: true` registers every color theme with Vuetify and keeps its active theme in sync — no hand-written `theme.themes` mapping:

```typescript
export default defineNuxtConfig({
  modules: [
    '@venix-sistemas/jade', // must come before the Vuetify module
    'vuetify-nuxt-module',
  ],
  venixJade: {
    vuetify: true,
  },
})
```

- **Order matters:** the themes are registered through Vuetify's [`vuetify:registerModule`](https://nuxt.vuetifyjs.com/guide/advanced/layers-and-hooks.html) hook, which only sees modules listed before Vuetify.
- **Real colors:** Vuetify computes contrast and `on-*` colors in JavaScript, so it receives the actual hex values, not `var(...)`. `background2` also fills Vuetify's `surface` slot (cards, toolbars, …).
- **Text on colors:** every theme gives Vuetify an `on-*` for each brand and status color it sets (`on-primary`, `on-success`, `on-warning`…): black or white, whichever reads better, so a filled `v-btn`, `v-chip` or `v-alert` is legible. Left to itself, Vuetify puts white on a bright orange (2.4:1).
- **Semantic tokens** (experimental): a theme you set `tokens: true` on (or every theme, with `experimental`) also gives Vuetify `surface` from `bg-subtle` (unless the theme sets `background2`), and `on-surface` and `on-background` from `text`. The built-in themes carry tokens of their own, but in 1.x their surfaces stay out of Vuetify. See [Semantic tokens](#semantic-tokens-experimental).
- **Your values win:** anything you set in `vuetify.vuetifyOptions.theme.themes` is merged per color on top of the generated themes.
- **Always in sync:** a small runtime plugin starts Vuetify on the same theme the page gets (so the first paint is right, with or without SSR) and applies every later switch with `theme.change()`, inside the same View Transition as the rest of the page.
- **No flash in SPA mode** (`ssr: false`): Vuetify's theme stylesheet only reaches the DOM after the first render there, so the plugin writes a temporary copy into `<head>` before mount and removes it once Vuetify's own arrives.

**Known limit.** With SSR, the server doesn't know the visitor's system color scheme. When the theme is automatic (`defaultColor: 'system'`, or a theme name, whose mode follows the system) and the visitor has no saved cookie (always the case before consent, with `requireConsent` on), the server renders Vuetify with the dark theme. The page's own colors are corrected before the first paint, but Vuetify's components keep the dark colors until the page hydrates, so a visitor with a light system can see a short flash. With the default `defaultColor: 'dark'`, or once a visitor has saved a choice, the server already has the right theme and there is nothing to see.

It's opt-in because it adds a runtime plugin, and it does nothing if `vuetify-nuxt-module` isn't installed. Tested with Vuetify `^4.2.1` and `vuetify-nuxt-module@1.0.0-rc.6`; that module is still pre-1.0, so its hooks may change.

### Vuetify0

[Vuetify0](https://0.vuetifyjs.com) (`@vuetify/v0`) is headless: you style its components. Turn on the integration so it uses the active theme:

```bash
pnpm add @vuetify/v0
```

```ts
export default defineNuxtConfig({
  modules: ['@venix-sistemas/jade'],
  venixJade: {
    vuetify0: true,
    legacyNames: false, // Vuetify0 uses `data-theme`
  },
})
```

- **Colors:** `--v0-primary`, `--v0-on-primary`, the other roles, `--v0-background`, `--v0-surface`, `--v0-on-surface` and `--v0-divider` point at the theme, in the module's own CSS, so there is no flash before hydration. With [semantic tokens](#semantic-tokens-experimental) they come from the tokens (and change inside a [bold panel](#surfaces)); without, from the theme colors, with black or white for the `on-*`.
- **Theme state:** the color themes are registered in Vuetify0 with the same ids, and the two stay in step: `useJade()` and the switcher change Vuetify0, and `useTheme().select('natal-light')` changes Jade (theme and mode). Don't call `createThemePlugin()` yourself.
- **Cursor:** slider thumbs (`role="slider"`) show the [open and closed hands](#cursor).

The integration is independent of the [Vuetify](#vuetify) one.

### Content-Security-Policy

<p align="center">
  <a href="https://nuxt-security.vercel.app"><img alt="works with: nuxt-security" src="https://img.shields.io/badge/works_with-nuxt--security-1F6FEB?style=for-the-badge"></a>
</p>

To avoid a wrong-theme flash, a small inline script in `<head>` applies the theme before the page renders. Under a strict CSP that blocks inline scripts, it needs the request's nonce: with [`nuxt-security`](https://nuxt-security.vercel.app) and nonces enabled, the module adds it automatically (from `event.context.security.nonce`).

<br>

## Third-party packages

Colors, typography, scrollbar, cursor, translation and the switcher are Jade's own code, with no package behind them (the overlay scrollbar and the build-time color engine of the semantic tokens aside). These come from third parties:

| Package | Used for | How it's included | License |
| ------- | -------- | ----------------- | ------- |
| [`@adobe/leonardo-contrast-colors`](https://github.com/adobe/leonardo) | Generates the 12-step color scales behind the [semantic tokens](#semantic-tokens-experimental), at build time, and in the browser only with the [theme lab](#theme-lab-experimental) | Installed with Jade | Apache 2.0 |
| [`@nuxt/icon`](https://github.com/nuxt/icon) | Renders Iconify icons for `<Icon>` and `<JadeIcon>` ([Icons](#icons)) | Installed with Jade; skipped with `icon: false` | MIT |
| [`@iconify/utils`](https://github.com/iconify/iconify) | Picks the icons to bundle offline ([Offline icon collections](#offline-icon-collections)) | Installed with Jade | MIT |
| [`@iconify-json/line-md`](https://github.com/cyberalien/line-md) | Animated Material Line Icons, by Vjacheslav Trushkin | Installed with Jade, bundled by default | MIT |
| [`@iconify-json/mdi`](https://github.com/Templarian/MaterialDesign) | Material Design Icons, by Pictogrammers, used by the built-in themes | Installed with Jade, only the icons used are bundled | Apache 2.0 |
| [Iceberg](https://fonts.google.com/specimen/Iceberg) | The module's default custom font ([Typography](#typography)) | Shipped in the package | SIL OFL 1.1 |
| [OverlayScrollbars](https://github.com/KingSora/OverlayScrollbars) | Scrollbars the custom cursor shows over ([Overlay scrollbar](#overlay-scrollbar-optional)) | Optional, installed by you | MIT |
| [UnoCSS](https://unocss.dev) | Theme colors as utilities ([UnoCSS preset](#unocss-preset)) | Optional, installed by you | MIT |
| [Vuetify](https://vuetifyjs.com) + [`vuetify-nuxt-module`](https://nuxt.vuetifyjs.com) | Theme sync with Vuetify ([Vuetify](#vuetify)) | Optional, installed by you | MIT |
| [`nuxt-security`](https://nuxt-security.vercel.app) | Nonce for the theme script under a strict CSP ([Content-Security-Policy](#content-security-policy)) | Optional, installed by you | MIT |
| [`@nuxtjs/i18n`](https://i18n.nuxtjs.org) | Shares its locale cookie with [Translation](#translation) | Optional, installed by you | MIT |

<br>

## Development

| Command        | Description          |
| -------------- | -------------------- |
| `pnpm install` | Install dependencies |
| `pnpm dev`     | Start the [playground](./playground) |
| `pnpm test`    | Run the tests        |
| `pnpm lint`    | Run the linter       |
| `pnpm prepack` | Build the package    |

## Brand

The Jade logo, in the variants shipped with the repository (`docs/images`):

| Transparent | Dark background | Emblem |
| :---------: | :-------------: | :--------------: |
| <img src="./docs/images/jade-transparent.png" alt="Jade, transparent background" width="200"> | <img src="./docs/images/jade.png" alt="Jade, dark background" width="200"> | <img src="./docs/images/jade-emblem.png" alt="Jade emblem" width="200"> |

## License

[MIT](./LICENSE)
