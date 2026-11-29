[← Jade documentation](../../README.md#documentation)

# Names and compatibility

Everything Jade puts on a page is under its own `jade` name, so it doesn't collide with other packages: Vuetify0 owns `data-theme`, Tailwind 4 uses `--color-*`, and a `dark` class means something else to UnoCSS and Tailwind. The names up to 1.5 **still work**: they are written and registered next to the new ones while `legacyNames` is on (the default), and they are removed in 2.0.0.

| Up to 1.5 | Now |
| --- | --- |
| `venixTheme` (config key) | `venixJade` |
| `<html data-theme="natal">` | `<html data-jade-theme="natal">` |
| the class `natal` on `<html>` | `jade-theme-natal` |
| `--color-primary`, `--color-background`… | `--jade-primary`, `--jade-background`… |
| `--cursor-pointer`… | `--jade-cursor-pointer`… |
| `--font-family-base`, `--font-size-base` | `--jade-font-family`, `--jade-font-size` |
| `data-venix-scrollbar`, `-cursor`, `-font`, `-scroll` | `data-jade-scrollbar`, `-cursor`, `-font`, `-scroll` |
| `/fonts/…`, `/images/ui/cursor/…` | `/_jade/fonts/…`, `/_jade/images/ui/cursor/…` |
| `useVenixTheme()`, `useVenixIcon()` | `useJade()`, `useJadeIcon()` |
| `<VenixThemeSwitcher>`, `<VenixIcon>` | `<JadeThemeSwitcher>`, `<JadeIcon>` |
| `venixUnoPreset()` | `jadeUnoPreset()` |

**On a new project, turn the old ones off:**

```ts
venixJade: {
  legacyNames: false,
}
```

The cookies (`venix-theme-preference`, `venix-theme-mode`…) and the consent key keep their names, so no visitor loses a saved theme. `venixUnoPreset` is a separate import, available until 2.0 whatever the option says.

> [!NOTE]
> With `legacyNames` on, the old variables are aliases of the new ones (`--color-primary: var(--jade-primary)`): override the `--jade-*` name and both change. CSS of yours that *sets* an old name no longer reaches the module.
