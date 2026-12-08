import { describe, it, expect } from 'vitest'
import { processTheme } from '../../src/shared/css'
import { generateLayersCss } from '../../src/shared/css/layers'
import { generateTokens } from '../../src/shared/css/tokens'
import { auditCode } from '../../src/shared/audit/code'
import { jadeUnoPreset } from '../../src/shared/unocss-preset'
import { LAYER_TOKENS } from '../../src/shared/token-names'
import { customizeTheme } from '../../src/setup/customize-theme'
import { loadTheme } from '../../src/shared/utils/load'
import { normalizeColorThemes } from '../../src/shared/utils/merge-themes'
import { contrastRatio } from '../../src/shared/utils/contrast'
import builtIn from '../../src/shared/theme.json'

describe('área de trabalho e sombras', () => {
  const css = generateLayersCss()

  it('declara cada token na página e em cada área, para seguir a área', () => {
    expect(css).toContain(':root, [data-jade-surface] {')
    for (const name of LAYER_TOKENS) expect(css).toContain(`--jade-${name}:`)
  })

  it('no claro, a área de trabalho afunda para bg-muted; no escuro, fica na página', () => {
    expect(css).toContain('--jade-bg-canvas: light-dark(var(--jade-bg-muted), var(--jade-bg));')
  })

  it('a sombra é preta nos dois modos', () => {
    expect(css).toMatch(/--jade-shadow-color: light-dark\(rgba\(0, 0, 0, [\d.]+\), rgba\(0, 0, 0, [\d.]+\)\);/)
  })

  it.each(Object.entries(normalizeColorThemes(builtIn.colors.themes as never).themes).filter(([, colors]) => colors.tokens && colors.dark === false))(
    'em %s o texto discreto continua legível sobre a área de trabalho',
    (_id, colors) => {
      const tokens = Object.fromEntries(generateTokens(colors))
      expect(contrastRatio(tokens['text-muted']!, tokens['bg-muted']!)).toBeGreaterThanOrEqual(4.5)
    },
  )

  it('só entra no CSS quando algum tema tem tokens', () => {
    const withTokens = customizeTheme(loadTheme(), { experimental: true } as never)
    expect(processTheme(withTokens)).toContain('--jade-bg-canvas')
    const plain = customizeTheme(loadTheme(), { color: { themes: {} } } as never)
    plain.colors.themes = { t: { dark: false, primary: '#008829', background: '#FFFFFF' } }
    expect(processTheme(plain)).not.toContain('--jade-bg-canvas')
  })

  it('o UnoCSS tem as classes e a verificação conhece os nomes', () => {
    const rules = Object.fromEntries(jadeUnoPreset().rules)
    expect(rules['jade-bg-canvas']).toEqual({ 'background-color': 'var(--jade-bg-canvas)' })
    expect(rules['jade-shadow-overlay']).toEqual({ 'box-shadow': 'var(--jade-shadow-overlay)' })
    expect(rules).not.toHaveProperty('jade-shadow-color')
    const findings = auditCode([{ path: 'a.css', content: '.a { background: var(--jade-bg-canvas); box-shadow: var(--jade-shadow-raised); }\n.b { box-shadow: 0 0 4px var(--jade-shadow-color); }' }])
    expect(findings).toEqual([])
  })

  it('avisa da sombra feita com a cor de fundo, que some no tema claro', () => {
    const findings = auditCode([{ path: 'a.css', content: '.painel {\n  box-shadow: 0 8px 32px color-mix(in srgb, var(--jade-bg) 60%, transparent);\n}' }])
    expect(findings.map(f => [f.line, f.rule, f.severity])).toEqual([[2, 'surface-shadow', 'warning']])
  })
})
