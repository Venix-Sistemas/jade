[← Jade documentation](../../README.md#documentation)

# Semantic tokens

> **Stable.** The names and options of the tokens don't change without a build warning first, and only a major version removes one. A color may still move a little between versions, when a contrast fix asks for it. The [theme colors](colors.md#themes) (`--jade-primary`, `--jade-background2`…) keep working exactly as before, next to the tokens: the built-in themes ship both, and your own themes opt in per theme (or all at once with [`experimental`](#built-in-themes-and-experimental)).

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

- [Which token to use](#which-token-to-use)
- [All the tokens](#all-the-tokens)
- [Adjusting a theme](#adjusting-a-theme): how colorful the page, the cards and the menu are
- [Contrast](#contrast)
- [How the colors are made](#how-the-colors-are-made)
- [Where the tokens show up](#where-the-tokens-show-up)
- [Built-in themes and `experimental`](#built-in-themes-and-experimental)

## Which token to use

| What you are painting | Background | Text on it |
| --------------------- | ---------- | ---------- |
| The page | `bg` | `text`, secondary text `text-muted` |
| A card, sidebar or panel | `bg-subtle`, or `bg-muted` for a stronger one | `text`, `text-muted` |
| A row or item under the pointer / selected | `bg-hover` / `bg-active` | `text`, `text-muted` |
| A main button, a strong badge | `fill-<role>`, `fill-<role>-hover` under the pointer | only `on-<role>` |
| A soft badge, an alert, a highlight | `bg-<role>` | `text` or `text-<role>` |
| The same, under the pointer / selected | `bg-<role>-hover` / `bg-<role>-active` | `text` or `text-<role>-strong` |

Outlines are `border` (a divider, decoration), `border-strong` (a form field) and `border-focus` (the focus ring).

Two rules cover the rest:

- **Any text reads on any neutral background.** `text`, `text-muted` and every `text-<role>` reach the contrast level on `bg`, `bg-subtle`, `bg-muted`, `bg-hover` and `bg-active`, on the page and inside the [brand areas](#brand-areas) and the [side menu](#side-menu). (`text-disabled` doesn't: it is only for disabled controls.)
- **A fill is never a text color.** `fill-<role>`, like `--jade-primary`, is legible as text only when the color helps. Colored text is `text-<role>`.

[`venix-jade audit`](color-audit.md) finds the places in a project that break them.

## All the tokens

`--jade-<property>[-<role>][-<variant>][-<state>]`: the property says what the color is for (`bg`, `text`, `fill`, `on`, `border`; `shadow` for the [shadows](#workspace)), the role is `primary`, `secondary`, `accent`, `error`, `info`, `success` or `warning`, the variant is `subtle`, `muted`, `strong` or `focus`, and the state is `hover` or `active`. None of them repeats a name from the original model, so both live side by side.

### Neutral

Built from the theme's `background` (`--jade-bg` *is* the background, exactly):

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

### Roles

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

The status colors and `accent` are roles like the others: `fill-error`, `on-error`, `bg-warning`, `text-success`, `border-info-strong`, `fill-accent`… (the UnoCSS classes are `jade-fill-error`, `jade-text-warning`…). `warning` shows why the tokens exist: a yellow seed stays vivid as `fill-warning` with black `on-warning`, while `text-warning` comes out a dark amber that is readable on the page.

<img src="../images/readme/tokens.png" alt="The warning tokens of Venix, dark and light: the yellow fill and the dark amber text" width="800">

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

<a id="workspace"></a>

### Workspace and shadows

Apps built around a big map, board or canvas, with panels and menus floating over it (like Miro, Figma or Google Docs), need what is closer to look closer. On a dark theme that comes by itself: a panel rises by taking a lighter surface. On a light one the page is already white, the ceiling, so the panels can't get lighter: the workspace has to sink instead. Five tokens, the same on every theme with tokens, do it:

| Token | Light | Dark | Use |
| ----- | ----- | ---- | --- |
| `bg-canvas` | `bg-muted` | `bg` | The workspace behind what floats: the map, the board, the gray around a page |
| `shadow-raised` | light black | deep black | A control that floats over the workspace: a toolbar, a zoom dock, a legend, a note |
| `shadow-overlay` | light black | deep black | A panel, drawer, dialog or menu |
| `shadow-color` / `shadow-color-near` | | | The two colors of those shadows, for one of your own (a drawer's sideways shadow) |

Panels stay on `bg` (white on a light theme) and the workspace sinks to `bg-muted`, far enough to set them apart; what sits on the map keeps its contrast. They are written on `:root` and on every `data-jade-surface` area, and follow the `color-scheme` where they are used: a dark bold panel gets dark shadows. The UnoCSS classes are `jade-bg-canvas`, `jade-shadow-raised` and `jade-shadow-overlay`.

```css
.map { background: var(--jade-bg-canvas); }
.map-legend { background: var(--jade-bg); box-shadow: var(--jade-shadow-raised); }
.document-drawer { background: var(--jade-bg); box-shadow: -16px 0 40px var(--jade-shadow-color); }
```

A shadow made of a background token (`color-mix(in srgb, var(--jade-bg) 60%, transparent)`) is black on a dark theme but white on a light one, where nobody sees it; the color audit warns about it.

### Fixed colors

Colors that belong to the art and not to the theme (the rarities of a game, a medal's gold) are not roles: name them in [`color.fixed`](colors.md#fixed-colors), and each gets `fixed-<name>`, `on-fixed-<name>`, `text-fixed-<name>`, `bg-fixed-<name>` and `border-fixed-<name>`, placed with the same rules.

## Adjusting a theme

Every option here goes on the theme, for both modes, or inside `light`/`dark` for one of them, which wins (`tokens` only on the theme). None is needed. Whatever you choose, the texts are placed again to reach the contrast level, and the build warns about a pair that can't. A name or value that doesn't exist is ignored, with a `[jade]` warning.

| Option | Values | Default | What it changes |
| ------ | ------ | ------- | --------------- |
| [`neutralTint`](#neutral-tint) | `'vivid'`, `true`, `false`, `'gray'` | `true` on a dark variant, `'vivid'` on a light one | How much color the cards, borders and texts take, from the most to none |
| [`brandAreas`](#brand-areas) | `true`, `false` | `true` on a light variant without `neutralTint` | Adds areas painted in the brand color |
| [`menu`](#side-menu) | `'plain'`, `'faint'`, `'soft'`, `'bold'` | `'bold'` on a bold variant, else `'faint'` (dark) or `'soft'` (light) | How much brand color a side menu takes |
| [`backgroundTone`](#background-tone) | `'theme'`, `'neutral'`, `'brand'` | `'theme'` | The color of the page, and only of it |
| [`borders`](#borders) | `'default'`, `'soft'` | `'default'` | How much the outlines of cards and menus stand out |
| [`tokens`](#moving-a-token) | `true`, `false`, an object | `true` on the built-in themes | Moves single tokens to a stronger or weaker step |

### Neutral tint

| `neutralTint` | Cards, borders and texts | The backgrounds the theme writes |
| --- | --- | --- |
| `'vivid'` | The hue of `primary`, clearly visible | As written |
| `true` | A trace of the hue of `primary`, or of the `background`'s own | As written |
| `false` | Nothing of `primary`: plain grays over a gray `background`, a trace of its hue over a colored one | As written |
| `'gray'` | Pure gray | Turned gray |

On a dark variant the neutral tokens lean very slightly toward the hue of `primary` by default, so the surfaces feel of one piece with the theme (a light variant has [brand areas](#brand-areas) by default, with the stronger tint described below). A `background` that already has a color of its own (a peach `#FFF8F0`, say) is not pulled toward `primary`: its own hue is kept, and the surfaces and borders get more of it the farther they sit from the page, the way a hand-made palette does, so a card doesn't look grayer than the page behind it. A gray `background` (`#FAFAFA`, `#0C0C0C`) works as described above. Set `neutralTint: false` to leave `primary` out of them (contrast is the same either way).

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

<a id="surfaces"></a>

### Brand areas

`brandAreas: true` is for a client who wants the brand color on a big part of the page (a side menu, a header, some cards) instead of white or black everywhere. The page's neutrals still come from `neutralTint` when it is set, and are the vivid ones otherwise, so `brandAreas: true` with `neutralTint: false` is brand panels on a page with gray cards. For a colored side menu alone, [`menu: 'bold'`](#side-menu) is enough.

> **Deprecated:** `surfaces` was the older name of two options. `'bold'` is `brandAreas: true`, `'soft'` is `neutralTint: true` and `'vivid'` is `neutralTint: 'vivid'`. It keeps working in 1.x, with a build warning that shows the replacement, and goes away in 2.0. `menu: 'soft'` and `'bold'`, `borders: 'soft'` and the `data-jade-surface` attribute are other things and stay.

**The default depends on the mode:** a light variant has them, a dark one doesn't (it keeps the subtle tint). Set it on the theme for both variants, or inside `light`/`dark` for one of them, which wins. A light variant that sets `neutralTint` and no `brandAreas` has none.

With them, the page's neutrals are the `'vivid'` ones (unless `neutralTint` says otherwise), and there is a **scope**. Inside an element with `data-jade-surface="bold"` the tokens are redefined on a deep tone of `primary`, so what you put in it adapts by itself:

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
- **Vuetify.** The Vuetify components inside the area take its theme by themselves: the panel as `background`/`surface`, the flipped `primary`, and the mode of the panel (a dark panel on a light page fades and outlines as a dark theme). The same goes for the side menu (`data-jade-surface="menu"`), whose own color is the `surface` of the lists and fields in it. Each bold variant also registers a `<variant>-bold` theme (`natal-light-bold`), for a component outside such an area: `<v-card theme="natal-light-bold">`.

```ts
color: {
  themes: {
    marca: {
      tokens: true,
      light: { primary: '#2D900C', background: '#FFFFFF' }, // with brand areas by default
      dark: { primary: '#4CAF50', background: '#0C1A0C', brandAreas: true },
    },
  },
}
```

### Side menu

Put `data-jade-surface="menu"` on a side menu and the tokens inside it are redefined so it stands apart from the page. `menu` chooses how much brand color it takes: `'plain'`, none (black on a dark theme, white on a light one, in grays; only when you ask for it); `'faint'`, the page's own tone with a trace of `primary`, barely set apart (on a `background` with a color of its own, as a seasonal theme's, the menu takes that hue and only its selected item the primary's); `'soft'`, a light tone of `primary`; or `'bold'`, the same panel as the bold scope, also on a theme that isn't bold. Left out, it is `'bold'` on a bold variant, `'faint'` on a dark one and `'soft'` on a light one. In every one of them the text reads at the `color.contrast` level. Like `brandAreas`, set it on the theme or inside `light`/`dark`.

```vue
<aside data-jade-surface="menu">
  <a class="hover:bg-[var(--jade-bg-hover)]">Home</a>
</aside>
```

<a id="background-tone"></a>

### Page background

`backgroundTone` says what color the page is, without rewriting the theme's colors: `'theme'` (default) keeps the `background` it writes, `'neutral'` makes it a gray, and `'brand'` gives it a trace of `primary`, as a seasonal theme's page has. Only the page changes: cards and other surfaces still come from the theme's own `background` (and `neutralTint`), `background2` and `background3` stay, and the lightness is the same, so texts and outlines keep their contrast. Set it on the theme or inside `light`/`dark`; the theme editor offers it too.

```ts
color: {
  themes: {
    venix: { dark: { backgroundTone: 'brand' } }, // the gray page of the dark Venix, with a touch of its red
  },
}
```

<a id="neutral-backgrounds"></a>

### Pure gray

`neutralTint: 'gray'` leaves no hue outside the brand and status colors. It also turns gray, at the same lightness, every background the theme writes: `background`, `background2` and `background3`, and so the page and Vuetify's `background` and `surface` under menus, drawers and dialogs. A seasonal theme's tinted page comes out clean with no colors to rewrite. A `backgroundTone` that is set still chooses the page: `'theme'` keeps the page as written, with pure gray cards on it. Set it on the theme or inside `light`/`dark`.

```ts
color: {
  themes: {
    natal: { light: { neutralTint: 'gray' } },
    carnaval: { light: { neutralTint: 'gray' } },
  },
}
```

> **Deprecated:** `neutralBackgrounds: true` with `neutralTint: false` is the older way to write `neutralTint: 'gray'`. It keeps working in 1.x, with a build warning that shows the replacement, and goes away in 2.0.

<a id="borders"></a>

### Quiet outlines

On a dark theme, a line much lighter than the card it surrounds can read as a neon glow. `borders: 'soft'` brings the outlines of cards, panels and menus next to the color of the card: `--jade-border` and `--jade-border-<role>`, also inside a bold scope. The outlines of form fields (`border-strong`) and the focus ring keep their contrast. Like `brandAreas`, set it on the theme or inside `light`/`dark`; `'default'` is the standard line.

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

<a id="moving-a-token"></a>

### Stronger or weaker surfaces

`tokens` can also be an object that re-points individual tokens at another step (1–12) of the generated scales, instead of a fixed color. The reference is `neutral-<n>` or `<role>-<n>`, and the steps mean the same in light and dark, so one entry covers both modes and still follows the seeds. Handy when a surface reads too faint or too heavy for a theme:

```ts
color: {
  themes: {
    brand: {
      tokens: { 'bg-subtle': 'neutral-3', 'bg-muted': 'neutral-4' }, // cards a step above the default
      light: { primary: '#0B6E8A', background: '#F4FAFC' },
      dark: { primary: '#4FC3D9', background: '#08141A' },
    },
  },
}
```

What sits on a background you moved follows it: `text-muted` and `text-<role>` keep their contrast on every neutral background (`bg-active` at `neutral-6`), and `border-strong` keeps its 3:1 on `bg-subtle` and `bg-muted` up to `neutral-5`. The overridden tokens go through the same contrast check, and the warning names what falls short. Any token can be overridden except `on-<role>`, which is white or black. A hex color isn't accepted: it would be the same in both modes.

## Contrast

`color.contrast` sets the target: `'AA'` (default: text 4.5:1, outlines 3:1) or `'AAA'` (text 7:1). At build time each token variant is checked for these pairs, and one `[jade]` warning per variant lists every pair that falls short, with its ratio:

- `text` and `text-muted` on `bg`, `bg-subtle`, `bg-muted`, `bg-hover`, `bg-active`
- `border-strong` and `border-focus` on `bg`, `bg-subtle` and `bg-muted`
- per role: `on-<role>` on `fill-<role>` and `fill-<role>-hover`; `text-<role>` on the same five neutral backgrounds and on `bg-<role>`; `text-<role>-strong` on `bg-<role>-hover` and `bg-<role>-active`; `text` on `bg-<role>` and `bg-<role>-active`; `border-<role>-strong` on `bg`

A warning usually means the seed itself can't get there, not that the scale is wrong. The light Venix red (`#d80000`) reaches 5.36:1 with white text, so at `'AAA'` the light variant warns about `on-primary`; pick a darker seed or stay on `'AA'`. `false` skips the warning but still generates the tokens, as AA. With `'AA'`, `on-*` can never fail: the better of black and white always reaches at least 4.58:1.

### High contrast

`color.highContrast: true` (off by default) also writes the AAA version of every token that changes, per variant, inside `@media (prefers-contrast: more)`: visitors who ask their system for more contrast get text at 7:1 with no setting on the site. With the built-in themes it adds about 7 kB of CSS (before compression) and under a second to the build. Seeds don't change (`fill-*` stays the exact seed), and a pair that can't reach 7:1 with black or white (`on-*` on a mid-tone seed) keeps the best the scale can do, with no build warning. The CSS variables follow the preference; `useJade().tokens` keeps reporting the regular values. There is nothing to add when `color.contrast` is already `'AAA'`.

## How the colors are made

Each seed becomes 12 steps defined by their contrast ratio against the background, not by fixed lightness, so the same ratios work in light and dark mode: 1–2 area backgrounds, 3–5 component backgrounds (rest, hover, pressed), 6–8 borders, 9–10 solid fill (the seed and its hover), 11–12 text. The hover moves away from the text on it: lighter when `on-*` is black, darker when it's white, so the text never loses contrast. A seed that sits close to the background (orange on white) gets its steps squeezed to fit under it.

The tokens are generated at build time with [Adobe Leonardo](https://github.com/adobe/leonardo); the client only receives the resulting hex values, and the engine reaches the browser only with the [theme lab](theme-lab.md), loaded on demand. The roles are `primary`, `secondary`, `accent` and the status colors `error`, `info`, `success` and `warning`: each gets [its tokens](#roles) from the seed of the same name. A theme that sets only `primary` gets the rest derived from it: `secondary` is the primary's hue turned 30° and `accent` the opposite hue, calmer, both at the primary's lightness; `error`, `info`, `success` and `warning` use the usual red, blue, green and amber, deeper on a light page and lighter on a dark one. A seed the theme sets always wins over the derived one, and a gray `primary` (no hue to turn) derives only the status colors. Without a `primary` nothing is derived.

**Build time and the cache.** What the engine finds is kept in `node_modules/.cache/jade/colors.json` of the app, so only the first start computes the colors; later ones compute just those that are new, after a change of theme or contrast level. A new version of Jade or of its color libraries starts over. The file can be deleted at any time, and one that is broken or can't be written only means computing again; in CI, keeping that folder between runs saves the same time.

## Where the tokens show up

- **CSS:** in the variant's `[data-jade-theme]` block, after the usual variables.
- **`useJade().tokens`:** `all` (every variant's tokens by `data-jade-theme` id), `current` (the applied theme's, `undefined` when it has none) and `cssVar('text-primary')` → `'var(--jade-text-primary)'`. See [`useJade()`](use-jade.md). These values travel in every page's HTML, so a production build only sends them when a source file of the app or of its layers reads `tokens`. If the only reader is a package or a folder outside the app, set `color.runtimeTokens: true`, or `all` comes empty and `current` `undefined`; `false` never sends them. The CSS variables don't depend on this.
- **UnoCSS:** one class per token, with the `jade-` prefix: `jade-bg-subtle`, `jade-text-muted`, `jade-fill-primary`. See [UnoCSS preset](unocss.md).
- **Vuetify:** `surface`, `on-surface` and `on-background` (the text on the colors goes to every theme, with or without tokens). See [Vuetify](vuetify.md).
- **Not in `<JadeThemeSwitcher>`:** it never takes theme colors, with or without tokens (see [Theme switcher](theme-switcher.md)).

## Built-in themes and `experimental`

Venix, Neutral, the seasonal themes and the accessibility themes ship with `tokens: true`, **next to** the old model: `--jade-primary`, `--jade-background2`… keep the values they had, with two changes: the light Venix red is `#d80000`, so the text on it is white, and `error` is a deeper red where it looked like the `primary` (`#D92A20` on the dark Venix and the dark Valentine's Day, `#8A0509` on the light Venix), so a main button doesn't pass for a delete one. Their light variants (the accessibility themes aside) are bold, as any light variant is by default: the page keeps its `background`, cards, borders and text take the hue of the theme's `primary`, and elements with `data-jade-surface="bold"` are painted in it. The dark Venix keeps plain grays (`neutralTint: false`, `backgroundTone: 'neutral'`), with a `'faint'` side menu; the dark seasonal themes keep the hue of their own `background`. Set `neutralTint: true` on a theme to give its light variant the subtle tint too (and no brand areas), or `brandAreas: true` to give them to the dark one. Neutral keeps plain grays in both modes (`neutralTint: false`), with a `'soft'` side menu. The accessibility themes have no bold areas, which would blur the difference between their status colors.

Two things are left as they were for projects that already exist:

- **Vuetify's surfaces.** The tokens of the built-in themes don't feed Vuetify's `surface` and `on-surface` in 1.x. The text on the colors is another matter: every theme gives Vuetify a legible `on-*` for each of them.
- **The build's contrast check.** It skips the built-in themes: at `'AAA'` some of their seeds can't reach 7:1, and that isn't yours to fix.

Your own themes opt in per theme with `tokens`. To get the tokens on all of them at once, turn on the `experimental` option, which keeps the name it had while the tokens were experimental. It's **off by default**:

```typescript
venixJade: {
  experimental: true, // or { enabled: true }
}
```

Every theme that doesn't set `tokens` itself then gets them, built from its own `primary`, `secondary` and `background`, so `jade-bg-subtle`, `var(--jade-text-primary)` and `useJade().tokens` work on whichever theme is applied. A theme with `tokens: false` stays out, and one with its own `tokens` keeps them as written. The contrast check covers them, and asking for the tokens everywhere includes Vuetify's colors (see [Vuetify](vuetify.md)), the built-in themes' too.

It is a build-time choice, equivalent to writing `tokens: true` on every theme: there is no switch for the visitor. Both models live side by side until 2.0.0, when the old `--jade-*` variables and `background2`/`3` go and the tokens become the only model.
