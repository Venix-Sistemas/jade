[← Jade documentation](../../README.md#documentation)

# Vuetify0

[Vuetify0](https://0.vuetifyjs.com) (`@vuetify/v0`) is headless: you style its components. Turn on the integration so it uses the active theme:

```bash
pnpm add @vuetify/v0
```

```ts
export default defineNuxtConfig({
  modules: ['@venix-sistemas/jade'],
  venixJade: {
    vuetify0: true,
    legacyNames: false, // Vuetify0 uses `data-theme`
  },
})
```

- **Colors:** `--v0-primary`, `--v0-on-primary`, the other roles, `--v0-background`, `--v0-surface`, `--v0-on-surface` and `--v0-divider` point at the theme, in the module's own CSS, so there is no flash before hydration. With [semantic tokens](semantic-tokens.md) they come from the tokens (and change inside a [bold panel](semantic-tokens.md#brand-areas)); without, from the theme colors, with black or white for the `on-*`.
- **Theme state:** the color themes are registered in Vuetify0 with the same ids, and the two stay in step: `useJade()` and the switcher change Vuetify0, and `useTheme().select('natal-light')` changes Jade (theme and mode). Don't call `createThemePlugin()` yourself.
- **Cursor:** slider thumbs (`role="slider"`) show the [open and closed hands](cursor.md).

The integration is independent of the [Vuetify](vuetify.md) one.
