import MyModule from '../../../src/module'

// The module with its defaults (Venix, the seasonal themes, `requireConsent`)
// and a page that mounts the switcher: the browser tests in
// `test/browser/theme.test.ts` drive that page. `themeColorMeta` is on to
// cover the `theme-color` tag, `highContrast` the AAA tokens of `prefers-contrast: more`,
// and `lab` the color editor in the switcher.
export default defineNuxtConfig({
  modules: [
    MyModule,
  ],
  venixJade: {
    color: {
      themeColorMeta: true,
      highContrast: true,
      lab: true,
      // A project's own season, on a day the other tests don't use: it has to
      // get its button in the switcher with nothing else to set
      themes: {
        festa: { seasonal: true, dateRange: { start: '08-01', end: '08-01' }, translations: { 'en-US': 'Party' }, dark: { primary: '#FFD400', background: '#000000' }, light: { primary: '#7A5C00', background: '#FFF8D6' } },
      },
    },
  },
})
