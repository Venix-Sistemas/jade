[← Jade documentation](../../README.md#documentation)

# Checking colors

Themes, modes and the visitor's choices change the colors at runtime, so a color picked by eye can be unreadable on another theme. `venix-jade` checks for that:

```bash
# The code: styles, components and scripts of the project
npx venix-jade audit

# Also the screen: every theme variant, in a real browser (the dev server running)
npx venix-jade audit --url http://localhost:3000 --url http://localhost:3000/settings
```

Pass folders to check only them (`npx venix-jade audit app components`; the default is the current folder), and `--no-code` to check only the pages given with `--url`.

| Code finding | What it catches |
| --- | --- |
| `brand-text` | A theme color as it is (`--jade-primary`, `--jade-fill-*`) used as text, also through your own variables (a warning for `text-primary` and `rgb(var(--v-theme-primary))`) |
| `on-mismatch` | Text over a fill that isn't its `--jade-on-*`, or an `on-*` color off its fill |
| `fixed-color` | A literal color in text or backgrounds, also in `:style`, scripts and props such as `color="red"` (a warning on outlines, colored shadows and plain `.ts`/`.js` files) |
| `new-color` | A variable of the project holding a literal color (`--brand: #f0a`, `$brand`, `@brand`) |
| `palette-class` | A utility class with its own color: `text-red-500`, `text-red-darken-2`, `bg-white`, `bg-[#123456]` |
| `unknown-var` | A `--jade-*` variable or `jade-*` class that doesn't exist, with the closest one |
| `faded`, `mixed-color` | Warnings: text faded with `opacity`, colors mixed with `color-mix()` |

CSS, Vuetify and UnoCSS are all fine, mixed too. The fix is suggested the way the project writes:
`color="error"` with Vuetify installed, `jade-text-error` with the UnoCSS preset in
`uno.config.*`, else `var(--jade-text-error)`.

The screen check measures the contrast of each visible text against WCAG AA (4.5:1, 3:1 for large text), so it catches mistakes however they are written; it needs Playwright (`npm install -D playwright`) and uses the installed Chrome or Edge when there is no browser of its own. It sees what the page shows when it loads: menus and tabs that are closed aren't measured, and neither is text over an image or a gradient. Neither check judges taste, like an area that barely stands out from the page.

It exits with `1` on an error, so it can run in CI. A comment with `jade-audit-ignore` on a line, or the line above, silences the code check there, and `jade-audit-ignore-file` silences a whole file, such as a chart
with its own palette. `--ignore <path>` leaves a file or folder out, and `--json` prints the
findings as data. Test files, `*.min.*`, `dist` and hidden folders are never read; theme colors
set in `*.config.*` files are not findings.

To run it before your tests:

```json
"scripts": { "pretest": "venix-jade audit" }
```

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

The package ships [`AI.md`](../../AI.md), a short guide with the color rules, ready combinations and the order to run the audit. For Claude, this adds it to your project's `CLAUDE.md`:

```bash
npx venix-jade claude
```
