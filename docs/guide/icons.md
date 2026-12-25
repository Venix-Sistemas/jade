[← Jade documentation](../../README.md#documentation)

# Icons

<p align="center">
  <img alt="venixJade: icon" src="https://img.shields.io/badge/venixJade-icon-00A86B?style=for-the-badge">
  <img alt="default: on" src="https://img.shields.io/badge/default-on-2EA44F?style=for-the-badge">
  <a href="https://github.com/nuxt/icon"><img alt="uses: @nuxt/icon" src="https://img.shields.io/badge/uses-%40nuxt%2Ficon-1F6FEB?style=for-the-badge"></a>
  <a href="https://icon-sets.iconify.design/"><img alt="icons: Iconify" src="https://img.shields.io/badge/icons-Iconify-1F6FEB?style=for-the-badge"></a>
</p>

<p align="center">
  <img src="../images/readme/icons.png" alt="JadeIcon rendering an animated Iconify icon, an emoji, inline SVG and aliases" width="528">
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

- **Iconify name** — `collection:name` (e.g. `line-md:home`, `mdi:home`), rendered with `<Icon>` in CSS mode by default (lighter, but never animated); pass `mode="svg"` for a real `<svg>`, needed for animations. With `prefers-reduced-motion: reduce`, animated icons (inline SVG's SMIL ones too) are shown already drawn and still.
- **Inline SVG** — a string starting with `<svg`, rendered with `v-html`. It isn't sanitized, so only pass SVGs you control, never user input.
- **Emoji or text** — anything else.

| Option        | Type                     | Default       | Description                                        |
| ------------- | ------------------------ | ------------- | -------------------------------------------------- |
| `collections` | `string[]`               | `['line-md']` | Iconify collections bundled whole — see [below](#offline-icon-collections) |
| `aliases`     | `Record<string, string>` | `{}`          | Short names for any icon value — see [below](#aliases) |

Set `icon: false` to skip `@nuxt/icon` entirely, e.g. if your project already configures it. `<JadeIcon>` isn't registered then, and theme icons always use their emoji (`emote`), so `<JadeThemeSwitcher>` keeps working.

## Aliases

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

## Offline icon collections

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

## Theme icons

A theme's `icon` (shown by pickers such as `<JadeThemeSwitcher>`) is either a plain emoji, like `"icon": "🌙"`, or an object with up to three variants:

```json
"christmas": {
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
