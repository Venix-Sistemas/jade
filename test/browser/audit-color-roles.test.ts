import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Browser } from 'playwright-core'
import { auditPages, screenReport } from '../../src/shared/audit/screen'
import type { ScreenOptions } from '../../src/shared/audit/screen'
import { pageOf, servePages } from './helpers/pages'
import { launchBrowser } from './helpers/vuetify'

/** One color, one function: what the screen audit says of the colors the project declares. */

const CSS = `
  [data-jade-theme="light"] { --jade-fill-secondary: #a03000; --jade-fill-accent: #0b5cb4; --jade-bg-primary: #dcebfa; --jade-text-primary: #0b5cad; --jade-bg-secondary: #fbe6dc; --jade-text-secondary: #a03000; }
  [data-jade-theme="dark"] { --jade-fill-secondary: #ffb38a; --jade-fill-accent: #8fe08f; --jade-bg-primary: #14283c; --jade-text-primary: #7fb8f0; --jade-bg-secondary: #3c2014; --jade-text-secondary: #ffb38a; }
  .main { background: var(--jade-fill-primary); color: var(--jade-on-primary); }
  .slider, .badge, .chart, .tag { display: block; width: 200px; min-height: 20px; }
  .track { height: 6px; } .thumb { width: 14px; height: 14px; }
  .primary { background: var(--jade-fill-primary); } .secondary { background: var(--jade-fill-secondary); } .accent { background: var(--jade-fill-accent); }
  .gray { background: var(--jade-text-muted); }
  .faded { opacity: .38; }
`
const page = (body: string) => pageOf(body, CSS)
const slider = (color: string) => `<div class="slider"><div class="track faded ${color}" style="height: 18px"></div><div class="track ${color}"></div><div class="thumb ${color}"></div></div>`
const ACTION = '<button class="main">Save</button>'

const PAGES: Record<string, string> = {
  certa: page(`
    ${ACTION}<button class="main">Send</button>
    ${slider('secondary')}
    <div class="primary" style="height: 20px"></div>
    <div class="badge gray"></div><div class="chart gray"></div>
    <div class="tag"><h2>Card</h2><p>Text</p><button style="background: var(--jade-fill-primary); color: var(--jade-on-primary)">Not the card's</button></div>
    <div class="badge primary" style="display: none"></div>
    <button class="chart primary" disabled>Off</button>
    <div class="badge" style="background: linear-gradient(red, blue)"></div>
  `),
  igual: page(`${ACTION}${slider('primary')}`),
  perto: page(`${ACTION}<div class="badge accent"></div>`),
  suave: page(`<span class="tag" style="background: var(--jade-bg-primary); color: var(--jade-text-primary)">New item</span><span class="badge" style="background: var(--jade-bg-secondary); color: var(--jade-text-secondary)">Old item</span>`),
  texto: page(`<span class="tag" style="background: var(--jade-bg-primary); color: var(--jade-text-primary)">New item</span><span class="badge" style="border: 2px solid var(--jade-text-primary)">Old item</span>`),
  html: page(`${ACTION.replace('<button', '<button data-jade-role="main-action"')}<div data-jade-role="chart" class="primary" style="height: 20px"></div>`),
  abre: page(`${ACTION}<button id="open" onclick="document.querySelector('#menu').hidden = false">Open</button><div id="menu" hidden><div class="badge primary"></div></div>`),
}

const ROLES: ScreenOptions['colorRoles'] = [
  { name: 'main-action', color: 'primary', where: ['.main'] },
  { name: 'slider', color: 'secondary', where: ['.slider'] },
  { name: 'badge', color: 'accent', where: ['.badge'] },
  { name: 'chart', color: 'info', where: ['.chart'] },
  { name: 'tag', color: 'success', where: ['.tag'] },
]

describe.concurrent('cor repetida em funções diferentes', () => {
  let browser: Browser
  let server: Awaited<ReturnType<typeof servePages>>
  beforeAll(async () => {
    [browser, server] = await Promise.all([launchBrowser(), servePages(PAGES)])
  })
  afterAll(async () => {
    await Promise.all([browser?.close(), server?.close()])
  })
  const audit = (name: string, options?: ScreenOptions) => auditPages(browser, [server.url(name)], { colorRoles: ROLES, ...options })
  const found = async (name: string, options?: ScreenOptions) => (await audit(name, options)).findings
    .filter(({ rule }) => rule === 'repeated-color')
    .map(({ severity, roles, selector, themes }) => [severity, ...roles!, selector, themes])

  it('não acusa a mesma função repetida, cinzas, peças sem função, botão dentro de um card, o escondido, o desligado nem degradê', async () => {
    expect(await found('certa')).toEqual([])
  })

  it('acusa a mesma cor em duas funções, sempre como aviso, e diz tudo no relatório', async () => {
    const result = await audit('igual')
    expect(result.findings).toEqual([expect.objectContaining({
      rule: 'repeated-color', severity: 'warning', roles: ['main-action', 'slider'], selector: 'main > div.slider', sizes: ['desktop', 'mobile'], themes: ['dark', 'light'],
      fix: '`slider` is declared as `secondary`: paint it with var(--jade-fill-secondary).',
    })])
    const report = screenReport(result)
    for (const part of [server.url('igual'), 'warning  repeated-color', 'Element: main > div.slider', '--jade-fill-primary', 'Screen size: desktop, mobile', 'Themes: all 2', '0 errors, 1 warning']) expect(report).toContain(part)
  })

  it('acusa cores próximas demais só no tema em que são', async () => {
    expect(await found('perto')).toEqual([['warning', 'main-action', 'badge', 'main > div.badge.accent', ['light']]])
  })

  it('num fundo suave, compara a cor do texto, da borda ou do ícone', async () => {
    expect(await found('suave')).toEqual([])
    expect(await found('texto')).toEqual([['warning', 'badge', 'tag', 'main > span.tag', ['dark', 'light']]])
  })

  it('lê a função do HTML, que vale sem o arquivo e antes dele', async () => {
    expect(await found('html', { colorRoles: [] })).toEqual([['warning', 'chart', 'main-action', 'main > button.main', ['dark', 'light']]])
  })

  it('confere também o que se abre', async () => {
    expect(await found('abre')).toEqual([])
    expect(await found('abre', { open: ['#open'] })).toEqual([['warning', 'main-action', 'badge', 'div > div.badge.primary', ['dark', 'light']]])
  })

  it('ignora com motivo, e fica desligada sem declaração', async () => {
    const result = await audit('igual', { ignore: [{ rule: 'repeated-color', where: '.slider', why: 'The brand asks for it' }] })
    expect(result.findings).toEqual([])
    expect(result.ignored).toEqual([expect.objectContaining({ found: true })])
    expect(await found('igual', { colorRoles: [] })).toEqual([])
  })

  it('para num seletor que não é CSS', async () => {
    await expect(audit('igual', { colorRoles: [{ name: 'x', where: ['..x'] }] })).rejects.toThrow('"..x" isn\'t a CSS selector')
  })
})
