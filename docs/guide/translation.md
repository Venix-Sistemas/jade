[← Jade documentation](../../README.md#documentation)

# Translation

<p align="center">
  <img alt="venixJade: translation" src="https://img.shields.io/badge/venixJade-translation-00A86B?style=for-the-badge">
  <img alt="default: on" src="https://img.shields.io/badge/default-on-2EA44F?style=for-the-badge">
  <a href="https://i18n.nuxtjs.org"><img alt="works with: @nuxtjs/i18n" src="https://img.shields.io/badge/works_with-%40nuxtjs%2Fi18n-1F6FEB?style=for-the-badge"></a>
</p>

Detects the user's locale to translate the theme names (each theme's `translations`), `<JadeThemeSwitcher>`'s own strings and, optionally, your own strings.

The built-in names and strings come in Brazilian Portuguese, English, Spanish, French, German, Italian, Japanese, Korean and Simplified Chinese. A theme of your own shows its `en-US` name (or `defaultLocale`'s) in a language it has no translation for.

| Option           | Type      | Default             | Description                                              |
| ---------------- | --------- | ------------------- | -------------------------------------------------------- |
| `locale`         | `string`  | —                   | Force a locale, skipping detection                       |
| `defaultLocale`  | `string`  | `'en-US'`           | Fallback when no locale can be detected                  |
| `cookieSync`     | `string`  | `'i18n_redirected'` | Cookie the locale is read from (and written by `locale.set()`) |
| `manageHtmlLang` | `boolean` | `false`             | Keep `<html lang>` in sync — see [below](#integrating-with-a-routing-based-i18n-module-eg-nuxtjsi18n) |

The locale is detected in this order:

1. `translation.locale`, if set (skips every other step)
2. The locale cookie (`translation.cookieSync`)
3. The URL's locale prefix (e.g. `/en/...`), if a theme has a translation for it. Only a whole segment that is a language code counts: `/it` or `/pt-br`, not `/it-services`
4. The `Accept-Language` header (SSR) or `navigator.language` (client)
5. `translation.defaultLocale`

A prerendered page is built with no visitor to detect a locale from, so it comes in the URL's or `defaultLocale`'s, and the browser detects it again once the page loads. To keep it in the page's own language instead, call `locale.set()` with it.

With `translation: false`, detection is off: theme names and the switcher's strings always use `defaultLocale`, and `locale.set()` never writes the cookie. When it's on, `locale.set()` only writes the cookie after [cookie consent](saving-preferences.md), unless `color.requireConsent` is `false`.

## Using your own translations

`locale.translate()` applies the same matching and fallbacks to your own strings:

```ts
const { locale } = useJade()

locale.translate({ 'en-US': 'Hello', 'pt-BR': 'Olá' }, 'Hello') // second argument: fallback
```

## Integrating with a routing-based i18n module (e.g. `@nuxtjs/i18n`)

`translation.cookieSync` defaults to `'i18n_redirected'`, the same cookie `@nuxtjs/i18n` uses, so theme names follow your app's locale with no extra setup. If you renamed the cookie on either side, point `cookieSync` at the same name.

`<html lang>` isn't touched by default. If your app has **no** routing i18n module, turn on `manageHtmlLang` so `lang` reflects the resolved locale (WCAG 3.1.1 — screen readers pronounce the theme names correctly):

```ts
venixJade: {
  translation: {
    manageHtmlLang: true,
  },
}
```

Keep it off with `@nuxtjs/i18n` or similar: that module follows the current route and should own `lang`, while this module's detection can briefly disagree with it (e.g. right after navigating to a localized route) and the two would fight over the attribute.
