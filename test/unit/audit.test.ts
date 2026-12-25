import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { auditCode } from '../../src/shared/audit/code'
import { CLAUDE_BLOCK, withClaudeBlock } from '../../src/shared/audit/claude'
import { LAYER_TOKENS, TOKEN_NAMES } from '../../src/shared/token-names'

const css = (content: string) => auditCode([{ path: 'a.css', content }])
const rules = (content: string) => css(content).map(finding => finding.rule)

describe('auditCode', () => {
  it.each([
    ['--jade-primary', 'text-primary'],
    ['--jade-fill-secondary', 'text-secondary'],
    ['--color-accent', 'text-accent'],
  ])('acusa %s como cor de texto, e indica %s', (name, token) => {
    const [finding] = css(`.a {\n  color: var(${name});\n}`)
    expect(finding).toMatchObject({ rule: 'brand-text', severity: 'error', line: 2 })
    expect(finding!.message).toContain(token)
  })

  it.each([
    '.carga .v-progress-linear',
    '.a :deep(.v-progress-circular)',
    '.v-slider:hover',
    'v-progress-linear',
  ])('não acusa a cor de pintura de %s, que é o preenchimento da barra', (selector) => {
    expect(rules(`${selector} { color: var(--jade-fill-warning); }`)).toEqual([])
  })

  it('continua acusando o texto dentro da barra, ou uma regra que pega outro elemento', () => {
    expect(rules('.v-progress-linear__content { color: var(--jade-fill-warning); }')).toEqual(['brand-text'])
    expect(rules('.v-progress-linear, .titulo { color: var(--jade-fill-warning); }')).toEqual(['brand-text'])
  })

  it('não acusa `style` de cor numa barra do Vuetify no template', () => {
    const findings = auditCode([{ path: 'a.vue', content: '<template>\n  <v-progress-linear :model-value="40" style="color: var(--jade-fill-warning)" />\n  <span style="color: var(--jade-fill-warning)">x</span>\n</template>' }])
    expect(findings.map(f => [f.line, f.rule])).toEqual([[3, 'brand-text']])
  })

  it('uma cor feita de um token é mistura, não cor nova', () => {
    const findings = css('.bloco {\n  --brilho: rgb(from var(--jade-fill-warning) r g b / 0.5);\n  box-shadow: 0 0 12px var(--brilho);\n}\n.faixa {\n  background: oklch(from var(--jade-fill-primary) l c h / 0.2);\n}')
    expect(findings.map(f => [f.line, f.rule, f.severity])).toEqual([[2, 'mixed-color', 'warning'], [6, 'mixed-color', 'warning']])
  })

  it('continua acusando a cor nova escrita à mão, e a feita de outra cor fixa', () => {
    expect(rules('.a { --b: rgb(255 0 0 / 0.5); }')).toEqual(['new-color'])
    expect(rules('.a { --b: rgb(from #f00 r g b / 0.5); }')).toEqual(['new-color'])
    // de uma variável do projeto: o Jade não sabe de onde ela vem
    expect(rules('.a { --b: rgb(from var(--minha) r g b / 0.5); }')).toEqual(['new-color'])
  })

  it('segue as variáveis do próprio projeto', () => {
    const findings = auditCode([
      { path: 'a.css', content: ':root { --titulo: var(--meu); --meu: var(--jade-fill-primary); }' },
      { path: 'b.vue', content: '<style scoped>\n.t { color: var(--titulo) }\n</style>' },
    ])
    expect(findings).toEqual([expect.objectContaining({ file: 'b.vue', line: 2, rule: 'brand-text' })])
  })

  it('só o primeiro `var()` conta: a reserva é para temas sem tokens', () => {
    expect(rules('.a { color: var(--jade-text, var(--jade-fill-primary)); }')).toEqual([])
  })

  it('aceita as combinações certas', () => {
    expect(rules(`
      .a { background: var(--jade-bg-subtle); color: var(--jade-text); border: 1px solid var(--jade-border); }
      .b { background: var(--jade-fill-primary); color: var(--jade-on-primary); }
      .c { background: var(--jade-bg-warning); color: var(--jade-text-warning); }
      .d { background: var(--jade-on-primary); color: var(--jade-fill-primary); }
      .e { border-color: var(--jade-fill-primary); background: transparent; color: inherit; }
      .f { color: var(--jade-bg, #333); cursor: var(--jade-cursor-pointer); }
      .g { opacity: 0; } .h:disabled { opacity: 0.5; }
      @keyframes x { from { opacity: 0.4 } }
    `)).toEqual([])
  })

  it('acusa texto sobre preenchimento sem o `on-` dele, e `on-` fora do preenchimento', () => {
    expect(rules('.a { background: var(--jade-fill-error); color: var(--jade-text); }')).toEqual(['on-mismatch'])
    expect(rules('.a { background: var(--jade-primary); color: #fff; }')).toContain('on-mismatch')
    expect(rules('.a { background: var(--jade-bg); color: var(--jade-on-primary); }')).toEqual(['on-mismatch'])
  })

  it('acusa cor fixa em texto e fundo (erro) e em borda (aviso)', () => {
    expect(css('.a { color: #fff; background: rgb(0 0 0); border: 1px solid black; }').map(f => f.severity)).toEqual(['error', 'error', 'warning'])
    expect(rules('.a { background: url("#x") no-repeat; box-shadow: 0 0 2px #000; --x: rgb(0 0 0 / 0.2); white-space: nowrap; }')).toEqual([])
  })

  it('acusa cor fixa em props e classes do Vuetify e do UnoCSS', () => {
    const found = (content: string) => auditCode([{ path: 'a.vue', content }]).map(f => f.code)
    expect(found('<v-btn color="red" bg-color="#f00" :color="ok ? \'green-darken-2\' : \'primary\'" />'))
      .toEqual(['color: red', 'bg-color: #f00', 'color: green-darken-2'])
    expect(found('<i class="text-red-darken-2 bg-grey-lighten-3 text-red bg-red5 jade-text-nada" />'))
      .toEqual(['class: text-red-darken-2', 'class: bg-grey-lighten-3', 'class: text-red', 'class: bg-red5', 'class: jade-text-nada'])
    expect(found('<v-btn color="primary" :color="cor" class="bg-surface text-on-surface text-medium-emphasis jade-text jade-bg-subtle text-center border-b-2" />')).toEqual([])
  })

  it('na CSS, avisa sobre cor do Vuetify como texto; classes como `text-primary` passam', () => {
    const findings = auditCode([{ path: 'a.vue', content: '<p class="text-primary">x</p>\n<style>\n.a { color: rgb(var(--v-theme-error)); }\n</style>' }])
    expect(findings.map(f => [f.line, f.rule, f.severity])).toEqual([[3, 'brand-text', 'warning']])
  })

  it('sugere a correção como o projeto escreve', () => {
    const message = (content: string, stack = {}) => auditCode([{ path: 'a.vue', content }], stack)[0]!.message
    expect(message('<i class="text-red-500" />')).toContain('var(--jade-text-error)')
    expect(message('<i class="text-red-500" />', { unocss: true })).toContain('class `jade-text-error`')
    expect(message('<i class="bg-grey-lighten-3" />', { vuetify: true })).toContain('class `bg-surface`')
    expect(message('<v-btn color="green" />', { vuetify: true })).toContain('color="success"')
  })

  it('não alerta sobre fundo preto translúcido nem enfeite quase transparente', () => {
    expect(rules('.a { background: rgba(0, 0, 0, 0.5); } .b { background: linear-gradient(transparent, rgba(8, 5, 4, 0)); } .c { opacity: 0.08; }')).toEqual([])
    expect(rules('.a { background: rgba(8, 5, 4, 0.8); color: rgba(0, 0, 0, 0.5); }')).toEqual(['fixed-color', 'fixed-color'])
  })

  it('aceita a cor escrita pelo Vuetify, com os canais numa variável', () => {
    expect(rules(`
      .a { color: rgb(var(--v-theme-on-surface)); background: rgba(var(--v-theme-surface), 0.8); }
      .b { border-color: rgba(var(--v-border-color), var(--v-border-opacity)); --c: rgb(var(--v-theme-surface)); }
    `)).toEqual([])
    expect(rules('.a { color: rgb(0 0 0 / var(--o)); }')).toEqual(['fixed-color'])
  })

  it('acusa cor nova em variável do projeto, também de SCSS e Less', () => {
    expect(rules(':root { --marca: #f0a; --outra: teal; --x: gold; }')).toEqual(['new-color', 'new-color', 'new-color'])
    expect(auditCode([{ path: 'a.scss', content: '$marca: #f0a;' }, { path: 'b.less', content: '@marca: rgb(1 2 3);' }]).map(f => f.rule)).toEqual(['new-color', 'new-color'])
    expect(rules(':root { --a: var(--jade-bg); --s: 0 1px 2px rgba(0, 0, 0, .1); --v: #0000001a; --f: "Red Hat"; --t: transparent; }')).toEqual([])
  })

  it('avisa sobre sombra colorida, não sobre preta ou branca', () => {
    expect(css('.a { box-shadow: 0 0 4px #f00; }').map(f => f.severity)).toEqual(['warning'])
    expect(rules('.a { box-shadow: 0 0 4px rgb(255 255 255 / .5), 0 1px black; }')).toEqual([])
  })

  it('acusa classes de paleta e cores em `:style` e scripts', () => {
    const vue = (content: string) => auditCode([{ path: 'a.vue', content }]).map(f => f.code)
    expect(vue('<template><i class="hover:text-red-500 bg-white bg-[#123456]" :style="{ color: \'#f00\' }" /></template>'))
      .toEqual(['class: text-red-500', 'class: bg-white', 'class: bg-[#123456]', 'color: #f00'])
    expect(vue('<template><i class="text-on-surface bg-black/50 bg-subtle text-[14px]" :style="{ color: cor }" /></template>')).toEqual([])
    expect(auditCode([{ path: 'a.ts', content: 'const s = { backgroundColor: \'red\', color: \'primary\' }' }]).map(f => f.severity)).toEqual(['warning'])
    expect(auditCode([{ path: 'nuxt.config.ts', content: 'x = { background: \'#fff\' }' }])).toEqual([])
  })

  it('fica quieto no arquivo inteiro com `jade-audit-ignore-file`', () => {
    expect(rules('/* jade-audit-ignore-file: logotipo */\n.a {\n  color: #fff;\n}')).toEqual([])
  })

  it('acusa variável que não existe e sugere a certa', () => {
    const [finding] = css('.a { color: var(--jade-primary-text); }')
    expect(finding).toMatchObject({ rule: 'unknown-var' })
    expect(finding!.message).toContain('--jade-text-primary')
  })

  it('acusa os nomes da 1.x e diz o que escrever', () => {
    const findings = auditCode([
      { path: 'a.css', content: '.a {\n  border-color: var(--jade-primary);\n  background: var(--jade-background2);\n  font-family: var(--font-family-base);\n  color: var(--jade-inverse);\n}\n.venix-theme-switcher__trigger { margin: 0; }\n/* --jade-primary */' },
      { path: 'b.vue', content: '<template>\n  <VenixThemeSwitcher class="bg-background3" />\n</template>\n<script setup>\nconst { theme } = useVenixTheme()\nconst cor = \'--color-background\'\n</script>' },
    ])
    expect(findings.every(finding => finding.rule === 'old-name' && finding.severity === 'error')).toBe(true)
    expect(findings.map(({ file, line, code, message }) => [file, line, code, /Use `([^`]+)`/.exec(message)![1]])).toEqual([
      ['a.css', 2, '--jade-primary', '--jade-fill-primary'],
      ['a.css', 3, '--jade-background2', '--jade-bg-subtle'],
      ['a.css', 4, '--font-family-base', '--jade-font-family'],
      ['a.css', 7, 'venix-theme-switcher', 'jade-theme-switcher'],
      ['b.vue', 2, 'VenixThemeSwitcher', 'JadeThemeSwitcher'],
      ['b.vue', 2, 'bg-background3', 'jade-bg-muted'],
      ['b.vue', 5, 'useVenixTheme', 'useJade'],
      ['b.vue', 6, '--color-background', '--jade-bg'],
    ])
  })

  it('não acusa um `--color-*` que é do próprio projeto', () => {
    expect(rules(':root { --color-primary: var(--jade-fill-primary); }\n.a { border-color: var(--color-primary); }')).toEqual([])
  })

  it('avisa sobre texto desbotado e cor misturada', () => {
    expect(rules('.a { opacity: 0.6; background: color-mix(in srgb, var(--jade-bg) 50%, transparent); }')).toEqual(['faded', 'mixed-color'])
  })

  it('lê `style="…"`, classes com valor arbitrário e SCSS aninhado, com a linha certa', () => {
    const findings = auditCode([
      { path: 'a.vue', content: '<template>\n  <p style="color: white">x</p>\n  <p class="text-[var(--jade-fill-primary)]">y</p>\n</template>' },
      { path: 'b.scss', content: '// comentário\n.a {\n  .b {\n    color: red;\n  }\n}' },
    ])
    expect(findings.map(f => [f.file, f.line, f.rule])).toEqual([['a.vue', 2, 'fixed-color'], ['a.vue', 3, 'brand-text'], ['b.scss', 4, 'fixed-color']])
  })

  it('avisa do cursor do sistema escrito à mão, que passa por cima do cursor do tema', () => {
    const content = '.mapa {\n  cursor: grab;\n}\n.mapa--arrastando {\n  cursor: grabbing !important;\n}\n.item {\n  cursor: pointer;\n}'
    const findings = css(content)
    expect(findings.map(f => [f.line, f.rule, f.severity])).toEqual([[2, 'system-cursor', 'warning'], [5, 'system-cursor', 'warning'], [8, 'system-cursor', 'warning']])
    expect(findings[0]!.message).toContain('var(--jade-cursor-grab, grab)')
  })

  it('aceita o cursor do jade, os que ele não troca e o projeto sem cursor do jade', () => {
    expect(rules('.a {\n  cursor: var(--jade-cursor-grab, grab);\n  cursor: move;\n  cursor: inherit;\n  cursor: url(/mao.png) 4 4, grab;\n}')).toEqual([])
    expect(auditCode([{ path: 'a.css', content: '.a {\n  cursor: pointer;\n}' }], { cursor: false })).toEqual([])
  })

  it('fica quieto com `jade-audit-ignore` na linha ou na de cima', () => {
    expect(rules('.a {\n  /* jade-audit-ignore: logotipo */\n  color: #fff;\n  background: #000; /* jade-audit-ignore */\n}')).toEqual([])
  })
})

describe('guia para IA', () => {
  const guide = readFileSync(new URL('../../AI.md', import.meta.url), 'utf-8')

  it('só cita variáveis que existem', () => {
    const named = [...guide.matchAll(/--jade-([a-z]+(?:-[a-z]+)*)(?![\w<-])/g)].map(match => match[1]!)
    expect(named.length).toBeGreaterThan(20)
    expect(named.filter(name => !TOKEN_NAMES.includes(name) && !(LAYER_TOKENS as readonly string[]).includes(name) && !['primary', 'secondary'].includes(name))).toEqual([])
  })

  it('as receitas dele passam no próprio auditor', () => {
    const recipes = [...guide.matchAll(/```css\n([\s\S]*?)```/g)].map(match => match[1]!).join('\n')
    expect(css(recipes)).toEqual([])
  })

  it('entra no CLAUDE.md uma vez, sem mexer no resto', () => {
    const once = withClaudeBlock('# Meu projeto\n\nRegras.\n')
    expect(once).toBe(`# Meu projeto\n\nRegras.\n\n${CLAUDE_BLOCK}\n`)
    expect(withClaudeBlock(once)).toBe(once)
    expect(withClaudeBlock('')).toBe(`${CLAUDE_BLOCK}\n`)
  })
})
