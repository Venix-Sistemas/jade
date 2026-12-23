import { describe, it, expect } from 'vitest'
import { customizeTheme } from '../../src/setup/customize-theme'
import { defaultColorOptions, findColorOptionIssues } from '../../src/setup/color-options'
import { loadTheme } from '../../src/shared/utils/load'
import { resolveFeatureOption } from '../../src/shared/utils/options'
import type { ColorOptions } from '../../src/shared/types'

const issues = (color?: boolean | Record<string, unknown>) => {
  const option = color as boolean | Partial<ColorOptions> | undefined
  const theme = customizeTheme(loadTheme(), { color: option })
  return findColorOptionIssues(option, resolveFeatureOption(option, defaultColorOptions(theme)), theme)
}

describe('avisos da opção `color`', () => {
  it('não deve avisar de nada sem configuração nem com a opção desligada', () => {
    expect(issues()).toEqual([])
    expect(issues(true)).toEqual([])
    expect(issues(false)).toEqual([])
  })

  it('deve avisar de uma opção que não existe, com a mais parecida', () => {
    const messages = issues({ defaultColour: 'venix' })
    expect(messages).toHaveLength(1)
    expect(messages[0]).toBe('`color.defaultColour` is not an option, so it is ignored. Did you mean `defaultColor`?')
  })

  // `contrast: true` derrubava o build com "Cannot read properties of undefined (reading 'text')"
  it.each([true, 'aa', 'AAAA'])('deve avisar de `contrast: %s` e gerar os tokens em AA', (contrast) => {
    const messages = issues({ contrast })
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain(`\`color.contrast\` is \`${String(contrast)}\``)
    expect(messages[0]).toContain('using `\'AA\'`')
    expect(customizeTheme(loadTheme(), { color: { contrast } as never }).colors.contrast).toBe('AA')
  })

  it.each(['AA', 'AAA', false] as const)('deve aceitar `contrast: %s`', (contrast) => {
    expect(issues({ contrast })).toEqual([])
    expect(customizeTheme(loadTheme(), { color: { contrast } }).colors.contrast).toBe(contrast)
  })

  it('deve avisar dos valores que o módulo troca pelos dele', () => {
    const messages = issues({ transition: 'slow', transitionMaxNodes: -1, themeColorMeta: 'primry' })
    expect(messages).toHaveLength(3)
    expect(messages.join('\n')).toContain('`color.themeColorMeta` is `primry`')
    expect(messages.join('\n')).toContain('`color.transition` is `slow`')
    expect(messages.join('\n')).toContain('`color.transitionMaxNodes` is `-1`')
  })

  it('deve juntar os avisos dos temas, das cores fixas, do Venix e do tema inicial', () => {
    const text = issues({
      defaultColor: 'nada',
      fixed: { Gold: '#D4AF37' },
      themes: { venix: { dark: { primary: '#00ff00' } }, promo: { light: { primry: '#ff0000' } } },
    }).join('\n')
    expect(text).toContain('`color.defaultColor` is `\'nada\'`')
    expect(text).toContain('left out of `color.fixed`')
    expect(text).toContain('changes the colors of `venix`')
    expect(text).toContain('`color.themes.promo.light.primry`')
  })
})
