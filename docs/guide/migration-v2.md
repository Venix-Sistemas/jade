[← Jade documentation](../../README.md#documentation)

# Migrating to 2.0

2.0 leaves one name and one color model for each thing. What 1.x warned about is gone, and so are the names up to 1.5.

Update from 1.9 and let the module find most of the work for you:

- **The build** names every option it no longer reads, and what to write instead (`[jade]` warnings in `nuxt dev` and `nuxt build`).
- **The [audit](color-audit.md)** (`npx venix-jade audit`, which also runs in the build) lists every old variable, component, function and class in your code, with the new name, under `old-name`.
- **The type check** (`nuxi typecheck`) catches the theme names in `theme.set('…')`.

Visitors lose nothing: the cookies and the consent key keep their names, and a saved theme (or colors of the [theme lab](theme-lab.md)) with an old name is read as the new one.

## Colors

The [semantic tokens](semantic-tokens.md) are the only color model, and every theme has them, yours too.

| 1.x | 2.0 | Same color? |
| --- | --- | --- |
| `--jade-primary`, `--jade-secondary`, `--jade-error`… | `--jade-fill-primary`, `--jade-fill-secondary`, `--jade-fill-error`… | Yes |
| the same, used as a text color | `--jade-text-primary`… | A legible shade of it |
| `--jade-background` | `--jade-bg` | Yes |
| `--jade-background2` | `--jade-bg-subtle` | Close: it now comes from `background` |
| `--jade-background3` | `--jade-bg-muted` (a surface), `--jade-border` (an outline) | Close |
| `--jade-inverse`, `--jade-scheme` | unchanged | Yes |

In the config:

| 1.x | 2.0 |
| --- | --- |
| `background2`, `background3` of a theme | Remove them. For a stronger card, `tokens: { 'bg-subtle': 'neutral-3' }` |
| `tokens: true` | Remove it |
| `tokens: false` | Remove it: there is no theme without tokens |
| `experimental` | Remove it |
| `surfaces: 'bold'`, `'soft'`, `'vivid'` | `brandAreas: true`, `neutralTint: true`, `neutralTint: 'vivid'` |
| `neutralBackgrounds: true` | `neutralTint: 'gray'` |
| `scrollbar.colors` with `'background2'`, `'background3'` | `'bg-subtle'`, `'bg-muted'` (any token name works) |
| `summerSale: { dark: false, primary: '#FF8A00' }` | `summerSale: { light: { primary: '#FF8A00' } }` |
| `themes: { dark: { primary } }`, a built-in theme by variant | `themes: { venix: { dark: { primary } } }` |

What to look at on the screen:

- **A light theme of yours without `tokens` changes the most.** It now has [brand areas](semantic-tokens.md#brand-areas) and more colorful cards by default. `neutralTint: false` with `brandAreas: false` keeps plain grays.
- **Vuetify's cards, menus and dialogs** take `surface` from `bg-subtle`. On the dark Venix they go from `#191919` to `#131313`, on the light one from `#F0F0F0` to `#FEF2F0`. Text on them comes from the `text` token.
- **The browser's focus ring** has 2px and the [theme's color](semantic-tokens.md#focus-ring), where you have no `outline` of your own.
- **Vuetify's `background2` and `background3`** colors are gone: use `color="surface"`.

With UnoCSS, `bg-primary`, `text-primary`, `bg-background` and `inverse` stay as they were. `bg-background2` and `bg-background3` are now `jade-bg-subtle` and `jade-bg-muted`.

## Theme names

The built-in themes have English names, and every dark variant ends in `-dark` (Venix keeps `light` and `dark`):

| Theme in 1.x | 2.0 | Variant ids in 1.x | 2.0 |
| --- | --- | --- | --- |
| `carnaval` | `carnival` | `carnaval-light`, `carnaval` | `carnival-light`, `carnival-dark` |
| `pascoa` | `easter` | `pascoa-light`, `pascoa-dark` | `easter-light`, `easter-dark` |
| `namorados` | `valentines` | `namorados-light`, `namorados-dark` | `valentines-light`, `valentines-dark` |
| `natal` | `christmas` | `natal-light`, `natal` | `christmas-light`, `christmas-dark` |
| `halloween` | `halloween` | `halloween-light`, `halloween` | `halloween-light`, `halloween-dark` |

They appear in `color.themes`, `color.defaultColor`, `cursor.themeCursors`, `theme.set()`, the attribute `data-jade-theme`, the class on `<html>` and Vuetify's `theme="…"`. The names visitors read don't change.

A theme of yours that happens to be called `natal` still works: give it `translations`, and the build stops asking whether you meant the built-in one.

## Names up to 1.5

`legacyNames` is gone, with every name it kept alive:

| Up to 1.5 | 2.0 |
| --- | --- |
| `venixTheme` (config key) | `venixJade` |
| `useVenixTheme()`, `useVenixIcon()` | `useJade()`, `useJadeIcon()` |
| `<VenixThemeSwitcher>`, `<VenixIcon>` | `<JadeThemeSwitcher>`, `<JadeIcon>` |
| `venixUnoPreset()` | `jadeUnoPreset()` |
| `<html data-theme="light">` | `<html data-jade-theme="light">` |
| the class `light` on `<html>` | `jade-theme-light` |
| `--color-primary`, `--color-background`… | as in [Colors](#colors): `--jade-fill-primary`, `--jade-bg`… |
| `--cursor-pointer`… | `--jade-cursor-pointer`… |
| `--font-family-base`, `--font-size-base` | `--jade-font-family`, `--jade-font-size` |
| `data-venix-scrollbar`, `-cursor`, `-font`, `-scroll` | `data-jade-scrollbar`, `-cursor`, `-font`, `-scroll` |
| `/fonts/…` | `/_jade/fonts/…` |

Renamed in 2.0, with no warning before:

| 1.x | 2.0 |
| --- | --- |
| the classes `.venix-theme-switcher*`, `.venix-theme-lab*`, `.venix-icon*` | `.jade-theme-switcher*`, `.jade-theme-lab*`, `.jade-icon*` |
| `runtimeConfig.public.venixTheme` | `runtimeConfig.public.venixJade` |
| `window.__VENIX_INITIAL_THEME__` | `window.__JADE_INITIAL_THEME__` |
| the types `VenixThemeRegistry`, `VenixRuntimeConfig` | `JadeThemeRegistry`, `JadeRuntimeConfig` |

The cookies (`venix-theme-preference`, `venix-theme-mode`…), the consent key (`venix-cookie-consent`), its event and the command `venix-jade` keep their names.

## Cursors

- The fire images are gone, and Venix draws its cursors in its own color, like every theme. To have image cursors, put yours in `public/` and list them in [`defaultCursors`](cursor.md#your-own-cursors).
- Images in `defaultCursors` now show on every theme, not only on Venix. To keep them on Venix alone, as in 1.x, add `themed: true` and `themeCursors: { venix: 'base' }`.
- `cursor.cursors` is `cursor.defaultCursors`.

## The audit on screen

`npx venix-jade audit --url` now checks accessibility as well as contrast, at a computer and a phone size, so a CI that passed on 1.9 may stop. The check of the code gained only `old-name`. The whole list is in [Checking colors and accessibility](color-audit.md).

| What may happen | What to do |
| --- | --- |
| The command stops and asks for axe-core | `npm install -D axe-core`. To leave it for later, `--no-a11y` checks only the contrast, as before |
| `text-contrast` and the others on `mobile` only | The page has a mistake that only shows on a phone. `--size desktop` checks one size while you fix it |
| `button-name`, `link-name`, `label`, `image-alt`… | Give the element a name, as the report says for each one |
| `html-has-lang` | Set the page's language: `app.head.htmlAttrs.lang` in `nuxt.config`, or your i18n module |
| `link-in-text-block` | Underline the links inside a text |
| `keyboard-unreachable` | Use a `<button>` or an `<a href>` instead of a click on a `<div>` |
| `keyboard-trap` | Let the Tab key out, or make it a real dialog (`role="dialog"`, `aria-modal="true"`) |
| `focus-visible` | An `outline: none` with nothing in its place: `outline: 2px solid var(--jade-border-focus)` in `:focus-visible` |
| It answers that the page looks like a sign-in | 1.9 checked the sign-in in its place. [Pass a saved session](color-audit.md#pages-behind-a-sign-in) |
| It takes longer | Most of the time is the focus, on every theme. Check fewer pages in each run, or run them in parallel jobs |

Heading order, small touch areas, a weak focus and [repeated colors](color-audit.md#one-color-one-function) are warnings: they don't stop a CI. To keep a finding on purpose, write it with the reason in [`jade.audit.json`](color-audit.md#keeping-a-screen-finding-on-purpose).

If you read `--json`, what was `kind` in each finding of `screen` is now `rule`, with new names:

| `kind` in 1.x | `rule` in 2.0 |
| --- | --- |
| `text` | `text-contrast` |
| `placeholder` | `placeholder-contrast` |
| `icon` | `icon-contrast` |
| `outline` | `outline-contrast` |

Each one also has `severity`, `message`, `sizes` and `count` now, and the colors and the contrast (`color`, `background`, `ratio`, `min`) only come in these four rules. Next to `code` and `screen` there are two new lists: `ignored`, what the project keeps on purpose, and `review`, what a person has to look at.
