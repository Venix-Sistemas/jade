[← Jade documentation](../../README.md#documentation)

# Colors

<p align="center">
  <img alt="venixJade: color" src="https://img.shields.io/badge/venixJade-color-00A86B?style=for-the-badge">
  <img alt="default: on" src="https://img.shields.io/badge/default-on-2EA44F?style=for-the-badge">
  <img alt="third-party: none" src="https://img.shields.io/badge/third--party-none-6E7781?style=for-the-badge">
</p>

Every theme has a light and a dark palette, exposed as CSS variables (`--jade-primary`, `--jade-background2`…):

<p align="center">
  <img src="../images/readme/palettes.png" alt="Color palettes: Venix dark and light, Halloween dark, Christmas light" width="800">
</p>

| Option           | Type                        | Default  | Description                                                   |
| ---------------- | --------------------------- | -------- | ------------------------------------------------------------- |
| `apply`          | `boolean`                   | `true`   | Apply the resolved theme to `<html>` (`data-jade-theme` and class) |
| `defaultColor`   | `string`                    | `'dark'` | Initial choice with no saved preference: a theme (mode follows the OS), a variant id like `'dark'` (that theme in that mode) or `'system'`. A value that matches no available theme warns at build time and falls back to `'system'` |
| `themes`         | `object`                    | `{}`     | Override or add themes — see [Themes](#themes)                |
| `iconFormat`     | `'emote' \| 'css' \| 'svg'` | `'svg'`  | Preferred theme icon variant — see [Theme icons](icons.md#theme-icons) |
| `requireConsent` | `boolean`                   | `true`   | Only save the chosen theme after cookie consent — see [Saving preferences](saving-preferences.md) |
| `seasonal`       | `boolean`                   | `true`   | Seasonal themes — `false` removes them entirely, see [Seasonal themes](seasonal-themes.md) |
| `accessibility`  | `boolean`                   | `true`   | Accessibility themes — `false` removes them entirely, see [Accessibility themes](accessibility-themes.md) |
| `allowVenixOverride` | `boolean`               | `false`  | Override the colors of the Venix brand theme without the build warning — see [Themes](#themes) |
| `contrast`       | `'AA' \| 'AAA' \| false`    | `'AA'`   | Experimental. Contrast the [semantic tokens](semantic-tokens.md) aim for, and what the build warns about; `false` skips the warning |
| `highContrast`   | `boolean`                   | `false`  | Experimental. Also write the AAA token values (text 7:1) inside `@media (prefers-contrast: more)`, so visitors who ask their system for more contrast get them with no setting on the site — see [Contrast](semantic-tokens.md) |
| `runtimeTokens`  | `boolean \| 'auto'`      | `'auto'` | Whether the values behind `useJade().tokens` go along in every page's HTML. `'auto'` sends them only when the app or one of its layers reads `tokens` — see [Semantic tokens](semantic-tokens.md) |
| `splitStyles`    | `boolean`                   | `true`   | In production, keep only the default theme's light and dark in the app's stylesheet; each other theme has a file of its own, loaded only for who is on it. `false` keeps a single stylesheet, for a tool or a test that sets `data-jade-theme` on its own |
| `themeColorMeta` | `boolean \| string`      | `false`  | Keep `<meta name="theme-color">` in step with the theme, so the browser bar on phones and installed apps follows it: `true` uses the variant's `background`, a color name (`'primary'`, `'background2'`…) uses that one. Written before the first paint and updated on each switch; remove a `theme-color` of your own, or there will be two |
| `transition`     | `boolean \| 'auto'`      | `'auto'` | Cross-fade on theme switches: `true` always, `false` never (and no transition CSS), `'auto'` only on light pages — see [Theme transition](#theme-transition) |
| `transitionMaxNodes` | `number`                | `1500`   | With `transition: 'auto'`, the most elements a page may have for the switch to animate |
| `lab`            | `boolean`                | `false`  | Experimental. A pencil in the switcher, where the visitor changes the style and colors of the theme — see [Theme lab](theme-lab.md) |
| `fixed`          | `object`                 | `{}`     | Experimental. Colors that mean something by themselves and stay the same on every theme (a rarity, an element), each with tokens for text, backgrounds and outlines — see [Fixed colors](#fixed-colors) |

A name in `venixJade`, `color` or a theme that doesn't exist, or a value it doesn't take, is ignored with a `[jade]` warning at build time, which names the closest one (`primry` → `primary`).

## Themes

Each theme has a `light` and a `dark` variant, plus a name (`translations`) and an `icon` shared by both. The module ships with **Venix** (`venix`), **Neutral** (`neutral`: black, white and grays, with color only on the error, warning, success and info roles), the [seasonal themes](seasonal-themes.md) and the [accessibility themes](accessibility-themes.md), all in both modes. To start new visitors on Neutral, set `color.defaultColor: 'neutral'`. `color.themes` extends that set:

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

Available colors: `primary`, `secondary`, `accent`, `error`, `info`, `success`, `warning`, `background`, `background2`, `background3`. Each becomes a `--jade-<name>` CSS variable, plus `--jade-inverse` (white on dark variants, black on light ones). For colors that meet WCAG contrast by construction, the built-in themes also ship [semantic tokens](semantic-tokens.md) (experimental), and your own themes can opt in.

Each variant is applied as `<html data-jade-theme="<id>">`, and the id is also its Vuetify theme name. It defaults to `<theme>-<mode>` (`summerSale-light`); set `id` on a variant to choose it. The built-in themes keep the ids they had before light/dark became separate: `dark` and `light` for Venix, `carnaval`, `natal` and `halloween` for the dark seasonal variants (their light ones are `carnaval-light` and so on). Easter and Valentine's Day, added later, use the default ids (`pascoa-light`, `namorados-dark`…).

## Fixed colors

> **Experimental**, like the [semantic tokens](semantic-tokens.md) it is built on.

Some colors are part of the art, not of the theme: the rarity of an item in a game (common white, uncommon green, rare blue…), the elements of a board, gold, silver and bronze. They must be the same on every theme, but a white "common" is invisible on a light page, and a dark blue on a dark one. `color.fixed` names them once, and Jade works out what goes with each color on every theme:

```typescript
venixJade: {
  color: {
    fixed: {
      rarity: {
        common: '#F6F8FF',
        uncommon: '#75FF9D',
        rare: '#60CDFF',
        epic: '#CA89FF',
        legendary: '#FFCE64',
        mythic: '#FF323C',
      },
      gold: '#D4AF37', // a color on its own, without a group
    },
  },
}
```

A group's colors are named `<group>-<name>` (`rarity-rare`); a color on its own keeps its name (`gold`). Names are lowercase letters, digits and hyphens; colors are `#RGB` or `#RRGGBB` (no transparency, since its contrast would depend on what is behind it). An entry that breaks these rules is left out with a `[jade]` warning. Each color gets five tokens:

| Token | Use | Value |
| ----- | --- | ----- |
| `--jade-fixed-<name>` | Fills, frames, badges, glows, the art itself | The color exactly as given, on every theme |
| `--jade-on-fixed-<name>` | Text and icons over `--jade-fixed-<name>` | White or black, whichever contrasts more |
| `--jade-text-fixed-<name>` | The color as text: an item's name, a label | The color as given wherever it already reaches the contrast level over the page, the cards (`bg-subtle`, `bg-muted`) and its own soft background; elsewhere, the nearest tone of the same color that does |
| `--jade-bg-fixed-<name>` | A soft background of the color, with text over it (a row, a chip, a recipe) | A light tone of the color on a light page, a deep one on a dark page; `--jade-text` and `--jade-text-fixed-<name>` reach the level on it |
| `--jade-border-fixed-<name>` | An outline that identifies the thing (3:1) | The color as given when it reaches 3:1 over the page and the cards, else the nearest tone that does |

```css
.item-name { color: var(--jade-text-fixed-rarity-legendary); }
.item-slot { border: 2px solid var(--jade-border-fixed-rarity-legendary); }
.recipe { background: var(--jade-bg-fixed-rarity-legendary); color: var(--jade-text); }
.badge { background: var(--jade-fixed-rarity-legendary); color: var(--jade-on-fixed-rarity-legendary); }
.glow { box-shadow: 0 0 12px var(--jade-fixed-rarity-legendary); }
```

The tokens are written for the page of every theme variant (with or without `tokens: true`; without, over the backgrounds the theme writes), and again inside its [bold panel](semantic-tokens.md#surfaces) and [side menu](semantic-tokens.md#side-menu), so a rarity name reads in a colored header too. On a dark theme where the colors already read, `text-fixed-*` and `border-fixed-*` are the colors as given: nothing about the art changes. With [`contrast: 'AAA'`](semantic-tokens.md) (or `highContrast`, for visitors who ask their system for more contrast) `text-fixed-*` reaches 7:1 like the other text tokens; `on-fixed-*` stays the better of black and white, which may fall short of 7:1 on a mid-tone color.

To keep a group in order (rarities by rank), keep the keys in that order: the CSS, the types and `useJade().fixed` follow it. What the color means (that epic is above rare) stays with your app.

**In JavaScript.** `useJade().fixed` has each color as given (`fixed['rarity-rare']` is `'#60CDFF'`), for what CSS can't paint, such as a canvas; the names are typed from your config. The tokens placed for the theme in effect are in `useJade().tokens.current` (`'text-fixed-rarity-rare'`…), on every variant, also one without `tokens: true`.

**With UnoCSS**, pass the same object to the preset (keep it in a file both configs import): `jadeUnoPreset({ fixed })` adds `jade-fixed-rarity-rare`, `jade-text-fixed-rarity-rare` and the other classes. See [UnoCSS preset](unocss.md).

**Color alone isn't enough.** Many colors of a group look alike to someone with color blindness, and the [accessibility themes](accessibility-themes.md) don't change fixed colors. Show the name or an icon of the rarity next to its color.

## Theme transition

Every theme switch — manual, through the switcher, or an automatic system/seasonal change — can cross-fade using the browser's native [View Transitions API](https://developer.mozilla.org/en-US/docs/Web/API/View_Transitions_API). Browsers without support switch instantly, and the animation is always skipped for users with `prefers-reduced-motion: reduce`.

To animate, the browser renders and captures the whole page before and after the switch. On a big page (a table of a few hundred rows, around 5,000 elements) that capture blocks for about a second, longer than the switch itself, and the animation drops frames. So `color.transition` decides when to animate:

| Value | The switch |
| ----- | ---------- |
| `'auto'` (default) | Animates while the page has at most `transitionMaxNodes` elements (`1500` by default). After a transition whose capture took more than 150 ms, the page stops animating until it is reloaded |
| `true` | Always animates (the behavior up to 1.8) |
| `false` | Never animates, and the `::view-transition-*` CSS is left out |

```typescript
venixJade: {
  color: {
    transition: 'auto',
    transitionMaxNodes: 3000, // a page that stays smooth with more elements
  },
}
```

With or without the animation, the switch is the same: `data-jade-theme` changes at once, integrations (such as [Vuetify](vuetify.md)) follow it in the same step, and the custom cursor is only pinned while an animation runs.

## Flat format (deprecated)

Before themes had two variants, each one was a single flat set of colors with a `dark` flag (`summerSale: { dark: false, primary: '#FF8A00' }`), and built-in themes were overridden by variant name (`dark: { primary: '#FF6B6B' }`). Both still work: a flat theme becomes a theme with only that variant (same `data-jade-theme` id as before), and an override by variant name lands on that variant. Each one logs a `[jade]` warning at build time pointing at the new format; the flat format will be removed in 2.0.

## Related

- [Seasonal themes](seasonal-themes.md): themes that take over by date.
- [Accessibility themes](accessibility-themes.md): high contrast, color blindness, photophobia and dyslexia.
- [Semantic tokens](semantic-tokens.md) (experimental): colors named for where they go, built for WCAG contrast.
- [Fixed colors](#fixed-colors) (experimental): colors of the art, the same on every theme.
- [Checking colors](color-audit.md): the `venix-jade audit` command.
- [Theme switcher](theme-switcher.md), [theme lab](theme-lab.md), [`useJade()`](use-jade.md) and [saving preferences](saving-preferences.md).
