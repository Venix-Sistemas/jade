[← Jade documentation](../../README.md#documentation)

# Vuetify

<p align="center">
  <img alt="venixJade: vuetify" src="https://img.shields.io/badge/venixJade-vuetify-00A86B?style=for-the-badge">
  <img alt="default: off" src="https://img.shields.io/badge/default-off-6E7781?style=for-the-badge">
  <a href="https://nuxt.vuetifyjs.com"><img alt="requires: vuetify-nuxt-module" src="https://img.shields.io/badge/requires-vuetify--nuxt--module-1F6FEB?style=for-the-badge"></a>
</p>

With [`vuetify-nuxt-module`](https://nuxt.vuetifyjs.com) installed, `vuetify: true` registers every color theme with Vuetify and keeps its active theme in sync — no hand-written `theme.themes` mapping:

```typescript
export default defineNuxtConfig({
  modules: [
    '@venix-sistemas/jade', // must come before the Vuetify module
    'vuetify-nuxt-module',
  ],
  venixJade: {
    vuetify: true,
  },
})
```

- **Order matters:** the themes are registered through Vuetify's [`vuetify:registerModule`](https://nuxt.vuetifyjs.com/guide/advanced/layers-and-hooks.html) hook, which only sees modules listed before Vuetify.
- **Real colors:** Vuetify computes contrast and `on-*` colors in JavaScript, so it receives the actual hex values, not `var(...)`. `background2` also fills Vuetify's `surface` slot (cards, toolbars, …).
- **Text on colors:** every theme gives Vuetify an `on-*` for each brand and status color it sets (`on-primary`, `on-success`, `on-warning`…): black or white, whichever reads better, so a filled `v-btn`, `v-chip` or `v-alert` is legible. Left to itself, Vuetify puts white on a bright orange (2.4:1).
- **Contrast after the fading:** Vuetify fades labels, hints, icons, placeholders, field outlines and `variant="plain"` with `opacity`, after the colors were chosen. Each theme gets the lowest opacities that keep text at 4.5:1 and field outlines at 3:1 (`medium-emphasis-opacity`, never below Vuetify's own), and a small stylesheet covers what Vuetify has no variable for. Over a brand or status fill (`bg-primary`…) nothing is faded. Disabled elements stay as Vuetify draws them.
- **Colors as text:** on `v-btn` (so also `v-tab`), `v-chip`, `v-alert`, `v-card`, `v-list-item`, `v-avatar` and `v-snackbar` with `variant="tonal"`, `outlined`, `text` or `plain`, and on a `v-icon`, a `color` too light or too dark to read is moved in lightness, same hue, until it reaches 4.5:1. Filled ones keep the color as it is, as does `color` anywhere else (a progress bar or a slider, which paint with it, included). This holds with UnoCSS on the page too, whose `text-success` would otherwise win over Vuetify 4's layers (turn off the reset of `presetWind4` there, `preflights: { reset: false }`: it undoes Vuetify's own styles). To give one of these components another text color, use `!` (`!text-white`, `!jade-text`): a single class doesn't win over it. Disabled ones keep the color they had.
- **Form errors:** the messages, labels and icons of a field, checkbox, radio, switch or slider in error, the text of a stepper's step and the time picker's fields get the same readable shade of `error` (a slightly stronger one on `filled` and `solo-filled` fields, whose background changes with the focus, and on the time picker's). A step in error is also not faded. Outlines, the switch, the slider's track and the step's circle keep the theme's `error`; an icon with a `color` of its own keeps it, and disabled fields stay as Vuetify draws them.
- **Semantic tokens**: a theme you set `tokens: true` on (or every theme, with `experimental`) also gives Vuetify `surface` from `bg-subtle` (unless the theme sets `background2`), and `on-surface` and `on-background` from `text`. The built-in themes carry tokens of their own, but in 1.x their surfaces stay out of Vuetify. See [Semantic tokens](semantic-tokens.md).
- **Your values win:** anything you set in `vuetify.vuetifyOptions.theme.themes` is merged per color on top of the generated themes.
- **Always in sync:** a small runtime plugin starts Vuetify on the same theme the page gets (so the first paint is right, with or without SSR) and applies every later switch with `theme.change()`, inside the same View Transition as the rest of the page.
- **No flash in SPA mode** (`ssr: false`): Vuetify's theme stylesheet only reaches the DOM after the first render there, so the plugin writes a temporary copy into `<head>` before mount and removes it once Vuetify's own arrives.

**Known limit.** With SSR, the server doesn't know the visitor's system color scheme. When the theme is automatic (`defaultColor: 'system'`, or a theme name, whose mode follows the system) and the visitor has no saved cookie (always the case before consent, with `requireConsent` on), the server renders Vuetify with the dark theme. The page's own colors are corrected before the first paint, but Vuetify's components keep the dark colors until the page hydrates, so a visitor with a light system can see a short flash. With the default `defaultColor: 'dark'`, or once a visitor has saved a choice, the server already has the right theme and there is nothing to see.

It's opt-in because it adds a runtime plugin, and it does nothing if `vuetify-nuxt-module` isn't installed. Tested with Vuetify `^4.2.1` and `vuetify-nuxt-module@1.0.0-rc.6`; that module is still pre-1.0, so its hooks may change.
