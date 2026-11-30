import { describe, it, expect } from 'vitest'
import { BackgroundColor, Color, Theme } from '@adobe/leonardo-contrast-colors'
import type { CssColor } from '@adobe/leonardo-contrast-colors'
import { processTheme } from '../../src/shared/css'
import { collectTokens } from '../../src/shared/css/tokens'
import { engineResults } from '../../src/shared/utils/scale'
import { lightnessOf, normalizeHex } from '../../src/shared/utils/oklab'
import { colorTheme } from './helpers/color-theme'

/** What the engine did up to 1.6.1: one Leonardo `Theme` over the key color and the background. */
function leonardoSteps(key: string, background: string, ratios: number[]): string[] {
  const bg = new BackgroundColor({ name: 'background', colorKeys: [background as CssColor], ratios: [1], colorSpace: 'OKLCH' })
  const color = new Color({ name: 'scale', colorKeys: [key as CssColor], ratios, colorSpace: 'OKLCH', smooth: true })
  const theme = new Theme({ colors: [bg, color], backgroundColor: bg, lightness: Math.round(lightnessOf(background)), contrast: 1, output: 'HEX' })
  const generated = theme.contrastColors.at(-1) as unknown as { values: Array<{ value: string }> }
  return generated.values.map(v => normalizeHex(v.value))
}

describe('motor de cores', () => {
  it('deve achar as mesmas cores que o Theme do Leonardo, em tudo o que os temas pedem', () => {
    // Todos os temas embutidos e os personalizados, em AA e em AAA
    for (const [contrast, highContrast] of [['AA', true], ['AAA', false]] as const) {
      const theme = colorTheme(contrast, highContrast)
      processTheme(theme)
      collectTokens(theme.colors.themes, contrast)
    }

    const pairs = new Map<string, Array<[number, string]>>()
    for (const [id, step] of engineResults()) {
      const [key, background, ratio] = id.split(' ')
      const pair = `${key} ${background}`
      if (!pairs.has(pair)) pairs.set(pair, [])
      pairs.get(pair)!.push([Number(ratio), step])
    }
    expect(pairs.size).toBeGreaterThan(200)

    // O Theme avisa sobre uma opção que ele mesmo usa
    const warn = console.warn
    console.warn = () => {}
    const different: string[] = []
    try {
      for (const [pair, found] of pairs) {
        const [key, background] = pair.split(' ') as [string, string]
        const expected = leonardoSteps(key, background, found.map(([ratio]) => ratio))
        found.forEach(([ratio, step], i) => {
          if (step !== expected[i]) different.push(`${pair} ${ratio}: ${step}, o Leonardo dá ${expected[i]}`)
        })
      }
    }
    finally {
      console.warn = warn
    }
    expect(different).toEqual([])
  }, 300_000)
})
