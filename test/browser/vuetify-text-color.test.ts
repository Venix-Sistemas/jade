import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { chromium } from 'playwright-core'
import type { Browser } from 'playwright-core'
import { customizeTheme } from '../../src/setup/customize-theme'
import { generateThemeVars } from '../../src/shared/css/colors'
import { generateVuetifyEmphasisCss } from '../../src/shared/css/vuetify-emphasis'
import { TOKEN_ROLES } from '../../src/shared/token-names'
import type { ThemeColors } from '../../src/shared/types'
import { jadeUnoPreset } from '../../src/shared/unocss-preset'
import { contrastRatio } from '../../src/shared/utils/contrast'
import { loadTheme } from '../../src/shared/utils/load'
import { buildVuetifyThemes } from '../../src/shared/vuetify'

/**
 * Which color wins on a Vuetify component, with every stylesheet that sets it
 * on the page: Vuetify's, UnoCSS's (`presetWind4` and Jade's preset) and
 * Jade's. The components are rendered by the playground's Vuetify, the only
 * place that has it and UnoCSS installed.
 */

const playground = createRequire(new URL('../../playground/package.json', import.meta.url))
const fromPlayground = (id: string) => import(pathToFileURL(playground.resolve(id)).href)

const COMPONENTS = ['btn', 'chip', 'alert', 'card', 'list-item', 'avatar', 'snackbar']
const VARIANTS = ['tonal', 'outlined', 'text', 'plain']
/** `apagado-dark` is a project's dark theme: on the Venix one every color reads already, so nothing there would change. */
const MODES = ['light', 'dark', 'apagado-dark'] as const

type Colors = Record<string, string>
interface Sheets { emphasis?: boolean, uno?: 'before' | 'after' | 'reset' | false, vuetify?: 3 | 4 }

const theme = customizeTheme(loadTheme(), {
  color: {
    themes: {
      apagado: {
        tokens: true,
        dark: { primary: '#7A1F1F', secondary: '#7A4A00', accent: '#1F3F8A', error: '#8E0000', info: '#0D4F8B', success: '#1B5E20', warning: '#6B5300', background: '#0C0C0C', background2: '#191919' },
      },
    },
  },
})
const themes = buildVuetifyThemes(theme.colors)

let browser: Browser
let unoCss = ''
let unoReset = ''
let vuetifyCss = ''
const markup: Colors = {}
const themeCss: Colors = {}

beforeAll(async () => {
  const vuetifyEntry = playground.resolve('vuetify/dist/vuetify.esm.js')
  const requireVuetify = createRequire(vuetifyEntry)
  const { createSSRApp, h } = await import(pathToFileURL(requireVuetify.resolve('vue')).href)
  const { renderToString } = await import(pathToFileURL(requireVuetify.resolve('vue/server-renderer')).href)
  const { createVuetify, components: c } = await import(pathToFileURL(vuetifyEntry).href)
  vuetifyCss = readFileSync(playground.resolve('vuetify/dist/vuetify.css'), 'utf8')

  for (const mode of MODES) {
    const vuetify = createVuetify({ ssr: true, theme: { defaultTheme: mode, themes } })
    themeCss[mode] = vuetify.theme.styles.value

    const colored = (id: string, component: unknown, props: object, children?: () => unknown) => h(component, { 'data-id': id, ...props }, children ?? (() => 'x'))
    const samples = () => TOKEN_ROLES.flatMap(color => [
      ...VARIANTS.flatMap(variant => [
        colored(`btn/${variant}/${color}`, c.VBtn, { color, variant }),
        colored(`chip/${variant}/${color}`, c.VChip, { color, variant }),
        colored(`alert/${variant}/${color}`, c.VAlert, { color, variant }),
        colored(`card/${variant}/${color}`, c.VCard, { color, variant }),
        colored(`list-item/${variant}/${color}`, c.VListItem, { color, variant, active: true }),
        colored(`avatar/${variant}/${color}`, c.VAvatar, { color, variant }),
        // Vuetify teleports it on the client only: its wrapper, as VSnackbar writes it
        h('div', { 'data-id': `snackbar/${variant}/${color}`, 'class': `v-snackbar__wrapper v-theme--${mode} text-${color} v-snackbar--variant-${variant}` }, 'x'),
        colored(`disabled-btn/${variant}/${color}`, c.VBtn, { color, variant, disabled: true }),
        colored(`disabled-chip/${variant}/${color}`, c.VChip, { color, variant, disabled: true }),
        colored(`disabled-card/${variant}/${color}`, c.VCard, { color, variant, disabled: true }),
        colored(`disabled-list-item/${variant}/${color}`, c.VListItem, { color, variant, active: true, disabled: true }),
      ]),
      colored(`icon/${color}`, c.VIcon, { color, icon: 'mdi-check' }),
      h('span', { 'data-id': `plain-span/${color}`, 'class': `text-${color}` }, 'x'),
      colored(`filled-btn/${color}`, c.VBtn, { color, variant: 'flat' }),
      colored(`filled-chip/${color}`, c.VChip, { color, variant: 'flat' }),
      colored(`filled-alert/${color}`, c.VAlert, { color, variant: 'flat' }, () => colored(`icon-on-fill/${color}`, c.VIcon, { color, icon: 'mdi-check' })),
    ])
    const app = createSSRApp({ render: () => h('div', { class: `v-theme--${mode}` }, h(c.VDefaultsProvider, null, samples)) })
    app.use(vuetify)
    markup[mode] = await renderToString(app)
  }

  // What a project's own `text-<role>` somewhere in its source makes UnoCSS write
  const { createGenerator, presetWind4 } = await fromPlayground('unocss')
  // (without the reset, which a project with Vuetify turns off: unlayered, it undoes the components)
  const uno = await createGenerator({ presets: [presetWind4({ preflights: { reset: false } }), jadeUnoPreset()] })
  unoCss = (await uno.generate(TOKEN_ROLES.map(role => `text-${role} bg-${role}`).join(' '))).css

  unoReset = (await (await createGenerator({ presets: [presetWind4()] })).generate('')).css

  browser = await chromium.launch({ channel: process.env.CI ? undefined : 'msedge' })
})

afterAll(() => browser?.close())

/** Vuetify 3 has the same rule with `!important` and, by default, no layers. */
const asVuetify3 = (css: string) => css.replace(/(\.text-[\w-]+ \{\s*color: [^;]+);/g, '$1 !important;')

/** The computed `color` of every sample, by its id, as `#RRGGBB`. */
async function colorsOf(mode: typeof MODES[number], { emphasis = true, uno = 'after', vuetify = 4 }: Sheets = {}): Promise<Colors> {
  const jade = generateThemeVars(mode, theme.colors.themes[mode] as ThemeColors, 'AA') + (emphasis ? generateVuetifyEmphasisCss() : '')
  const unoSheets = uno === 'before' ? [unoCss, jade] : [jade, ...uno === 'after' ? [unoCss] : uno === 'reset' ? [unoReset] : []]
  const sheets = [vuetifyCss, vuetify === 3 ? asVuetify3(themeCss[mode]!) : themeCss[mode], ...unoSheets]
  const page = await browser.newPage()
  try {
    await page.setContent(`<!doctype html><html data-theme="${mode}" data-jade-theme="${mode}" class="${mode}"><head>${sheets.map(css => `<style>${css}</style>`).join('')}<style>*{transition:none!important}</style></head><body>${markup[mode]}</body></html>`)
    return await page.evaluate(() => {
      const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
      return Object.fromEntries([...document.querySelectorAll('[data-id]')].map((element) => {
        // UnoCSS computes to `color(srgb …)`: the canvas turns any syntax into channels
        context.fillStyle = getComputedStyle(element).color
        context.fillRect(0, 0, 1, 1)
        const channels = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3)
        return [element.getAttribute('data-id')!, `#${channels.map(value => value.toString(16).padStart(2, '0')).join('')}`.toUpperCase()]
      }))
    })
  }
  finally {
    await page.close()
  }
}

describe.each(MODES)('cor do texto dos componentes do Vuetify no navegador, no tema %s', (mode) => {
  const { colors, variables } = themes[mode]!
  const readable = (role: string) => String(variables[`jade-text-${role}`]).toUpperCase()

  if (mode !== 'dark') {
    it('deve partir de cores que não se leem como texto', () => {
      // The light Venix error is dark enough as it is; `apagado-dark` covers the role
      expect(TOKEN_ROLES.filter(role => readable(role) === colors[role]!.toUpperCase())).toEqual(mode === 'light' ? ['error'] : [])
    })
  }

  it.each<[string, Sheets]>([
    ['Vuetify 4 e UnoCSS depois do Jade', { uno: 'after' }],
    ['Vuetify 4 e UnoCSS antes do Jade', { uno: 'before' }],
    // Its reset has an unlayered `button { color: inherit }`, which also beats Vuetify's layers
    ['Vuetify 4 e só o reset do UnoCSS', { uno: 'reset' }],
    ['Vuetify 4 sem UnoCSS', { uno: false }],
    ['Vuetify 3 e UnoCSS', { vuetify: 3 }],
    ['Vuetify 3 sem UnoCSS', { vuetify: 3, uno: false }],
  ])('deve usar o tom legível em todos os papéis, componentes e variantes: %s', async (_name, sheets) => {
    const computed = await colorsOf(mode, sheets)
    const expected = Object.fromEntries(TOKEN_ROLES.flatMap(role => [
      ...COMPONENTS.flatMap(name => VARIANTS.map(variant => [`${name}/${variant}/${role}`, readable(role)])),
      [`icon/${role}`, readable(role)],
    ]))
    expect(Object.fromEntries(Object.keys(expected).map(id => [id, computed[id]]))).toEqual(expected)
    for (const role of TOKEN_ROLES) {
      for (const surface of [colors.background!, colors.surface!]) {
        expect(contrastRatio(computed[`chip/tonal/${role}`]!, surface), role).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it.each<[string, Sheets]>([['com UnoCSS', {}], ['sem UnoCSS', { uno: false }]])('não deve mudar elementos comuns, preenchidos e ícones sobre o próprio preenchimento, %s', async (_name, sheets) => {
    const [before, after] = [await colorsOf(mode, { ...sheets, emphasis: false }), await colorsOf(mode, sheets)]
    const untouched = Object.keys(before).filter(id => /^(?:plain-span|filled-|icon-on-fill)/.test(id))
    expect(untouched).toHaveLength(5 * TOKEN_ROLES.length)
    for (const id of untouched) expect(after[id], id).toBe(before[id])
  })

  it('não deve mudar a cor dos desativados que o UnoCSS pinta', async () => {
    const [before, after] = [await colorsOf(mode, { emphasis: false }), await colorsOf(mode)]
    const disabled = Object.keys(before).filter(id => id.startsWith('disabled-'))
    expect(disabled).toHaveLength(4 * VARIANTS.length * TOKEN_ROLES.length)
    for (const id of disabled) expect(after[id], id).toBe(before[id])
  })
})
