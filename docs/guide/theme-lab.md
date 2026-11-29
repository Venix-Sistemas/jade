[← Jade documentation](../../README.md#documentation)

# Theme lab (experimental)

With `color.lab: true`, [`<JadeThemeSwitcher>`](theme-switcher.md) gets a pencil next to its title. It opens a drawer on the right side of the screen (on a phone, leaving a strip of the page in sight) where the visitor changes the theme in effect, per mode. It stays open while they look around the page, until closed (× or Esc):

```ts
venixJade: { color: { lab: true } }
```

```vue
<JadeThemeSwitcher />
<!-- For who builds the site: also "Copy configuration" -->
<JadeThemeSwitcher export-config />
```

- **Light and dark:** each is edited on its own; picking one in the panel switches the site to it.
- **What changes:** brand areas on or off (`surfaces: 'bold'`), gray, soft or vivid neutrals, standard or soft card outlines, the [page background](semantic-tokens.md#background-tone), a neutral, faint, discreet or strong [side menu](semantic-tokens.md#side-menu) (the [semantic tokens](semantic-tokens.md), turned on for a customized variant), and every color of the theme: brand, status and backgrounds. The drawer also switches the theme.
- **Legible by construction:** the backgrounds stay light on a light variant and dark on a dark one. A color that would make some text or outline fall below `color.contrast`, or leave a brand or status color under 3:1 on the background, is swapped for the closest tone of the same hue that doesn't, and the panel says which; a style choice that would do it is refused. The switcher and the panel keep their neutral grays, so there is always a way back (**Reset**).
- **Saved like the theme:** in the `jade-theme-custom` cookie, under the same consent rule (`color.requireConsent`); without consent the choices last for the visit. The CSS is also kept in `localStorage`, and an inline script puts it back before the page is painted.
- **Weight:** the color engine (about 42 kB gzipped) goes to the browser only when it is needed: on a change, or to rebuild the CSS after a new deploy.
- **Vuetify and Vuetify0:** their components follow the choices, through their CSS variables. What is read in JavaScript (Vuetify's `useTheme().current`) keeps the project's colors.
- **Not covered yet:** the drawn cursors, `theme-color` and `useJade().tokens` keep the project's colors.
