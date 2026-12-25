[← Jade documentation](../../README.md#documentation)

# Scrollbar

<p align="center">
  <img alt="venixJade: scrollbar" src="https://img.shields.io/badge/venixJade-scrollbar-00A86B?style=for-the-badge">
  <img alt="default: on" src="https://img.shields.io/badge/default-on-2EA44F?style=for-the-badge">
  <img alt="third-party: OverlayScrollbars (optional)" src="https://img.shields.io/badge/third--party-OverlayScrollbars_(optional)-6E7781?style=for-the-badge">
</p>

A custom scrollbar whose colors follow the active theme. The values below are the defaults:

<p align="center">
  <img src="../images/readme/scrollbar.png" alt="Vertical and horizontal scrollbars in the theme colors" width="800">
</p>

```typescript
venixJade: {
  scrollbar: {
    // Draws the scrollbars with OverlayScrollbars, so the custom cursor shows over them (see below)
    overlay: false,
    width: 'auto', // 10px for the overlay scrollbar
    borderRadius: '8px',
    borderWidth: '3px', // native scrollbar only
    // A theme color or a semantic token (both follow the active theme), or any CSS color; `border` is native only
    colors: { thumb: 'primary', thumbHover: 'secondary', track: 'bg-subtle', border: 'bg-muted' },
  },
}
```

The scrollbars are the browser's own, styled with CSS. The CSS-styled scrollbar uses `::-webkit-scrollbar` in Chromium-based browsers and Safari, and `scrollbar-color` in Firefox, which only takes the colors (no border, radius or hover color). Chromium-based browsers (Chrome, Edge, Brave, Opera) draw a scrollbar styled this way as part of the page, so the [custom cursor](cursor.md) shows over it too, the pointer over the thumb.

Visitors can turn it off in the [switcher's settings](theme-switcher.md), or you can with `scrollbar.set(false)` from `useJade()`: the module then sets `data-jade-scrollbar="off"` on `<html>` and the browser's own scrollbar comes back.

## Overlay scrollbar (optional)

Firefox draws its scrollbar outside the page, and so does every browser for an unstyled one: those ignore the CSS `cursor`, so hovering them shows the system cursor even with the [custom cursor](cursor.md) on. With `overlay: true` the scrollbars are drawn by [OverlayScrollbars](https://github.com/KingSora/OverlayScrollbars) instead, as page elements, which the custom cursor applies to (the pointer, since they can be dragged and clicked). It's off by default while it gets tried out in more sites and on phones.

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
