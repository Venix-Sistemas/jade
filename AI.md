# Colors with Jade: rules for AI assistants

This project's colors come from `@venix-sistemas/jade`. Themes, light and dark modes and the
visitor's own choices change them at runtime, so a color is right only if it is right on **all**
of them. Follow these rules, then run the audit.

## Follow the project's own patterns first

Jade says which colors are legible, not how this project looks. Before you style an element, find
how the project already paints the same thing (a card title, a table header, a form, a status
badge): search its components and stylesheets, its design docs and the screens nearest to yours.
When there is a component or a class for it, use that one, even if another token pair would also
pass the audit. A new look for something that already has one only when the user asks. The
tables below are for what the project hasn't decided yet.

## No new colors

The tokens below are all the colors there are. Never write a hex, `rgb()` or named color, never
create a color variable (`--brand-blue`, `$accent`), and never use palette classes
(`text-red-500`, `bg-white`, `bg-[#123456]`). When no token fits, **stop and ask the user**:
don't make one up. A color of the art that must be the same on every theme
(a rarity, an element) goes in [`color.fixed`](#colors-of-the-art-colorfixed), also asked of the user first. Fix what the audit reports; don't silence it with `jade-audit-ignore`, and
don't turn it off, unless the user asks.

The audit also runs by itself in `nuxt dev` and `nuxt build`: read its warnings in the terminal.

## Pages with a design of their own

An institutional or landing page (video, animation, effects, art) may have its own colors **when
the user says so**. Then keep it in its own component and start it with
`<!-- jade-audit-ignore-file: why -->`. Don't assume it: ask first. Menus, forms, dialogs and the
rest of the app still use the tokens.

## Use only the semantic tokens

| What you are painting | Background | Text on it |
| --- | --- | --- |
| The page | `--jade-bg` | `--jade-text`, secondary text `--jade-text-muted` |
| A card, panel or field | `--jade-bg-subtle` or `--jade-bg-muted` | `--jade-text`, `--jade-text-muted` |
| A row or item under the pointer / selected | `--jade-bg-hover` / `--jade-bg-active` | `--jade-text`, `--jade-text-muted` |
| A main button, a strong badge | `--jade-fill-<role>` (hover `--jade-fill-<role>-hover`) | **only** `--jade-on-<role>` |
| A soft highlight, badge or alert | `--jade-bg-<role>` | `--jade-text-<role>` or `--jade-text` |
| Colored text or a link on any of the first three rows | (unchanged) | `--jade-text-<role>` (stronger: `--jade-text-<role>-strong`) |

`<role>` is `primary`, `secondary`, `accent`, `error`, `info`, `success` or `warning`.

Outlines: `--jade-border` (decorative), `--jade-border-strong` (form fields), `--jade-border-focus`
(focus ring).

## One color, one function

If the project has a `jade.audit.json` with `colorRoles`, it says what each accent color is for (the
primary only for the main action, say). Read it before choosing an accent color, and paint each
thing with the color of its function. For something new that has no function there, **ask the user**
which one it is: don't add or change an entry on your own. In the HTML, `data-jade-role="<name>"`
gives an element its function.

A workspace with panels floating over it (a map, a board): the workspace is `--jade-bg-canvas`,
the panels `--jade-bg`. Shadows are `--jade-shadow-raised` (a toolbar, a legend, a note) and
`--jade-shadow-overlay` (a panel, drawer or dialog), or `--jade-shadow-color` for one of your own.
Never a shadow made of a background token: it is white on a light theme.

## One function, one shape

Things that do different jobs never look alike, and a different color isn't enough. Before you style
something to click, say which of these it is, and use the shape the project already has for it:

- **Goes somewhere** (a menu): a link in a `<nav>`, as text or inside one bar around all of them.
  Only the current one is marked, with `aria-current`. Never draw each link as a button.
- **Does something** (book, buy, save): the filled button, the same on every page. One main action
  on each part of the screen.
- **Chooses** (a size, a day): separate pieces, filled when chosen, with `aria-pressed` or `aria-checked`.
- **Preferences** (language, theme): smaller and discreet, an outline or an icon.

When the user says something doesn't look clickable, change it within its own function: don't give it
the look of the action button. The audit warns about a menu drawn as the button beside it (`same-shape`).

## Colors of the art (`color.fixed`)

Some colors mean something by themselves and stay the same on every theme: the rarity of an item,
a game's elements, a medal. The project names them in `color.fixed` (in `nuxt.config`), and each one,
`rarity-rare` say, has its own tokens:

| What you are painting | Token |
| --- | --- |
| A fill, a frame, a badge, a glow: the art itself | `--jade-fixed-<name>` |
| Text or an icon over that fill | **only** `--jade-on-fixed-<name>` |
| The color as text (an item's name) | `--jade-text-fixed-<name>` |
| A soft background of the color, with text on it | `--jade-bg-fixed-<name>`, text `--jade-text` or `--jade-text-fixed-<name>` |
| An outline of the color | `--jade-border-fixed-<name>` |

`--jade-fixed-<name>` is never a text color, like the fills. Use only the names that are in
`color.fixed`; for a color of the art that isn't there, ask the user to add it. Don't write its hex
in a component, and don't mix it with `color-mix()` for text or a background with text (a glow is
fine). In JavaScript, a canvas reads the colors from `useJade().fixed['<name>']`.

## Colored areas

Don't paint a side menu, header or card in the brand color by hand. Mark it, and every token
inside it is redefined for that background, so the same classes keep working:

- `data-jade-surface="menu"`: a side menu. It stands apart from the page, discreet or strong
  as the theme (or the visitor) chooses.
- `data-jade-surface="bold"`: a header or a highlight card, painted in the brand color on bold
  themes and left as it is on the others.

Inside them, still use `--jade-text`, `--jade-bg-hover`, `--jade-fill-primary` and so on. A
custom property that reads a token (`--title: var(--jade-text)`) must be declared on
`:root, [data-jade-surface]`, or it keeps the page's value inside the area.

## Names, keyboard and focus

- What is clicked is a `<button>`, or an `<a href>` when it opens a page. Never a `<div>` with a click.
- A button or link with only an icon has an `aria-label`; the icon has `aria-hidden="true"`.
- Every field has a `<label>` (in Vuetify, `label`). A placeholder is not one.
- An `<img>` has an `alt` that says what it shows, or `alt=""` when it is decoration.
- Headings go down one level at a time, and the page's `<html>` has a `lang`.
- What is touched is at least 24 × 24 px.
- Never `outline: none` with nothing in its place. A focus ring of your own is
  `outline: 2px solid var(--jade-border-focus); outline-offset: 2px` in `:focus-visible`; on an
  element that is itself a `data-jade-surface`, `outline-offset: -4px`.
- Only a modal dialog may hold the Tab key, and Escape closes it.

## Never

- `--jade-fill-<role>` as a **text** color: it is a fill. Text uses `--jade-text-<role>`.
- A name from Jade 1.x: `--jade-primary`, `--jade-background2`, `--color-*`, `useVenixTheme`,
  `<VenixIcon>`… They no longer exist; the audit says what each one is called now.
- A fixed color (`#fff`, `black`, `rgb(…)`), in CSS, `:style`, scripts or utility classes.
- A new color variable of your own. A variable may only point to a token.
- `opacity` to make text lighter: use `--jade-text-muted`.
- `color-mix()` of tokens, or a color made from one (`rgb(from var(--jade-…) r g b / 0.5)`), for
  text or a background with text: the result has no guaranteed contrast. A glow or a shadow is fine.
- A separate set of colors for dark mode: the tokens already change with the mode.
- A `--jade-*` name that isn't in this file or in the semantic tokens guide
  (<https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/semantic-tokens.md>): it won't exist.

## Recipes

```css
.card { background: var(--jade-bg-subtle); border: 1px solid var(--jade-border); color: var(--jade-text); }
.card__hint { color: var(--jade-text-muted); }
.button { background: var(--jade-fill-primary); color: var(--jade-on-primary); }
.button:hover { background: var(--jade-fill-primary-hover); }
.link { color: var(--jade-text-primary); text-decoration: underline; }
.badge--warning { background: var(--jade-bg-warning); color: var(--jade-text-warning); }
.menu__item:hover { background: var(--jade-bg-hover); }
.menu__item[aria-current] { background: var(--jade-bg-active); font-weight: 600; }
.field { background: var(--jade-bg); border: 1px solid var(--jade-border-strong); color: var(--jade-text); }
```

## With Vuetify

Jade gives every theme a legible text color for each color (`on-primary`, `on-success`…), so:

- Colored components are filled (`variant="flat"` or the default `elevated`), or are a `v-btn`
  (and `v-tab`), `v-chip`, `v-alert`, `v-card`, `v-list-item`, `v-avatar` or `v-snackbar` with
  `tonal`, `outlined`, `text` or `plain`, or a `v-icon`, which Jade makes readable. Elsewhere,
  `color` as text is not readable on every theme.
- A progress bar or slider (`v-progress-linear`, `v-progress-circular`, `v-slider`) paints with
  `color`: give it `color="warning"`, not a text color.
- Don't set a text color on a colored component: leave it to Vuetify.
- Labels, hints, icons, placeholders and outlines already keep their contrast: don't override
  their `opacity`.

## Theme switch on big pages

A theme switch cross-fades only while the page is light: `color.transition` is `'auto'` by default,
which skips the animation past `color.transitionMaxNodes` elements (1500) or after a slow one. If
switching feels slow, change those options in `nuxt.config` (`false` never animates). Don't write
`::view-transition-*` CSS or call `document.startViewTransition()` for the theme yourself.

## Before you finish

```bash
npx venix-jade audit                                  # the code
npx venix-jade audit --url http://localhost:3000      # also the screen, on every theme and mode
```

The screen check opens each page in a browser, on a computer and a phone size: contrast, names and
labels, the Tab key, the focus, and a menu drawn as a button. It needs `playwright` and `axe-core` in the project; if they are
missing, ask the user before installing them, and don't use `--no-a11y` to get around it. For a menu
or a dialog you changed, add `--open "<selector of what opens it>"`, never of something that sends,
saves or deletes.

**A page behind a sign-in:** never ask for a password, type one or save a session yourself. Ask the
user to save it, with the command in the
[guide](https://github.com/Venix-Sistemas/jade/blob/master/docs/guide/color-audit.md#pages-behind-a-sign-in),
and pass the file with `--session`. Never read it, show it or commit it.

Each finding says the element, the problem, how to fix it, and the themes and screen sizes it happens
on. Fix every error and run it again until there are none, including the ones you didn't expect. Read
the warnings too: fix them, or tell the user why one stays. Pass one `--url` per page you changed
(the dev server must be running). A `jade-audit-ignore` comment in the code, or an `ignore` entry in
`jade.audit.json` for the screen, is for what the user asked to keep, such as a third-party logo; say
why in it.

No findings doesn't mean the page is accessible. Tell the user what is left for a person: whether the
names make sense, a screen reader, the arrow keys, Enter and Escape, zoom, and text over images.
