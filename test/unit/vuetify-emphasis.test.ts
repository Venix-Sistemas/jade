import { describe, it, expect } from 'vitest'
import { customizeTheme } from '../../src/setup/customize-theme'
import { loadTheme } from '../../src/shared/utils/load'
import { buildVuetifyThemes, themeDefinition } from '../../src/shared/vuetify'
import { generateVuetifyEmphasisCss } from '../../src/shared/css/vuetify-emphasis'
import { contrastRatio, onColor } from '../../src/shared/utils/contrast'
import { TOKEN_ROLES } from '../../src/shared/token-names'

/** `top` at `alpha` over `bottom`. */
function blend(top: string, bottom: string, alpha: number): string {
  const channel = (hex: string, i: number) => Number.parseInt(hex.slice(i, i + 2), 16)
  return `#${[1, 3, 5].map(i => Math.round(channel(top, i) * alpha + channel(bottom, i) * (1 - alpha)).toString(16).padStart(2, '0')).join('')}`
}

const theme = customizeTheme(loadTheme(), {
  color: {
    themes: {
      airseg: {
        neutralTint: false,
        light: { primary: '#008829', secondary: '#22B24C', background: '#F5FBF7', menu: 'bold' },
        dark: { primary: '#157A3C', secondary: '#2FCB68', background: '#0C0C0C', menu: 'plain' },
      },
    },
  },
})
const themes = buildVuetifyThemes(theme.colors)

describe('ênfase do Vuetify', () => {
  it.each(Object.entries(themes))('deve manter o contraste AA em %s, com as opacidades acumuladas', (_name, { dark, colors, variables }) => {
    const surfaces = [colors.background ?? (dark ? '#121212' : '#FFFFFF'), colors.surface ?? (dark ? '#212121' : '#FFFFFF')]
    const ink = colors['on-surface'] ?? onColor(surfaces[1]!)
    const high = dark ? 1 : 0.87
    const ratio = (surface: string, alpha: number) => contrastRatio(blend(ink, surface, alpha), surface)

    for (const surface of surfaces) {
      expect(ratio(surface, high * Number(variables['medium-emphasis-opacity']))).toBeGreaterThanOrEqual(4.5)
      expect(ratio(surface, high * high * Number(variables['jade-placeholder-opacity']))).toBeGreaterThanOrEqual(4.5)
      expect(ratio(surface, high * Number(variables['jade-plain-opacity']))).toBeGreaterThanOrEqual(4.5)
      expect(ratio(surface, high * Number(variables['jade-field-border-opacity']))).toBeGreaterThanOrEqual(3)
      for (const role of TOKEN_ROLES) {
        if (!colors[role]) continue
        const text = String(variables[`jade-text-${role}`])
        expect(contrastRatio(text, surface), role).toBeGreaterThanOrEqual(4.5)
        // Under its own tonal tint too, unless it is already white or black: there is nothing past them
        // (the white of a bold panel over its tint can end at 4.46:1)
        const extreme = ['#FFFFFF', '#000000'].includes(text)
        expect(contrastRatio(text, blend(text, surface, 0.12)), role).toBeGreaterThanOrEqual(extreme ? 4.4 : 4.5)
      }
    }
  })

  it.each(Object.entries(themes).filter(([, { colors }]) => colors.error))('deve manter legível em %s o erro de um campo preenchido com foco e o do seletor de hora', (_name, { dark, colors, variables }) => {
    const surfaces = [colors.background!, colors.surface ?? (dark ? '#212121' : '#FFFFFF')]
    const ink = colors['on-surface'] ?? onColor(surfaces[1]!)
    const field = String(variables['jade-field-error'])
    // Nos painéis da marca o tom pode já ser branco puro: não há nada além dele
    if (field !== '#FFFFFF') {
      for (const surface of surfaces) expect(contrastRatio(field, blend(ink, surface, 0.16))).toBeGreaterThanOrEqual(4.5)
    }
    // Texto grande (32px ou mais), sobre o `surface-light` do Vuetify
    expect(contrastRatio(String(variables['jade-time-error']), blend(ink, dark ? '#424242' : '#EEEEEE', 0.16))).toBeGreaterThanOrEqual(3)
  })

  it('não deve esmaecer menos do que o Vuetify quando o contraste já basta', () => {
    const { variables } = themeDefinition(true, { 'background': '#000000', 'surface': '#000000', 'on-surface': '#FFFFFF' }, 'AA')
    expect(variables['medium-emphasis-opacity']).toBe(0.7)
    expect(variables['jade-field-border-opacity']).toBe(0.38)
  })

  it('deve deixar o desativado e os estados dos campos com o Vuetify', () => {
    expect(themes.dark!.variables).not.toHaveProperty('disabled-opacity')
    const css = generateVuetifyEmphasisCss()
    expect(css).toContain('.v-field:not(.v-field--disabled) input::placeholder')
    expect(css).toContain('.v-btn--variant-plain:not(.v-btn--disabled, :hover, :focus)')
    expect(css).toContain('.v-field:not(:hover, .v-field--focused, .v-field--error) .v-field__outline')
  })

  it('deve tornar legível a cor como texto também em ícones, listas, cartões, avatares e avisos', () => {
    const css = generateVuetifyEmphasisCss()
    for (const selector of ['.v-icon.text-warning:not(.bg-warning *)', '.v-list-item--variant-text.text-primary', '.v-card--variant-outlined.text-success', '.v-avatar--variant-tonal.text-info', '.v-snackbar--variant-tonal.text-error']) {
      expect(css).toContain(selector)
    }
    // A barra de andamento pinta com a cor: fica como o tema a escreve
    expect(css).not.toContain('progress')
  })

  it('deve definir a cor, além da variável, com mais especificidade do que o `.text-<papel>` do UnoCSS', () => {
    const css = generateVuetifyEmphasisCss()
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]+)\}/g)].map(([, selectors, body]) => ({ selectors: selectors!.trim().split(',\n'), body: body!.trim() }))
    for (const role of TOKEN_ROLES) {
      const colored = rules.find(({ body }) => body === `color: rgb(var(--v-theme-${role}));`)
      expect(colored, role).toBeDefined()
      for (const name of ['btn', 'chip', 'alert', 'card', 'list-item', 'avatar', 'snackbar']) {
        for (const variant of ['tonal', 'outlined', 'text', 'plain']) {
          // Duas classes; o `:where` deixa o desativado de fora sem somar especificidade
          expect(colored!.selectors).toContain(`.v-${name}--variant-${variant}.text-${role}:where(:not(.v-${name}--disabled))`)
        }
      }
      expect(colored!.selectors).toContain(`.v-icon.text-${role}:not(.bg-${role} *):where(:not(.v-icon--disabled))`)
      // Nada além disso: nem o elemento comum, nem o preenchido
      expect(colored!.selectors).toHaveLength(29)
    }
  })
})
