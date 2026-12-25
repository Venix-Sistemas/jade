[← Jade documentation](../../README.md#documentation)

# `useJade()`

<p align="center">
  <img alt="composable: useJade()" src="https://img.shields.io/badge/composable-useJade()-00A86B?style=for-the-badge">
  <img alt="auto-imported: yes" src="https://img.shields.io/badge/auto--imported-yes-2EA44F?style=for-the-badge">
</p>

The auto-imported `useJade()` composable gives access to the theme. It isn't called `useTheme` to avoid colliding with UI libraries (like Vuetify) that auto-import a composable with that name.

The **theme** (Venix, Carnival, Christmas…) and the **mode** (light or dark) are chosen independently; the applied colors are the theme's variant for that mode. Either can be `'system'`: an automatic theme follows the calendar ([seasonal themes](seasonal-themes.md)), an automatic mode follows the OS.

```vue
<template>
  <button @click="mode.set('dark')">Dark</button>
  <button @click="mode.set('light')">Light</button>
  <button @click="theme.set('christmas')">Christmas</button>
</template>

<script setup lang="ts">
const { theme, mode } = useJade()
</script>
```

It returns:

- `theme` — the theme choice:
  - `preference`: the chosen theme (`'system'`, `'venix'`, `'carnival'`…)
  - `value`: the variant actually applied, as in `data-jade-theme` (e.g. `'christmas-light'`, or `'dark'` for Venix in dark mode)
  - `data`: the chosen theme's `{ value, name, icon }`
  - `set(name)`: picks a theme, keeping the mode
  - `toggle(name?)`: kept for compatibility — without a name switches the mode; `'dark'`/`'light'` select Venix in that mode; `'system'` makes both theme and mode automatic
  - `isSeasonalActive`, `activeSeasonalTheme`: whether a [seasonal theme](seasonal-themes.md) is currently in effect, and which one
  - `shouldApplyColors`, `colors`: whether the module applies colors, and the resolved color config
- `themes` — every selectable theme as `{ value, name, icon, custom, seasonal, accessibility }`, ready to render a picker (see [Theme icons](icons.md#theme-icons)); `custom` is `true` for themes your project added in `color.themes`, `seasonal` and `accessibility` for the themes of those two kinds.
- `mode` — the mode choice: `preference` (`'system'`, `'light'`, `'dark'`), `value` (the mode applied, `'light'` or `'dark'`), `data`, `set(mode)` and `toggle()`.
- `modes` — the three mode options with names and icons, ready to render.
- `tokens` — the [semantic tokens](semantic-tokens.md) of every theme, and the tokens of the [fixed colors](colors.md#fixed-colors) of every variant: `all` (every variant's tokens by `data-jade-theme` id), `current` (a computed with the applied theme's tokens; `undefined` with the colors off, or when the build [left the values out](semantic-tokens.md#where-the-tokens-show-up)) and `cssVar('text-primary')`, which returns `'var(--jade-text-primary)'`.
- `fixed` — the [fixed colors](colors.md#fixed-colors) (`color.fixed`, experimental) exactly as given, by name: `fixed['rarity-rare']` is `'#60CDFF'` on every theme. For what CSS can't paint, such as a canvas; their tokens placed for the theme in effect (`text-fixed-rarity-rare`…) are in `tokens`, next to the theme's own.
- `scrollbar` / `cursor` / `font` — the visitor's switch for the custom [scrollbar](scrollbar.md), [cursor](cursor.md) and [font](typography.md): `available` (the project has it on), `enabled` (a `Ref<boolean>`, `true` unless the visitor turned it off) and `set(enabled)`.
- `locale` — `current`, `set()` and `translate()` (see [Translation](translation.md)).
- `persistence` — cookie consent controls (see [Saving preferences](saving-preferences.md)).

**Typed names.** The module writes your project's theme names and variant ids to `.nuxt/types/jade-theme.d.ts`, so `theme.set('')` and `theme.toggle('')` autocomplete the themes you really have (the built-in ones and your own), and `tokens.cssVar('')` the token names (`'fill-warning'`, `'text-error-strong'`…). The types stay open to any string, so a name built at runtime compiles; in development, `theme.set()` and `theme.toggle()` log a `[jade]` warning when a name matches no theme, instead of silently doing nothing. The fixed colors' names are typed too: `fixed['']` and `tokens.cssVar('')` offer `'rarity-rare'` and `'text-fixed-rarity-rare'`. `ThemeName`, `ThemeOrVariantName`, `TokenName`, `FixedColorName` and `FixedTokenName` are exported from `@venix-sistemas/jade` if you need the types.

The state is shared app-wide (via Nuxt's `useState`): every component calling `useJade()` reads and writes the same theme, so they never go out of sync.
