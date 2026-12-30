[← Jade documentation](../../README.md#documentation)

# Cursor

<p align="center">
  <img alt="venixJade: cursor" src="https://img.shields.io/badge/venixJade-cursor-00A86B?style=for-the-badge">
  <img alt="default: on" src="https://img.shields.io/badge/default-on-2EA44F?style=for-the-badge">
  <img alt="third-party: none" src="https://img.shields.io/badge/third--party-none-6E7781?style=for-the-badge">
</p>

Replaces the default, pointer and text cursors, and the open and closed hands for dragging (`grab` and `grabbing`). On by default; set `cursor: false` to keep the system's cursors. Visitors can also turn it off for themselves in the [switcher's settings](theme-switcher.md) (or you with `cursor.set(false)`), which sets `data-jade-cursor="off"` on `<html>`:

<p align="center">
  <img src="../images/readme/cursor.png" alt="The default, pointer and text cursors, and the open hand for dragging" width="800">
</p>

With nothing set, each cursor is drawn in the color of the active theme.

## Your own cursors

Put your images in `public/` and list them in `defaultCursors`. They show on every theme, and a cursor you leave out is still drawn in the theme's color:

```typescript
venixJade: {
  cursor: {
    defaultCursors: {
      // `hotspot` is the click point ("x y")
      default: { path: '/cursors/default.png', hotspot: '0 0' },
      pointer: { path: '/cursors/pointer.png', hotspot: '8 0' },
    },
  },
}
```

The names are `default`, `pointer`, `text`, `grab` and `grabbing`. To choose theme by theme, see the options below.

## Options

- **`defaultCursors`**: your own images, for every theme without an entry in `themeCursors`. The module has none of its own. They are not the fallback of the drawn cursors: when the browser can't show a drawn one (Chromium may refuse it near the edges of the window), the system's cursor shows.
- **`themed`**: left out, a cursor with an image in `defaultCursors` shows it and the others are drawn. `true` draws them all, so your images only show on the themes set to `'base'`. `false` draws none: a cursor without an image is the system's.
- **The drawn cursors** are SVGs in the active color theme's `primary`, so they change along with the theme. Custom themes get them too, with nothing to draw. The fill is a very light tint of that color, close to the system's white arrow, so the cursor is easy to find in both modes; the black outline keeps it visible on a light page.
- **The hands** show over elements marked `draggable="true"` (closed while held), Vuetify's draggable components and the `cursor-grab`/`cursor-grabbing` classes. On a theme set to `'base'` they are drawn in its color, unless you add `grab` and `grabbing` images to `defaultCursors` (or set `themed: false`, for the system's). During a native drag and drop the browser picks the cursor.
- **`themeCursors`**: the cursor of a single color theme, by theme name (both modes) or variant id (just that one, which wins over the theme name).

<p align="center">
  <img src="../images/readme/cursor-themes.png" alt="The cursors of each built-in theme, dark and light: each one drawn in its own color" width="800">
</p>

| `themeCursors` value | Cursor shown |
| --- | --- |
| `'base'` | your `defaultCursors`, or the system's cursor for one without an image; a hand without one is drawn |
| `'themed'` | drawn in a light tint of the theme's `primary` |
| `'none'` | no custom cursor: the operating system's own |
| `{ pointer: { path, hotspot } }` | its own images; the cursors left out show as if the theme had no entry |

```typescript
venixJade: {
  cursor: {
    defaultCursors: {
      default: { path: '/cursors/default.png', hotspot: '0 0' },
      pointer: { path: '/cursors/pointer.png', hotspot: '0 0' },
      text: { path: '/cursors/text.png', hotspot: '0 0' },
    },
    themeCursors: {
      // Its own pointer; the others are your images
      'halloween': { pointer: { path: '/cursors/pumpkin.png', hotspot: '8 0' } },
      'christmas': 'none',
      // Drawn in its color, instead of your images
      'easter': 'themed',
      // Only the light variant of Carnival
      'carnival-light': 'themed',
    },
  },
}
```

## Cursors in your own CSS

The custom cursor is set on `<html>` and reaches the rest of the page by inheritance. Any element with a `cursor` of its own shows that one instead, so a fixed `cursor: pointer` in your CSS shows the **system's** hand. Use the module's variables:

```css
.my-clickable { cursor: var(--jade-cursor-pointer); }
.my-readonly  { cursor: var(--jade-cursor-default); }
.my-editor    { cursor: var(--jade-cursor-text); }
.my-card      { cursor: var(--jade-cursor-grab); }
.my-card:active { cursor: var(--jade-cursor-grabbing); }
```

They follow the color theme and switch to the system's cursors when the visitor turns the custom cursor off. The utility classes `cursor-default`, `cursor-pointer`, `cursor-text`, `cursor-grab` and `cursor-grabbing` (Vuetify's, and UnoCSS's with the [UnoCSS preset](unocss.md)) use them too. The [audit](color-audit.md) warns about a fixed one (`system-cursor`).

The module already gives the variables to what browsers and Vuetify 4 style with a fixed cursor: links, buttons, form fields, and Vuetify's clickable components (table rows with `@click:row`, sortable headers, `v-card` with `hover`, chip close buttons, `v-select`, switches, sliders, menu activators and so on). Its CSS is outside any `@layer`, so it wins over Vuetify's, which is layered, without `!important`. Your own rules (outside a layer, too) still win over it when they are more specific. For a table with `@click:row` where only some rows do something:

```css
.orders .v-data-table__tr--clickable.no-action { cursor: var(--jade-cursor-default); }
```

Or the class `cursor-default` on those rows (`:row-props="row => ({ class: row.item.locked && 'cursor-default' })"`). Links, buttons, `[role="button"]`, text fields and disabled elements keep `!important`, so the pointer shows over everything inside a link or button and the arrow over a disabled one; for these, change the cursor with `!important` too (`!cursor-default` in UnoCSS).

> [!NOTE]
> Keep cursor images at **32×32 pixels or smaller**. Browsers accept larger cursors (Chromium up to 128×128), but Chromium falls back to the system cursor whenever a cursor larger than 32×32 would overlap the browser UI, so it flickers near the edges of the window.
>
> Browser-drawn UI ignores the CSS `cursor` property and always shows the system cursor. That includes native scrollbars, `<select>` dropdowns, date and color pickers, and the `<textarea>` resize handle.
