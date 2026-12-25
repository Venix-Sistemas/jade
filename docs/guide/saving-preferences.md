[← Jade documentation](../../README.md#documentation)

# Saving preferences (cookie consent)

<p align="center">
  <img alt="venixJade: color.requireConsent" src="https://img.shields.io/badge/venixJade-color.requireConsent-00A86B?style=for-the-badge">
  <img alt="default: waits for consent" src="https://img.shields.io/badge/default-waits_for_consent-2EA44F?style=for-the-badge">
</p>

These cookies remember the visitor's choices between visits, for a year:

| Cookie                   | Stores                                                                                                  |
| ------------------------ | ------------------------------------------------------------------------------------------------------- |
| `venix-theme-preference` | The theme the visitor picked (`'system'`, `'venix'`, a custom theme…); not written until they pick one |
| `venix-theme-mode`       | The chosen mode (`'system'`, `'light'`, `'dark'`)                                                        |
| `venix-theme-resolved`   | The variant last applied (e.g. `'christmas-light'`) — lets SSR guess light or dark when the mode is `'system'` |
| `venix-scrollbar`, `venix-cursor`, `venix-font` | `'off'` when the visitor turned the custom scrollbar, cursor or font off, `'on'` otherwise |
| `jade-theme-custom` | The visitor's choices in the [theme lab](theme-lab.md), with `color.lab` |

The theme itself is always recomputed from the first two (with `'system'`, by today's date and the OS color scheme), so a saved seasonal theme never outlives its season.

Open pages follow these cookies live: a choice saved in another tab, or by another site on the same host using this module (cookies are shared by host, not by port — e.g. two apps on `localhost`, or subdomains sharing a cookie domain), is applied without a reload. Browsers with the [Cookie Store API](https://developer.mozilla.org/docs/Web/API/Cookie_Store_API) apply it right away; the others when the page is focused again. A page only follows them while it can save its own choices (see consent below).

Choices saved before theme and mode were separate (e.g. a theme cookie of `'dark'`) are read as the equivalent theme and mode, so users keep their theme.

By default, none of them is written without consent. Switching themes always works; without consent it just isn't remembered on the next visit. In development, the first unsaved theme change logs a `[jade]` warning in the console, so a missing consent setup doesn't go unnoticed.

Consent is read from `localStorage['venix-cookie-consent']`, a JSON object with a `functionality: boolean` field — the "functional cookies" category most consent banners already use. The module never writes this key by itself. For a minimal banner, use the built-in helpers:

```vue
<script setup lang="ts">
const { persistence } = useJade()
</script>

<template>
  <p>Cookies: {{ persistence.hasConsent.value ? 'allowed' : 'not allowed' }}</p>
  <button @click="persistence.grant()">Allow cookies</button>
  <button @click="persistence.revoke()">Revoke cookies</button>
</template>
```

- `persistence.required` — `color.requireConsent`: whether anything waits for consent at all.
- `persistence.hasConsent` — reactive `Ref<boolean>`, shared app-wide.
- `persistence.grant()` — records consent and saves the current theme to the cookies right away.
- `persistence.revoke()` — records the refusal and deletes the theme cookies right away.
- `persistence.enable()` / `persistence.disable()` — lower-level: write or delete the cookies directly (`enable()` still does nothing without consent).

If you already have a consent banner or CMP, have it write the same key and then dispatch `venix-cookie-preferences-updated` on `window`, so the module re-syncs immediately:

```ts
localStorage.setItem('venix-cookie-consent', JSON.stringify({ functionality: true }))
window.dispatchEvent(new Event('venix-cookie-preferences-updated'))
```

For apps without a consent banner — e.g. an internal tool — turn the requirement off, and the theme is always saved:

```typescript
venixJade: {
  color: {
    requireConsent: false,
  },
}
```

Consent is then ignored for the theme cookies and for the locale cookie written by `locale.set()` (see [Translation](translation.md)): `persistence.revoke()` no longer deletes them. Whether that's acceptable is a decision for each app.
