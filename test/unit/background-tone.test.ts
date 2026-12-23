import { describe, it, expect } from 'vitest'
import { checkTokenContrast, generateTokens } from '../../src/shared/css/tokens'
import { generateThemeVars } from '../../src/shared/css/colors'
import { applyChoice, choiceOf, decodeChoices, encodeChoices } from '../../src/shared/lab/choice'
import { plainBackgrounds, toneBackground, toneColor } from '../../src/shared/utils/background-tone'
import { mergeColorThemes, normalizeColorThemes } from '../../src/shared/utils/merge-themes'
import { chromaOf, hexToOklab, hueOf } from '../../src/shared/utils/oklab'
import builtIn from '../../src/shared/theme.json'
import type { ThemeColors } from '../../src/shared/types'

const DARK: ThemeColors = { dark: true, tokens: true, primary: '#FF6B6B', background: '#0C0C0C', background2: '#191919', background3: '#282828' }
const NATAL: ThemeColors = { dark: true, tokens: true, primary: '#6FCF7F', background: '#0B1611' }
const BUILT_IN = Object.entries(normalizeColorThemes(builtIn.colors.themes as never).themes)
  .filter(([, colors]) => colors.tokens && colors.primary)

describe('toneColor', () => {
  it('deixa a cor do tema como está', () => {
    expect(toneColor('#0B1611', '#6FCF7F', 'theme', true)).toBe('#0B1611')
  })

  it('neutro: cinza na mesma luminosidade', () => {
    const toned = toneColor('#0B1611', '#6FCF7F', 'neutral', true)
    expect(chromaOf(toned)).toBeLessThan(0.002)
    expect(hexToOklab(toned)[0]).toBeCloseTo(hexToOklab('#0B1611')[0], 2)
  })

  it.each([['escuro', '#0C0C0C', true], ['claro', '#FAFAFA', false]] as const)('da marca no %s: um toque do primary, na mesma luminosidade', (_label, background, dark) => {
    const toned = toneColor(background, '#FF6B6B', 'brand', dark)
    expect(chromaOf(toned)).toBeGreaterThan(0.004)
    expect(chromaOf(toned)).toBeLessThan(0.035)
    expect(Math.abs(hueOf(toned)! - hueOf('#FF6B6B')!)).toBeLessThan(12)
    expect(hexToOklab(toned)[0]).toBeCloseTo(hexToOklab(background)[0], 1)
  })

  it('da marca: o branco puro desce um pouco para caber a cor', () => {
    expect(chromaOf(toneColor('#FFFFFF', '#FF0000', 'brand', false))).toBeGreaterThan(0.002)
  })

  it('da marca: primary cinza dá fundo cinza; sem primary ou cor inválida, nada muda', () => {
    expect(chromaOf(toneColor('#0B1611', '#808080', 'brand', true))).toBeLessThan(0.002)
    expect(toneColor('#0B1611', undefined, 'brand', true)).toBe('#0B1611')
    expect(toneColor('rgb(0 0 0)', '#FF0000', 'neutral', true)).toBe('rgb(0 0 0)')
  })

  it('muda só o fundo da página, e guarda o do tema para as superfícies', () => {
    const toned = toneBackground(DARK, 'brand', true)
    expect(toned.background).not.toBe(DARK.background)
    expect(toned.surfaceBase).toBe(DARK.background)
    for (const name of ['primary', 'background2', 'background3'] as const) expect(toned[name], name).toBe(DARK[name])
    expect(toneBackground(DARK, undefined, true)).toBe(DARK)
    // um cinza posto em neutro não muda nada
    expect(toneBackground(DARK, 'neutral', true)).toBe(DARK)
  })

  it('não vira variável de cor no CSS', () => {
    expect(generateThemeVars('dark', toneBackground(DARK, 'brand', true))).not.toContain('surfaceBase')
  })
})

describe('backgroundTone na configuração', () => {
  it('vale no tema ou na variante, que vence, e chega às cores resolvidas', () => {
    const page = { primary: '#FF6B6B', background: '#0C0C0C' }
    const merged = mergeColorThemes(builtIn.colors.themes as never, {
      oceano: { backgroundTone: 'brand', dark: { ...page }, light: { ...page, background: '#FAFAFA', backgroundTone: 'theme' } },
    })
    const { themes, groups } = normalizeColorThemes(merged)
    const { dark, light } = groups.oceano!.variants
    expect(chromaOf(themes[dark!]!.background!)).toBeGreaterThan(0.004)
    expect(themes[light!]!.background).toBe('#FAFAFA')
  })

  it('por padrão o Venix escuro continua cinza', () => {
    expect(normalizeColorThemes(builtIn.colors.themes as never).themes.dark!.background).toBe('#0C0C0C')
  })

  it.each(BUILT_IN.flatMap(entry => (['neutral', 'brand'] as const).map(tone => [...entry, tone] as const)))('os tokens de %s continuam legíveis sobre o fundo %s', (_id, colors, tone) => {
    const toned = toneBackground(colors, tone, colors.dark === true)
    expect(checkTokenContrast(generateTokens(toned), 'AA')).toEqual([])
  })

  it.each(BUILT_IN.flatMap(entry => (['neutral', 'brand'] as const).map(tone => [...entry, tone] as const)))('em %s o fundo %s não muda os cartões', (_id, colors, tone) => {
    const before = Object.fromEntries(generateTokens(colors))
    const toned = toneBackground(colors, tone, colors.dark === true)
    const after = Object.fromEntries(generateTokens(toned))
    expect(after.bg).toBe(toned.background!.toUpperCase())
    for (const name of ['bg-subtle', 'bg-muted', 'bg-hover', 'bg-active', 'border']) expect(after[name], name).toBe(before[name])
  })
})

describe('backgroundTone no editor', () => {
  it('aplica o tom só ao fundo da página', () => {
    const applied = applyChoice(DARK, { ...choiceOf(DARK), tone: 'brand' })
    expect(applied.background).toBe(toneColor('#0C0C0C', DARK.primary, 'brand', true))
    expect(applied.surfaceBase).toBe('#0C0C0C')
    expect(applied.background2).toBe(DARK.background2)
  })

  it('um fundo escolhido pelo visitante vale como está, também para as superfícies', () => {
    const configured = { ...DARK, ...toneBackground(DARK, 'brand', true) }
    const applied = applyChoice(configured, { ...choiceOf(configured), tone: 'brand', colors: { background: '#101820' } })
    expect(applied.background).toBe('#101820')
    expect(applied.surfaceBase).toBeUndefined()
  })

  it('troca o tom da configuração partindo do fundo do tema', () => {
    const configured = { ...NATAL, ...toneBackground(NATAL, 'brand', true) }
    const applied = applyChoice(configured, { ...choiceOf(configured), tone: 'neutral' })
    expect(applied.background).toBe(toneColor('#0B1611', NATAL.primary, 'neutral', true))
    expect(applied.surfaceBase).toBe('#0B1611')
  })

  it('segue o primary escolhido', () => {
    const applied = applyChoice(DARK, { ...choiceOf(DARK), tone: 'brand', colors: { primary: '#3B82F6' } })
    expect(applied.background).toBe(toneColor('#0C0C0C', '#3B82F6', 'brand', true))
  })

  it('neutro tira a cor do fundo de um tema sazonal', () => {
    expect(chromaOf(applyChoice(NATAL, { ...choiceOf(NATAL), tone: 'neutral' }).background!)).toBeLessThan(0.002)
  })

  it.each(['theme', 'neutral', 'brand'] as const)('o cookie guarda o tom %s, junto do menu e das cores', (tone) => {
    const choice = { ...choiceOf(DARK), menu: 'plain' as const, tone, colors: { primary: '#123456' } }
    expect(decodeChoices(encodeChoices({ dark: choice }), ['dark']).dark).toMatchObject({ menu: 'plain', tone, colors: { primary: '#123456' } })
  })

  it('recusa um tom desconhecido no cookie', () => {
    expect(decodeChoices('dark,0,g,d,bx', ['dark'])).toEqual({})
  })
})

describe('neutralTint: "gray"', () => {
  const CARNAVAL = { primary: '#C2186F', background: '#FFF7FB', background2: '#FCEAF3', background3: '#F6D8E8' }
  const gray = (color: string) => toneColor(color, undefined, 'neutral', false)

  it('deixa cinzas a página e as superfícies de um tema sazonal, na mesma luminosidade', () => {
    const plain = plainBackgrounds(CARNAVAL, undefined, false)
    for (const name of ['background', 'background2', 'background3'] as const) {
      expect(chromaOf(plain[name]!), name).toBeLessThan(0.002)
      expect(plain[name], name).toBe(gray(CARNAVAL[name]))
    }
    expect(plain.surfaceBase).toBeUndefined()
    expect(plain.primary).toBe(CARNAVAL.primary)
  })

  it('um `backgroundTone` dito vale para a página; os cartões saem do cinza', () => {
    const theme = plainBackgrounds(CARNAVAL, 'theme', false)
    expect(theme.background).toBe(CARNAVAL.background)
    expect(theme.surfaceBase).toBe(gray(CARNAVAL.background))
    const brand = plainBackgrounds(CARNAVAL, 'brand', false)
    expect(brand.background).toBe(toneColor(CARNAVAL.background, CARNAVAL.primary, 'brand', false))
    expect(brand.background2).toBe(gray(CARNAVAL.background2))
  })

  it('um tema já cinza fica como está', () => {
    expect(plainBackgrounds(DARK, undefined, true)).toBe(DARK)
  })

  it('na configuração: num sazonal claro, também chega ao Vuetify', () => {
    const merged = mergeColorThemes(builtIn.colors.themes as never, { carnaval: { light: { neutralTint: 'gray' } } })
    const { themes, groups } = normalizeColorThemes(merged)
    const light = themes[groups.carnaval!.variants.light!]!
    for (const name of ['background', 'background2', 'background3'] as const) expect(chromaOf(light[name]!), name).toBeLessThan(0.002)
    expect(light.neutralTint).toBe(false)
    // o escuro, sem a opção, continua com a cor dele
    expect(chromaOf(themes[groups.carnaval!.variants.dark!]!.background!)).toBeGreaterThan(0.004)
    expect(generateTokens(light).find(([name]) => name === 'bg')![1]).toBe(light.background!.toUpperCase())
  })

  it('vale no tema todo, e a variante vence', () => {
    const merged = mergeColorThemes(builtIn.colors.themes as never, { natal: { neutralTint: 'gray', dark: { neutralTint: true } } })
    const { themes, groups } = normalizeColorThemes(merged)
    expect(chromaOf(themes[groups.natal!.variants.light!]!.background2!)).toBeLessThan(0.002)
    expect(chromaOf(themes[groups.natal!.variants.dark!]!.background!)).toBeGreaterThan(0.004)
  })

  it.each([undefined, 'theme', 'neutral', 'brand'] as const)('o nome antigo, `neutralBackgrounds` com `neutralTint: false`, dá as mesmas cores (página: %s)', (backgroundTone) => {
    const resolve = (options: object) => normalizeColorThemes({ t: { tokens: true, ...options, backgroundTone, light: CARNAVAL } }).themes['t-light']
    expect(resolve({ neutralTint: 'gray' })).toEqual(resolve({ neutralTint: false, neutralBackgrounds: true }))
  })

  it('sem ele, `neutralTint: false` não mexe no fundo que o projeto escreveu', () => {
    const { themes } = normalizeColorThemes({ posto: { tokens: true, neutralTint: false, light: { primary: '#008829', background: '#F5FBF7' } } })
    expect(themes['posto-light']!.background).toBe('#F5FBF7')
  })
})
