import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Browser } from 'playwright-core'
import { customizeTheme } from '../../src/setup/customize-theme'
import { generateThemeVars } from '../../src/shared/css/colors'
import { generateVuetifyEmphasisCss } from '../../src/shared/css/vuetify-emphasis'
import { generateVuetifySurfacesCss } from '../../src/shared/css/vuetify-surfaces'
import type { ThemeColors } from '../../src/shared/types'
import { contrastRatio } from '../../src/shared/utils/contrast'
import { loadTheme } from '../../src/shared/utils/load'
import { isColorTheme } from '../../src/shared/utils/theme-resolve'
import { buildVuetifyThemes } from '../../src/shared/vuetify'
import { launchBrowser, loadVuetify } from './helpers/vuetify'

/**
 * The error states of Vuetify's form components, which read `--v-theme-error`
 * with no `text-error` class: on every built-in theme, the text and the icons
 * have to be readable, and the fills, outlines and disabled fields unchanged.
 */

const theme = customizeTheme(loadTheme(), {
  color: { themes: { apagado: { tokens: true, dark: { primary: '#7A1F1F', error: '#8E0000', background: '#0C0C0C', background2: '#191919' } } } },
})
const themes = buildVuetifyThemes(theme.colors)
const MODES = Object.entries(theme.colors.themes).flatMap(([name, colors]) => isColorTheme(colors) ? [name] : [])

const VARIANTS = ['outlined', 'filled', 'solo', 'solo-filled', 'solo-inverted', 'underlined', 'plain']

/** Fields with a background that changes with the focus: a tone of their own. */
const FILLED = ['filled', 'solo-filled']
const FIELD_TEXTS = ['.v-field-label:not(.v-field-label--floating)', '.v-field__prepend-inner > .v-icon', '.v-field__append-inner > .v-icon', '.v-field__clearable > .v-icon']

/** What is measured: the samples (`data-id`) and, in each, the elements of the text or icon. */
const TEXTS: Record<string, string[]> = {
  ...Object.fromEntries(VARIANTS.map(variant => [`field-${variant}`, [...FIELD_TEXTS, '.v-messages', '.v-input__prepend > .v-icon', '.v-input__append > .v-icon']])),
  ...Object.fromEntries(FILLED.map(variant => [`focused-${variant}`, FIELD_TEXTS])),
  'checkbox': ['.v-label', '.v-selection-control__input > .v-icon', '.v-messages'],
  'switch': ['.v-label', '.v-messages'],
  'slider': ['.v-slider-track__tick-label', '.v-messages', '.v-input__prepend > .v-icon'],
  'stepper': ['.v-stepper-item', '.v-stepper-item__title', '.v-stepper-item__subtitle'],
  'stepper-non-linear': ['.v-stepper-item__title', '.v-stepper-item__subtitle'],
  'stepper-vertical': ['.v-stepper-vertical-item__title', '.v-stepper-vertical-item__subtitle'],
}
/** On its own background, `surface-light`, and big enough (32px and up) for 3:1. */
const TIME = '.v-field__input'
/** Fills and outlines, with the property that paints them. */
const PAINTED: Array<[id: string, selector: string, property: string]> = [
  ...VARIANTS.map(variant => [`field-${variant}`, '.v-field__outline', 'color'] as [string, string, string]),
  ['switch', '.v-switch__track', 'background-color'],
  ['switch', '.v-switch__thumb', 'background-color'],
  ['slider', '.v-slider__container', 'color'],
  ['slider', '.v-slider-track__fill', 'background-color'],
  ['slider', '.v-slider-thumb', 'color'],
  ['stepper', '.v-stepper-item__avatar', 'background-color'],
  ['stepper-non-linear', '.v-stepper-item__avatar', 'background-color'],
  ['stepper-vertical', '.v-stepper-vertical-item__avatar', 'background-color'],
]

type Vuetify = Awaited<ReturnType<typeof loadVuetify>>
type Reading = Record<string, string>

let browser: Browser
let vuetify: Vuetify

beforeAll(async () => {
  vuetify = await loadVuetify()
  browser = await launchBrowser()
})
afterAll(() => browser?.close())

function samples({ h, components: c }: Vuetify, disabled: boolean) {
  const state = { error: true, errorMessages: ['Campo obrigatório.'], disabled }
  const sample = (id: string, content: unknown) => h('div', { 'data-id': id }, [content])
  const icons = { prependIcon: 'mdi-check', appendIcon: 'mdi-check', prependInnerIcon: 'mdi-check', appendInnerIcon: 'mdi-check' }
  return [
    ...VARIANTS.map(variant => sample(`field-${variant}`, h(c.VTextField, { ...state, ...icons, variant, label: 'Nome', clearable: true, persistentClear: true }))),
    ...FILLED.map(variant => sample(`focused-${variant}`, h(c.VTextField, { ...state, ...icons, variant, label: 'Nome', clearable: true, focused: true }))),
    sample('icon-own-color', h(c.VTextField, { ...state, label: 'Nome' }, { 'prepend-inner': () => h(c.VIcon, { icon: 'mdi-check', color: 'success' }) })),
    sample('checkbox', h(c.VCheckbox, { ...state, label: 'Aceito', falseIcon: 'mdi-check' })),
    sample('switch', h(c.VSwitch, { ...state, label: 'Aceito' })),
    sample('slider', h(c.VSlider, { ...state, prependIcon: 'mdi-check', modelValue: 1, min: 0, max: 2, step: 1, showTicks: 'always', ticks: { 0: 'a', 1: 'b', 2: 'c' } })),
    ...['stepper', 'stepper-non-linear'].map(id => sample(id, h(c.VStepper, { nonLinear: id !== 'stepper' }, () => h(c.VStepperHeader, null, () => h(c.VStepperItem, { error: true, disabled, value: 1, title: 'Dados', subtitle: 'Falta algo' }))))),
    sample('stepper-vertical', h(c.VStepperVertical, null, () => h(c.VStepperVerticalItem, { error: true, disabled, value: 1, title: 'Dados', subtitle: 'Falta algo' }))),
    // The field of VTimePickerControls, whose error comes from an hour typed in the browser
    sample('time', h(c.VTextField, { ...state, modelValue: '25', variant: 'solo-filled', class: 'v-time-picker-controls__time__field v-time-picker-controls__time__field--active' })),
  ]
}

/** Computed values of the page of a theme, by `id selector property`; `text` ones as the color the eye gets over `background` and `surface`. */
async function read(mode: string, { emphasis = true, disabled = false, area = '' }: { emphasis?: boolean, disabled?: boolean, area?: string } = {}) {
  const { markup, themeCss } = await vuetify.render(themes, mode, () => samples(vuetify, disabled))
  const jade = generateThemeVars(mode, theme.colors.themes[mode] as ThemeColors, 'AA') + (emphasis ? generateVuetifyEmphasisCss() : '') + (area ? generateVuetifySurfacesCss(theme.colors, themes) : '')
  const page = await browser.newPage()
  try {
    await page.setContent(`<!doctype html><html data-jade-theme="${mode}"><head>${[vuetify.css, themeCss, jade].map(css => `<style>${css}</style>`).join('')}<style>*{transition:none!important}</style></head><body><div class="v-application v-theme--${mode}">${area ? `<div data-jade-surface="${area}">${markup}</div>` : markup}</div></body></html>`)
    return await page.evaluate(({ texts, painted, surfaces }) => {
      const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
      const hex = (...layers: Array<[color: string, alpha: number]>) => {
        context.clearRect(0, 0, 1, 1)
        for (const [color, alpha] of layers) {
          context.globalAlpha = alpha
          context.fillStyle = color
          context.fillRect(0, 0, 1, 1)
        }
        return `#${[...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map(value => value.toString(16).padStart(2, '0')).join('')}`.toUpperCase()
      }
      /** Every `opacity` up to the page. */
      const fading = (element: Element) => {
        let alpha = 1
        for (let node: Element | null = element; node; node = node.parentElement) alpha *= Number(getComputedStyle(node).opacity)
        return Math.round(alpha * 1000) / 1000
      }
      const colors: Record<string, string> = {}
      const seen: Record<string, Array<[text: string, under: string]>> = {}
      const missing: string[] = []
      for (const [id, selector] of texts) {
        const element = document.querySelector(`[data-id="${id}"] ${selector}`)
        if (!element) {
          missing.push(`${id} ${selector}`)
          continue
        }
        const color = getComputedStyle(element).color
        colors[`${id} ${selector}`] = hex([color, 1])
        const alpha = fading(element)
        const overlay = element.closest('.v-field')?.querySelector('.v-field__overlay')
        const field = id === 'time' ? getComputedStyle(element.closest('.v-field')!).backgroundColor : null
        seen[`${id} ${selector}`] = (field ? [field] : surfaces).map((surface) => {
          const under: Array<[string, number]> = [[surface, 1]]
          if (overlay) under.push([getComputedStyle(overlay).backgroundColor, Number(getComputedStyle(overlay).opacity)])
          return [hex(...under, [color, alpha]), hex(...under)]
        })
      }
      const paint = Object.fromEntries(painted.flatMap(([id, selector, property]) => {
        const element = document.querySelector(`[data-id="${id}"] ${selector}`)
        if (!element) missing.push(`${id} ${selector}`)
        return element ? [[`${id} ${selector} ${property}`, `${getComputedStyle(element).getPropertyValue(property)} at ${fading(element)}`]] : []
      }))
      return { colors, seen, paint, missing }
    }, {
      texts: [...Object.entries(TEXTS).flatMap(([id, selectors]) => selectors.map(selector => [id, selector] as const)), ['time', TIME] as const, ['icon-own-color', '.v-icon'] as const],
      painted: PAINTED,
      surfaces: [themes[area ? `${mode}-${area}` : mode]!.colors.background!, themes[area ? `${mode}-${area}` : mode]!.colors.surface!],
    })
  }
  finally {
    await page.close()
  }
}

const own = (reading: Reading) => Object.fromEntries(Object.entries(reading).filter(([key]) => !key.startsWith('icon-own-color')))
const variable = (id: string, name: string) => String(themes[id]!.variables[name]).toUpperCase()
/** The tone each of these texts should have in the theme `id`. */
const expectedColors = (reading: Reading, id: string) => Object.fromEntries(Object.keys(reading).map((key) => {
  if (key.startsWith('time')) return [key, variable(id, 'jade-time-error')]
  const filled = /^(?:field|focused)-(?:solo-)?filled /.test(key) && FIELD_TEXTS.some(selector => key.endsWith(` ${selector}`))
  return [key, variable(id, filled ? 'jade-field-error' : 'jade-text-error')]
}))

describe('estados de erro dos formulários do Vuetify no navegador', () => {
  it.each(MODES)('deve deixar textos e ícones legíveis em %s', async (mode) => {
    const { colors, seen, missing } = await read(mode)
    expect(missing).toEqual([])
    expect(own(colors)).toEqual(expectedColors(own(colors), mode))

    const low = Object.entries(seen).flatMap(([key, pairs]) => pairs
      .map(([text, under]) => contrastRatio(text, under))
      .filter(ratio => ratio < (key.startsWith('time') ? 3 : 4.5))
      .map(ratio => `${key}: ${ratio.toFixed(2)}`))
    expect(low).toEqual([])
  })

  it.each(['light', 'dark', 'valentines-dark', 'apagado-dark'])('não deve mudar preenchimentos, contornos e desativados em %s', async (mode) => {
    const [before, after] = [await read(mode, { emphasis: false }), await read(mode)]
    expect(after.paint).toEqual(before.paint)

    const [disabledBefore, disabledAfter] = [await read(mode, { emphasis: false, disabled: true }), await read(mode, { disabled: true })]
    expect(own(disabledAfter.colors)).toEqual(own(disabledBefore.colors))
    expect(disabledAfter.paint).toEqual(disabledBefore.paint)
  })

  it('deve respeitar a cor que o projeto deu a um ícone do campo', async () => {
    const { colors } = await read('light')
    expect(colors['icon-own-color .v-icon']).toBe(variable('light', 'jade-text-success'))
  })

  it('deve manter o vermelho do Vuetify num tema sem `error`', async () => {
    const { h, components: c } = vuetify
    const { markup, themeCss } = await vuetify.render({ minimo: { dark: true, colors: { background: '#08141A' }, variables: {} } }, 'minimo', () => h(c.VTextField, { error: true, errorMessages: ['x'], label: 'Nome', variant: 'filled' }))
    const page = await browser.newPage()
    try {
      const colors: string[][] = []
      for (const css of ['', generateVuetifyEmphasisCss()]) {
        await page.setContent(`<!doctype html><html><head>${[vuetify.css, themeCss, css].map(sheet => `<style>${sheet}</style>`).join('')}</head><body>${markup}</body></html>`)
        colors.push(await page.evaluate(() => ['.v-messages', '.v-field-label'].map(selector => getComputedStyle(document.querySelector(selector)!).color)))
      }
      expect(colors[1]).toEqual(colors[0])
    }
    finally {
      await page.close()
    }
  })

  it('deve usar o tom da área nas áreas da marca', async () => {
    const { colors } = await read('light', { area: 'bold' })
    expect(own(colors)).toEqual(expectedColors(own(colors), 'light-bold'))
  })
})
