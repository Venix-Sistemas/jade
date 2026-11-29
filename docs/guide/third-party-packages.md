[← Jade documentation](../../README.md#documentation)

# Third-party packages

Colors, typography, scrollbar, cursor, translation and the switcher are Jade's own code, with no package behind them (the overlay scrollbar and the build-time color engine of the semantic tokens aside). These come from third parties:

| Package | Used for | How it's included | License |
| ------- | -------- | ----------------- | ------- |
| [`@adobe/leonardo-contrast-colors`](https://github.com/adobe/leonardo) | Generates the 12-step color scales behind the [semantic tokens](semantic-tokens.md), at build time, and in the browser only with the [theme lab](theme-lab.md) | Installed with Jade | Apache 2.0 |
| [`@nuxt/icon`](https://github.com/nuxt/icon) | Renders Iconify icons for `<Icon>` and `<JadeIcon>` ([Icons](icons.md)) | Installed with Jade; skipped with `icon: false` | MIT |
| [`@iconify/utils`](https://github.com/iconify/iconify) | Picks the icons to bundle offline ([Offline icon collections](icons.md#offline-icon-collections)) | Installed with Jade | MIT |
| [`@iconify-json/line-md`](https://github.com/cyberalien/line-md) | Animated Material Line Icons, by Vjacheslav Trushkin | Installed with Jade, bundled by default | MIT |
| [`@iconify-json/mdi`](https://github.com/Templarian/MaterialDesign) | Material Design Icons, by Pictogrammers, used by the built-in themes | Installed with Jade, only the icons used are bundled | Apache 2.0 |
| [Iceberg](https://fonts.google.com/specimen/Iceberg) | The module's default custom font ([Typography](typography.md)) | Shipped in the package | SIL OFL 1.1 |
| [OverlayScrollbars](https://github.com/KingSora/OverlayScrollbars) | Scrollbars the custom cursor shows over ([Overlay scrollbar](scrollbar.md#overlay-scrollbar-optional)) | Optional, installed by you | MIT |
| [UnoCSS](https://unocss.dev) | Theme colors as utilities ([UnoCSS preset](unocss.md)) | Optional, installed by you | MIT |
| [Vuetify](https://vuetifyjs.com) + [`vuetify-nuxt-module`](https://nuxt.vuetifyjs.com) | Theme sync with Vuetify ([Vuetify](vuetify.md)) | Optional, installed by you | MIT |
| [`nuxt-security`](https://nuxt-security.vercel.app) | Nonce for the theme script under a strict CSP ([Content-Security-Policy](content-security-policy.md)) | Optional, installed by you | MIT |
| [Vuetify0](https://0.vuetifyjs.com) (`@vuetify/v0`) | Theme sync with Vuetify0 ([Vuetify0](vuetify0.md)) | Optional, installed by you | MIT |
| [Playwright](https://playwright.dev) (`playwright` or `playwright-core`) | The screen check of [`venix-jade audit`](color-audit.md) | Optional, installed by you | Apache 2.0 |
| [`@nuxtjs/i18n`](https://i18n.nuxtjs.org) | Shares its locale cookie with [Translation](translation.md) | Optional, installed by you | MIT |
