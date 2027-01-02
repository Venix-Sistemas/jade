[← Jade documentation](../../README.md#documentation)

# Checking colors and accessibility

Themes, modes and the visitor's choices change the colors at runtime, so a color picked by eye can be unreadable on another theme. `venix-jade` checks for that, and for the rest of what makes a page usable by everyone: names, labels, the keyboard and the focus. What it can't check is [listed below](#what-a-person-still-has-to-check):

```bash
# The code: styles, components and scripts of the project
npx venix-jade audit

# Also the screen: every theme variant, in a real browser (the dev server running)
npx venix-jade audit --url http://localhost:3000 --url http://localhost:3000/settings
```

Pass folders to check only them (`npx venix-jade audit app components`; the default is the current folder), and `--no-code` to check only the pages given with `--url`.

| Code finding | What it catches |
| --- | --- |
| `brand-text` | A theme color as it is (`--jade-fill-*`) used as text, also through your own variables (a warning for `rgb(var(--v-theme-primary))`; classes such as `text-primary` are left to the screen check) |
| `on-mismatch` | Text over a fill that isn't its `--jade-on-*`, or an `on-*` color off its fill |
| `fixed-color` | A literal color in text or backgrounds, also in `:style`, scripts and props such as `color="red"` (a warning on outlines, colored shadows and plain `.ts`/`.js` files) |
| `new-color` | A variable of the project holding a literal color (`--brand: #f0a`, `$brand`, `@brand`) |
| `palette-class` | A utility class with its own color: `text-red-500`, `text-red-darken-2`, `bg-white`, `bg-[#123456]` |
| `unknown-var` | A `--jade-*` variable or `jade-*` class that doesn't exist, with the closest one |
| `old-name` | A name from 1.x that no longer exists (`--jade-primary`, `--color-*`, `useVenixTheme`, `<VenixIcon>`, `bg-background2`…), with the new one. A `--color-*` or `--font-*` your own CSS sets is left alone. See [Migrating to 2.0](migration-v2.md) |
| `faded`, `mixed-color` | Warnings: text faded with `opacity`, colors mixed with `color-mix()` or made from a token (`rgb(from var(--jade-fill-warning) r g b / 0.5)`, fine for a glow, not for text) |
| `surface-shadow` | A warning: a shadow made of a background token (`--jade-bg`…), which is white on a light theme; use `--jade-shadow-*` |
| `system-cursor` | A warning: `cursor: pointer`, `default`, `text`, `grab` or `grabbing` written as the system's keyword, which shows the system's cursor over the theme's; use `var(--jade-cursor-grab, grab)`. Quiet when the project turns the [cursor](cursor.md) off |

CSS, Vuetify and UnoCSS are all fine, mixed too. The fix is suggested the way the project writes:
`color="error"` with Vuetify installed, `jade-text-error` with the UnoCSS preset in
`uno.config.*`, else `var(--jade-text-error)`.

The screen check measures what is on screen against WCAG AA, so it catches mistakes however they are written: text and placeholders (4.5:1, 3:1 for large text), icons (`.v-icon` and Iconify) and field outlines (3:1). Disabled controls are exempt, and `data-jade-audit-skip` leaves out a decorative icon. It needs Playwright and [axe-core](https://github.com/dequelabs/axe-core) (`npm install -D playwright axe-core`), and uses the installed Chrome or Edge when there is no browser of its own.

Each page is checked at two sizes, a computer (1280 × 900) and a phone (390 × 844); `--size desktop` or `--size mobile` checks only one.

| Screen finding | What it catches | |
| --- | --- | --- |
| `text-contrast` | Text short of 4.5:1, or 3:1 when large | error |
| `placeholder-contrast` | A field's placeholder, with the same minimums | error |
| `icon-contrast` | An icon short of 3:1 | error |
| `outline-contrast` | The outline of a field short of 3:1 | error |
| `button-name`, `link-name`, `label`, `image-alt`, `html-has-lang`… | The WCAG A and AA rules of axe-core: a button, link or field with no name, an image with no description, a page with no language, a wrong ARIA attribute | error |
| `link-in-text-block` | A link inside a text that only the color tells from it, on each theme: underline it | error |
| `heading-order` and the other good practices of axe-core | A heading that skips a level, content outside the landmarks | warning |
| `target-size` | Something to touch smaller than 24 × 24 px, with no space around it | warning |
| `placeholder-label` | A field named only by its placeholder | warning |
| `keyboard-unreachable` | Something to click that the Tab key never gets to | error |
| `keyboard-trap` | The focus gets stuck: Tab doesn't leave a field, or goes round part of the page (a modal dialog may hold it) | error |
| `focus-visible` | Nothing on screen changes when the element gets the focus, on each theme | error |
| `focus-contrast` | The change is there, but under 3:1, or a field shows only the text cursor | warning |
| `repeated-color` | Things with [different functions](#one-color-one-function) seen with the same color, or with two that are hard to tell apart. Only when the project declares them | warning |
| `same-shape` | The links of a navigation drawn [as the button beside them](#one-function-one-shape) | warning |

Only an error makes the command exit with 1. What doesn't depend on the color runs once for each page and size, not on every theme. The contrast rule of axe-core is off, since Jade measures it on all of them. What axe-core can't decide by itself, such as whether a video has captions, is listed at the end, for a person to look at.

Without axe-core the command stops and says how to install it, so a CI never passes without checking. `--no-a11y` checks only the contrast, with no axe-core rules and no keyboard.

### The keyboard

The command presses Tab through the page, as a visitor without a mouse does, then gives the focus to one element of each look and compares the image before and after. So it sees what no style rule tells. The path is walked once for each page and size; the focus is looked at on every theme on the computer size, and on one theme on the phone, where the colors are the same.

Jade gives the browser's own [focus ring](semantic-tokens.md#focus-ring) 2px and a color that shows on every theme. What the check finds is usually an `outline: none` with nothing in its place, a ring cut by `overflow: hidden`, or one with the color of the background.

Vuetify marks the focus of a button with a faint line, which on some light themes is under 3:1 and gives a `focus-contrast` warning. A ring of yours solves it on all of them:

```css
.v-btn:focus-visible {
  outline: 2px solid var(--jade-border-focus);
  outline-offset: 2px;
}
```

Tabs, menus and radio buttons that move with the arrow keys are fine with one Tab stop, and so is a button beside a field that only repeats it (`tabindex="-1"`). It can't tell whether the arrow keys, Enter and Escape do what they should: try those by hand. An element with a click listener counts as something to click when its cursor is a pointer.

Most of the time goes here, and grows with the themes: about 45 seconds for a page with 30 theme variants, on a development server.

Each finding says the page, the element, the problem, how to fix it, the screen sizes and the themes it happens on. The same element on several themes is one finding, with the colors of the worst one:

```
http://localhost:3000/settings
  error  text-contrast
      Element: div.card > p.hint  "Last saved today"
      Problem: The text has a contrast of 2.16:1 and needs 4.5:1: #B0B0B0 on #FFFFFF (--jade-bg).
      Fix: Use var(--jade-text), var(--jade-text-muted) or var(--jade-text-<role>); on a colored area, mark it with data-jade-surface so the tokens follow.
      Screen size: desktop, mobile
      Themes: 2 of 30, light, oceano-light (worst: light)
```

It sees what the page shows when it loads. For a menu, a dialog or a tab, give what opens it, and each theme is also checked with it clicked (then `Escape`):

```bash
npx venix-jade audit --url http://localhost:3000 --open "[aria-label='Account']" --open "#new-item"
```

What you name may be on one size only, like a phone's menu button. Only what you name is clicked, so choose elements that open something, never ones that save or delete. Hover states aren't measured, and neither is anything over an image or a gradient. Neither check judges taste, like an area that barely stands out from the page.

It exits with `1` on an error, so it can run in CI. For the code, a comment with `jade-audit-ignore` on a line, or the line above, silences the code check there, and `jade-audit-ignore-file` silences a whole file, such as a chart
with its own palette. `--ignore <path>` leaves a file or folder out, and `--json` prints the
findings as data. Test files, `*.min.*`, `dist` and hidden folders are never read, nor the root's `docs` and the
scripts in `server` folders (e-mails and documents, where the theme doesn't reach); theme colors
set in `*.config.*` files are not findings.

To run it before your tests:

```json
"scripts": { "pretest": "venix-jade audit" }
```

## Pages behind a sign-in

The command never asks for a password. Sign in yourself, once, in the window this opens; closing it saves the session:

```bash
npx playwright open --save-storage=playwright/.auth/user.json http://localhost:3000/login
npx venix-jade audit --url http://localhost:3000/account --session playwright/.auth/user.json
```

The file is as good as your password while the session lasts. Put its folder in `.gitignore`: the command refuses a session that could be committed. Prefer a test account with little access, and delete the file when you are done.

If the page sends the visitor to the sign-in, or answers 401 or 403, the command stops instead of checking the wrong page. A sign-in kept only in `sessionStorage` isn't saved by Playwright. When one address opens another, such as `/` and `/en`, the report says which one was checked. A site that shows the sign-in at the same address, with a normal answer, isn't noticed: look at the elements in the report, or at the page with that session, to be sure it is the right one.

## One color, one function

When the main button, a slider and a badge all have the primary color, nothing on the screen says which one matters. Declare in `jade.audit.json`, at the project's root, what each accent color is for and where it goes:

```json
{
  "colorRoles": {
    "main-action": { "color": "primary", "where": [".btn-main"] },
    "slider": { "color": "secondary", "where": [".v-slider"] },
    "badge": { "color": "accent", "where": [".badge", ".v-chip"] }
  }
}
```

The names are yours. `color` is a role of the theme (`primary`, `secondary`, `accent`, `error`, `info`, `success`, `warning`) or a fixed color of the project (`fixed-<name>`), and `where` takes CSS selectors. In the HTML, `data-jade-role="slider"` says the same of one element, and wins over the selectors. Things that may share a color are one function: declare them once, with the selectors of all of them.

`repeated-color` is always a warning, given when two functions are on the page with the same color, or with two closer than 8 in CIEDE2000, where the eye starts to take one for the other. The color is the one seen on screen, on each theme: two roles may be far apart on one theme and close on another. It says nothing about the same function repeated, about grays, or about what has no function declared.

What counts as the color of an element is its background, when it stands out from what is behind it; otherwise what covers most of it, such as the track of a slider or the text of a soft badge. A button or a link inside it doesn't count, and neither does what is disabled, or painted with a gradient or an image. Point `where` at the element itself rather than at a large area around it.

`nuxt dev` reads the same file: it warns in the terminal about the page open in the browser, on the theme it is on, one second after it opens or changes. The other themes and the phone size are up to the command. This needs Vite, Nuxt's default builder, and `audit: false` turns it off.

## One function, one shape

A menu whose links are drawn as buttons, beside the button that books or buys, leaves the visitor guessing which is which. Color alone doesn't solve it: not everyone sees the difference, and on a theme with soft colors it is small. Give each function a shape of its own:

| Function | Shape that tells it |
| --- | --- |
| Go somewhere (a menu, tabs) | Text, or one bar around all the links, with only the current one marked (`aria-current`) |
| Do something (book, buy, save) | A filled button, the same on the whole site |
| Choose among options | Separate pieces, filled when chosen (`aria-pressed`, `aria-checked`) |
| Preferences (language, theme) | Smaller and discreet, such as an outline or an icon |

`same-shape` is always a warning. It compares the links of each `<nav>` with the buttons, and the links outside a `<nav>`, in the same header, footer or side area. A link that the `<nav>` itself paints apart from the others counts as an action too. Two of them have the same shape when both are filled, or both only outlined, with about the same height and corners. Each `<nav>` gives one warning.

It says nothing about links drawn as plain text, the current page's link, a button that only opens more of the menu (`aria-expanded`, `aria-haspopup`) or one with only an icon. It can't see a menu that isn't in a `<nav>`, nor tell a choice from an action: the rest of the table is for you to check.

## Keeping a screen finding on purpose

Write it in `jade.audit.json`, at the project's root, with the reason:

```json
{
  "ignore": [
    { "rule": "text-contrast", "where": ".map-legend", "why": "The game's own map, whose colors can't change" }
  ]
}
```

`rule` is any name in the report, those of axe-core too. `where` is a CSS selector, for the element and everything inside it, so keep it narrow. Without a `why` the entry doesn't count, and the command says so. What was ignored is listed at the end of the report, with the reason, and an entry that matched nothing is pointed out. The command reads the file of the folder it runs in.

## What a person still has to check

An audit with no findings means no known mistake was found, not that the page is accessible. No automatic check, this one included, can tell:

- **Whether a name says the right thing.** A button called "button", or an image described as "photo", has a name and passes.
- **Whether the page makes sense when it is heard.** Go through the main tasks with a screen reader (NVDA on Windows, VoiceOver on a Mac or iPhone, TalkBack on Android): the order, what is announced when something changes, and whether an error says what to do.
- **Whether the keyboard does the work.** The check gets to each element and sees its focus. Enter, Space, the arrow keys and Escape, and where the focus goes when a dialog closes, are for you to try.
- **What only shows after an action** you didn't name with `--open`: error messages, empty lists, loading, a step further in a form. Hover too.
- **Text over a video, an image or a gradient**, and what is drawn in a `<canvas>`.
- **Meaning given by color alone**, outside links in a text: a red and a green dot, a chart's lines.
- **Zoom at 200% and 400%**, larger text, and a phone on its side.
- **Movement**: whether it can be paused, and whether it stops for who asks the system for less.
- **Captions and transcripts**, and whether they match what is said.
- **Whether the words are clear**, and how much time a task gives.

Nothing replaces trying the page with people who use these tools every day.

## Pages with a design of their own

A landing or institutional page, with video, animation, effects over photos or a game's art, may
need colors that no token has. That is a design decision, so say which files it covers; the rest
of the project stays checked.

| To leave out | Use |
| --- | --- |
| One line, such as white text over a video | `jade-audit-ignore: why`, on the line or the one above |
| One component | `jade-audit-ignore-file: why`, in a comment anywhere in it |
| A folder of them | `audit.ignore` (below) and `--ignore` in the command |

```vue
<!-- jade-audit-ignore-file: institutional hero, white text and shadows over a video -->
<template>…</template>
```

Keep these designs in their own components or folder (such as `app/components/institutional/`), so
what is left out stays small: a menu or a form in the same file would go unchecked too. Such a page
doesn't follow the visitor's theme and mode, so check its legibility by eye: the screen check
doesn't measure text over video, images or gradients.

## In `nuxt dev` and `nuxt build`

The module runs the code check by itself and warns in the terminal: the whole project when it
starts, then each file you save. It only warns; to stop the build on an error, or to change what
it reads:

```ts
export default defineNuxtConfig({
  venixJade: {
    audit: { failOnError: true, ignore: ['app/components/BrandLogo.vue'] },
    // audit: false  turns it off
  },
})
```

`ignore` is for this run only: pass the same paths to the command with `--ignore`.

## For AI assistants

The package ships [`AI.md`](../../AI.md), a short guide with the color and accessibility rules, ready combinations and the order to run the audit. For Claude, this adds it to your project's `CLAUDE.md`:

```bash
npx venix-jade claude
```
