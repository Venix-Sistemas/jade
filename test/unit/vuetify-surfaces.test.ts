import { describe, it, expect } from 'vitest'
import { customizeTheme } from '../../src/setup/customize-theme'
import { loadTheme } from '../../src/shared/utils/load'
import { buildVuetifyThemes } from '../../src/shared/vuetify'
import { generateVuetifySurfacesCss } from '../../src/shared/css/vuetify-surfaces'
import { generateMenuSurface } from '../../src/shared/css/menu'
import { generateBoldSurface } from '../../src/shared/css/bold'

const theme = customizeTheme(loadTheme(), {
  color: {
    themes: {
      posto: {
        tokens: true,
        light: { primary: '#008829', background: '#F5FBF7', menu: 'bold' },
        dark: { primary: '#157A3C', background: '#0C0C0C', menu: 'faint' },
      },
    },
  },
})
const themes = buildVuetifyThemes(theme.colors)
const css = generateVuetifySurfacesCss(theme.colors, themes)
/** The declarations of the rule whose selector starts with `selector`. */
const rule = (selector: string) => {
  const start = css.indexOf(`${selector},`)
  if (start < 0) return null
  return css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start))
}
const rgb = (hex: string) => [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16)).join(',')

describe('Vuetify dentro de data-jade-surface', () => {
  it('dá à área forte o tema `-bold`, na própria área e nos componentes do tema da página dentro dela', () => {
    const selector = ':root[data-jade-theme=\'posto-light\'] [data-jade-surface=\'bold\']'
    expect(css).toContain(`${selector},\n${selector} .v-theme--posto-light {`)
    const body = rule(selector)!
    const bold = themes['posto-light-bold']!
    expect(body).toContain(`--v-theme-surface: ${rgb(bold.colors.surface!)};`)
    expect(body).toContain(`--v-theme-primary: ${rgb(bold.colors.primary!)};`)
    // um painel escuro numa página clara leva também o modo
    if (generateBoldSurface(theme.colors.themes['posto-light']!)!.dark) {
      expect(body).toContain('color-scheme: dark;')
      expect(body).toContain('--v-border-color: 255, 255, 255;')
    }
  })

  it('dá ao menu lateral o fundo dele como superfície do Vuetify', () => {
    const light = rule(':root[data-jade-theme=\'posto-light\'] [data-jade-surface=\'menu\']')!
    expect(light).toBeTruthy()
    const panel = generateMenuSurface(theme.colors.themes['posto-light']!)!
    expect(light).toContain(`--v-theme-background: ${rgb(panel.tokens.find(([name]) => name === 'bg')![1])};`)

    const dark = rule(':root[data-jade-theme=\'posto-dark\'] [data-jade-surface=\'menu\']')!
    expect(dark).toMatch(/--v-theme-surface: [\d,]+;/)
    // o mesmo modo da página: as variáveis do modo ficam como estão
    expect(dark).not.toContain('color-scheme')
  })

  it('escreve só o que muda em relação à página', () => {
    const dark = rule(':root[data-jade-theme=\'posto-dark\'] [data-jade-surface=\'menu\']')!
    expect(dark).not.toContain('--v-theme-error:')
  })

  it('não escreve nada sem tokens', () => {
    const plain = customizeTheme(loadTheme(), { color: { themes: { t: { light: { primary: '#008829', background: '#FFFFFF' } } } } })
    const own = generateVuetifySurfacesCss(plain.colors)
    expect(own).not.toContain('data-jade-theme=\'t-light\'')
  })
})
