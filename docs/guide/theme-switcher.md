[← Jade documentation](../../README.md#documentation)

# Theme switcher

<p align="center">
  <img alt="component: &lt;JadeThemeSwitcher&gt;" src="https://img.shields.io/badge/component-%3CJadeThemeSwitcher%3E-00A86B?style=for-the-badge">
  <img alt="UI kit: none needed" src="https://img.shields.io/badge/UI_kit-none_needed-2EA44F?style=for-the-badge">
</p>

`<JadeThemeSwitcher>` is an auto-imported dropdown with a **Mode** section (Automatic, Dark, Light) and a **Theme** section: a single list with Automatic, Venix and Neutral, followed by the themes your project adds itself. Below it, the [seasonal themes](seasonal-themes.md) are a row of buttons, each icon in its color on a faint tint of it, and the [accessibility themes](accessibility-themes.md) are on a screen of their own, opened from the bottom of the menu. It has no dependency on Vuetify or any other UI kit:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="../images/readme/switcher-light.png">
    <img src="../images/readme/switcher-dark.png" alt="JadeThemeSwitcher open next to the page: the theme lab's pencil and the settings gear, then the Mode and Theme sections (each theme name in its color), the row of seasonal themes and the way to the accessibility ones" width="800">
  </picture>
</p>

```vue
<template>
  <JadeThemeSwitcher label="Website color" />
</template>
```

Visitors can pick a theme and a mode, and turn the custom scrollbar, cursor and font off. To build your own controls instead, use [`useJade()`](use-jade.md).

## Props, events and settings

It takes these props:

| Prop        | Type      | Default                 | Description                                         |
| ----------- | --------- | ----------------------- | --------------------------------------------------- |
| `label`     | `string`  | translated, per locale  | Accessible label for the button and the menu        |
| `showLabel` | `boolean` | `false`                 | Show the theme and mode names next to the icon      |
| `hideConsent` | `boolean` | `false`               | Leave "Save changes" and the save reminder out, when your own cookie banner already asks |
| `buttonColors` | `{ light?, dark? }` | black, white and grays | Colors of the button that opens the menu — see [Button colors](#button-colors) |
| `exportConfig` | `boolean` | `false` | With [`color.lab`](theme-lab.md): the editor also offers "Copy configuration" |

<a id="button-colors"></a>**Button colors.** By default the button is white with a dark icon in light mode, and the other way around in dark mode. `buttonColors` changes it, per mode; each takes `background`, `icon` (the icon and the label), `border` (a soft gray when left out) and `hover` (the fill under the pointer or keyboard focus, and while the menu is open; `background` when left out), as any CSS color:

```vue
<JadeThemeSwitcher
  :button-colors="{
    light: { background: '#0B6E8A', icon: '#FFFFFF', border: '#0B6E8A', hover: '#095A71' },
    dark: { background: '#0E1E26', icon: '#4FC3D9', border: '#2A4A57' },
  }"
/>
```

Only the button changes: the menu stays neutral. A mode or a color you leave out keeps the standard one. The contrast of the colors you pick is yours to check (3:1 or more between the icon and the background, 4.5:1 with `showLabel`). Colored icons, such as emoji, keep their own colors.

<a id="no-background"></a>**On a header whose buttons have no background**, take the button's off too. `currentColor` gives its icon the color of the text around it, like its neighbors:

```vue
<script setup lang="ts">
const bare = {
  background: 'transparent',
  border: 'transparent',
  icon: 'currentColor',
  hover: 'rgb(127 127 127 / 0.25)',
}
</script>

<template>
  <JadeThemeSwitcher :button-colors="{ light: bare, dark: bare }" />
</template>
```

The icon is then as legible as the header's own text, so check that text on every theme you offer. If the header sits over a photo or a video, keep the standard button: its background is what makes it legible there. The menu doesn't change, and with Windows contrast themes the button gets its background back.

And emits one event:

| Event            | When                                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------ |
| `consent-needed` | The visitor's first change on this visit that won't be remembered (no consent yet, with `color.requireConsent`) |

With your own cookie banner, use it to bring the banner up at the moment it matters:

```vue
<JadeThemeSwitcher hide-consent @consent-needed="openCookieBanner()" />
```

The gear next to the title opens the **settings**, a few switches for the visitor:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="../images/readme/switcher-settings-light.png">
    <img src="../images/readme/switcher-settings-dark.png" alt="JadeThemeSwitcher settings: Save changes, Custom scrollbar, Custom cursor and Custom font switches" width="800">
  </picture>
</p>

- **Save changes** — whether their choices are remembered on the next visit: it grants or revokes [cookie consent](saving-preferences.md) (`persistence.grant()`/`revoke()`). Shown only while `color.requireConsent` is on, and not with `hideConsent`.
- **Custom scrollbar**, **Custom cursor** and **Custom font** — turn the module's [scrollbar](scrollbar.md), [cursor](cursor.md) or [custom fonts](typography.md) off and back on (`scrollbar.set()`/`cursor.set()`/`font.set()`). Each shown only when the project has it on (for the font: `typography` with at least one `customFonts` entry).

Without any of them, the gear isn't shown. At the bottom, in small faint print, the settings credit the module with a link to its repository.

Since "Save changes" is easy to miss, a change that won't be remembered (a theme, a mode or one of the switches, without consent yet) opens a small reminder at the bottom of the menu: **Remember your choices? · Uses cookies**, with **Save** and **×** (not now). **Save** grants consent right there (`persistence.grant()`) and briefly confirms; **×** hides the reminder for the rest of the visit. Nothing is stored for "not now" (that would itself need consent), so it can come back on the next visit after another change. It never shows with `hideConsent`, once consent is recorded, or after the visitor revoked it on this visit.

- **Clear about what it does:** the button's name shows as a tooltip, and is what screen readers say. With `showLabel` it includes the text on the button, so voice control finds it. While the menu is open the button is darker (lighter in dark mode), with a stronger outline.
- **Accessible:** arrow keys, Home/End and Esc navigate the menu, focus returns to the button on close, and each change is announced to screen readers.
- **Always legible:** the button and the menu are black, white and grays, never the theme's colors, so a visitor can always get out of a theme that is hard to read. The only thing they follow is the light or dark mode, and their text reaches WCAG AA (4.5:1) in both. The button's own outline is soft, so it doesn't stand out on your site, and stronger when the system asks for more contrast (`prefers-contrast: more`). The button's colors can be changed on purpose, with [`buttonColors`](#button-colors).
- **Windows contrast themes:** with `forced-colors` on, the button, the menu and the color editor use only the system's own text and background colors, `buttonColors` included, so the switches and what is selected stay visible.
- **A preview of each theme:** each theme's name and icon are in its `primary`, in the mode in effect, toned when needed to stay at AA on the menu. The seasonal buttons also have a faint tint of it behind the icon. Everything else stays neutral.
- **Seasons at a glance:** each seasonal theme, your project's own too, has a button in a row on the main screen: with its icon in its color (the first letter of its name, without an icon). One click picks it. The row wraps when they don't fit on one line. Under it, the seasonal theme in use, or else the one in season, is named with its dates (e.g. `01/10 a 31/10` in Portuguese, `10/01 – 10/31` in English): the running occurrence, or the next one once this year's is over, so themes relative to Easter show the right year's dates. Every button's name and dates are also its tooltip and what screen readers say.
- **Lively:** animated icons (e.g. `line-md`) replay on every switch (they stay still with `prefers-reduced-motion: reduce`), and the button fades in on mount. The button shows the mode's icon on the base theme, and the theme's own icon when a seasonal or other theme is in effect.
- **Quick:** picking a mode or a theme keeps the menu open, so both can be set in one go; it closes on the button, a click or tap outside, or Esc.
- **Fits on phones:** the menu always stays on screen: it opens upward when there's more room above the button, shifts sideways near an edge, and scrolls inside itself when it's taller than the space left (refitted when the screen rotates). On touch screens its targets are bigger (the button is 44 px, from 38 px, unless your CSS gives it a `width` and `height`), hover highlights are off, and the custom cursor's switch is hidden, since there's no cursor to show.

It ships with minimal CSS of its own. To restyle it, target `.jade-theme-switcher`, `.jade-theme-switcher__trigger`, `.jade-theme-switcher__menu`, `.jade-theme-switcher__subheading`, `.jade-theme-switcher__item` (`--mode` for the mode buttons, `--toggle` for the settings), `.jade-theme-switcher__season` (the seasonal buttons), `.jade-theme-switcher__icon-button` (the gear and back buttons), `.jade-theme-switcher__prompt` (the save reminder) and `.jade-theme-switcher__switch` (see [`JadeThemeSwitcher.vue`](../../src/runtime/components/JadeThemeSwitcher.vue)).
