import { describe, expect, it } from 'vitest'
import { generateTokens } from '../../src/shared/css/tokens'
import { hexToOklab } from '../../src/shared/utils/oklab'
import { isColorTheme } from '../../src/shared/utils/theme-resolve'
import { loadTheme } from '../../src/shared/utils/load'

/**
 * Um botão na cor principal não pode parecer um botão de excluir: distância em
 * OKLab entre `fill-primary` e `fill-error`. Só o preenchimento: os outros
 * tokens têm a claridade fixada pelo contraste, e o `bg` é quase neutro.
 */
const MIN = 0.1

/** Abaixo do mínimo por um motivo. O número é o piso: a distância de hoje não pode cair. */
const EXCEPTIONS: Record<string, number> = {
  // O dono do projeto preferiu o vermelho atual: o que chega a 0,10 aqui é escuro demais
  'valentines-light': 0.076,
  'halloween-light': 0.049,
  // Paleta de baixa saturação; a distância fica logo abaixo do mínimo
  'photophobia-light': 0.095,
  // Sem matiz: os estados se separam só pela claridade
  'achromatopsia-light': 0.046,
  'achromatopsia-dark': 0.029,
}

function distance(a: string, b: string): number {
  const [from, to] = [hexToOklab(a), hexToOklab(b)]
  return Math.hypot(...from.map((x, i) => x - to[i]!))
}

const { colors } = loadTheme()
const variants = Object.entries(colors.themes).flatMap(([name, theme]) => {
  if (!isColorTheme(theme)) return []
  const tokens = Object.fromEntries(generateTokens(theme, theme.contrast ?? 'AA'))
  return [[name, distance(tokens['fill-primary']!, tokens['fill-error']!), distance(tokens['text-primary']!, tokens['text-error']!)] as const]
})

describe('distância entre a cor principal e a de erro', () => {
  it('deve medir todos os temas embutidos, e as exceções devem existir', () => {
    expect(variants).toHaveLength(28)
    expect(variants.map(([name]) => name)).toEqual(expect.arrayContaining(Object.keys(EXCEPTIONS)))
  })

  it.each(variants)('deve manter o mínimo em %s', (name, fill) => {
    expect(fill).toBeGreaterThanOrEqual(EXCEPTIONS[name] ?? MIN)
    // Uma exceção que já passa do mínimo deixa de ser exceção
    if (name in EXCEPTIONS) expect(fill).toBeLessThan(MIN)
  })

  it('deve separar também o texto no venix claro, cujo primary já é vermelho', () => {
    expect(variants.find(([name]) => name === 'light')![2]).toBeGreaterThanOrEqual(MIN)
  })
})
