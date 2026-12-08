import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import builtIn from '../../src/shared/theme.json'
import { contrastRatio } from '../../src/shared/utils/contrast'
import { SWITCHER_BACKGROUNDS, SWITCHER_THEME_MIN, switcherThemeColor } from '../../src/shared/utils/switcher-color'

// Exceção à regra do seletor neutro: no menu, o nome e o ícone de cada tema
// usam a cor `primary` dele, ajustada para continuar em AA. Nada mais muda.

const source = readFileSync(new URL('../../src/runtime/components/VenixThemeSwitcher.vue', import.meta.url), 'utf-8')
const style = source.slice(source.lastIndexOf('<style>') + '<style>'.length, source.lastIndexOf('</style>')).replace(/\/\*[\s\S]*?\*\//g, '')
const rules = [...style.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: selector!.trim(), body: body! }))

const MODES = [['claro', false], ['escuro', true]] as const
const BUILT_IN = Object.values(builtIn.colors.themes as unknown as Record<string, Record<string, { primary?: string }>>)
  .flatMap(theme => [theme.light?.primary, theme.dark?.primary, (theme as { primary?: string }).primary])
  .filter((color): color is string => !!color)
const HARD = ['#000000', '#ffffff', '#1f1f1f', '#f4b400', '#ffff00', '#0000ff', '#2d900c', '#fff', '#123']

describe.each(MODES)('switcherThemeColor no modo %s', (_mode, dark) => {
  const backgrounds = SWITCHER_BACKGROUNDS[dark ? 'dark' : 'light']

  it.each([...new Set([...BUILT_IN, ...HARD])])('deixa %s em AA sobre todo fundo do menu', (color) => {
    const result = switcherThemeColor(color, dark)!
    for (const background of backgrounds) expect(contrastRatio(result, background)).toBeGreaterThanOrEqual(4.5)
  })

  it.each([...new Set([...BUILT_IN, ...HARD])])('deixa %s com folga acima do AA no item selecionado', (color) => {
    expect(SWITCHER_THEME_MIN).toBeGreaterThan(4.5)
    expect(contrastRatio(switcherThemeColor(color, dark)!, backgrounds[2])).toBeGreaterThanOrEqual(SWITCHER_THEME_MIN)
  })

  it('mantém a cor do tema quando ela já é legível', () => {
    const readable = dark ? '#ffb96a' : '#0b4f63'
    expect(switcherThemeColor(readable, dark)).toBe(readable)
  })

  it('não colore o que não é hexadecimal', () => {
    for (const color of [undefined, '', 'red', 'rgb(0, 0, 0)', '#12']) expect(switcherThemeColor(color, dark)).toBeNull()
  })

  it('usa os mesmos fundos do CSS do seletor', () => {
    const selector = dark ? '.venix-theme-switcher--dark' : '.venix-theme-switcher'
    const block = rules.find(rule => rule.selector === selector)!.body
    for (const [i, name] of ['bg', 'hover', 'active'].entries()) expect(block).toContain(`--venix-switcher-${name}: ${backgrounds[i]};`)
  })
})

describe('VenixThemeSwitcher: cor de cada tema', () => {
  it('só o nome, o ícone e o fundo fraco do botão sazonal leem a cor do tema', () => {
    const readers = rules.filter(rule => rule.body.includes('var(--venix-switcher-theme)'))
    expect(readers.map(rule => rule.selector.split(',').map(part => part.trim()))).toEqual([
      ['.venix-theme-switcher__item-name', '.venix-theme-switcher__item--theme .venix-theme-switcher__item-icon', '.venix-theme-switcher__season-icon'],
      ['.venix-theme-switcher__season'],
    ])
    expect(readers[0]!.body.trim()).toBe('color: var(--venix-switcher-theme);')
    expect(readers[1]!.body).toContain('--venix-switcher-theme-tint: color-mix(in srgb, var(--venix-switcher-theme) var(--venix-switcher-tint-strength), var(--venix-switcher-bg));')
    expect(readers[1]!.body).toContain('background: var(--venix-switcher-theme-tint);')
  })

  // O fundo é fraco (no máximo um quarto da cor) e o ícone se destaca dele
  describe.each(MODES)('fundo do botão sazonal no modo %s', (_name, dark) => {
    const strengths = [...style.matchAll(/--venix-switcher-tint-strength:\s*(\d+)%;/g)].map(match => Number(match[1]) / 100)
    const mix = (color: string, background: string, amount: number) => `#${[1, 3, 5].map(i =>
      Math.round(Number.parseInt(color.slice(i, i + 2), 16) * amount + Number.parseInt(background.slice(i, i + 2), 16) * (1 - amount)).toString(16).padStart(2, '0'),
    ).join('')}`

    it('é fraco em repouso, sob o ponteiro e selecionado', () => {
      expect(strengths).toHaveLength(3)
      expect(Math.max(...strengths)).toBeLessThanOrEqual(0.25)
    })

    it.each([...new Set([...BUILT_IN, ...HARD])])('mantém o ícone em 3:1 sobre o fundo de %s', (color) => {
      const icon = switcherThemeColor(color, dark)!
      for (const amount of strengths) {
        expect(contrastRatio(icon, mix(icon, SWITCHER_BACKGROUNDS[dark ? 'dark' : 'light'][0], amount))).toBeGreaterThanOrEqual(3)
      }
    })
  })

  it('a cor é aplicada só nas opções de tema', () => {
    // A lista de temas, o botão sazonal e o nome sob os botões
    expect(source.match(/:style="themeColors\[[\w.]+\]"/g)).toEqual([
      ':style="themeColors[item.value]"',
      ':style="themeColors[item.value]"',
      ':style="themeColors[shownSeason.value]"',
    ])
  })

  // Um tema sazonal novo aparece sozinho: a fileira vem da lista de temas, sem
  // nomes nem quantidade fixos
  it('a fileira sazonal vem de todos os temas sazonais', () => {
    expect(source).toContain('v-for="item in seasonalThemes"')
    expect(source).toContain('themes.value.filter(item => item.seasonal && !item.accessibility)')
    expect(source).not.toMatch(/['"](?:carnaval|pascoa|namorados|natal|halloween)['"]/)
    expect(style).toContain('repeat(auto-fit, minmax(2.25rem, 1fr))')
  })
})
