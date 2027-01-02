import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Browser } from 'playwright-core'
import { run } from '../../src/shared/audit/cli'
import { auditPages, screenReport } from '../../src/shared/audit/screen'
import type { ScreenOptions } from '../../src/shared/audit/screen'
import { pageOf, servePages } from './helpers/pages'
import type { ServedPage } from './helpers/pages'
import { launchBrowser } from './helpers/vuetify'

/** The screen audit (`venix-jade audit --url`) on pages that are right and pages that are wrong. */

const HINT = '.hint { color: var(--jade-bg); }'
const signedIn = (cookie = '') => cookie.includes('user=jane')

// A header with its navigation and its actions, each drawn by the page's own style
const KEY = 'display: inline-block; padding: 10px 16px; border-radius: 10px; text-decoration: none;'
const bar = (style: string, { nav = '', actions = '<button class="action">Book</button>' } = {}) => pageOf(`
  <header>
    <a class="skip" href="#top">Skip to the content</a>
    <nav><a class="link" href="#a">Services</a> <a class="link" href="#b">Team</a> <a class="link here" aria-current="true" href="#c">Map</a> ${nav}</nav>
    ${actions}
  </header>
`, `a, button { font: inherit; border: 0; color: var(--jade-text); background: none; } .name { position: absolute; width: 1px; height: 1px; overflow: hidden; } .skip { position: absolute; left: -999px; ${KEY} background: var(--jade-bg-active); } .action { ${KEY} background: var(--jade-fill-primary); color: var(--jade-on-primary); } ${style}`)

const PAGES: Record<string, ServedPage> = {
  // Only the color tells them apart, and not even that
  soCor: bar(`.link { ${KEY} background: var(--jade-bg-active); }`),
  iguais: bar(`.link, .action { ${KEY} background: var(--jade-bg-active); color: var(--jade-text); }`),
  linkDeAcao: bar(`.link { ${KEY} background: var(--jade-bg-active); }`, { actions: '<a class="action" href="#book">Book</a>' }),
  botaoNoMenu: bar(`.link { ${KEY} background: var(--jade-bg-active); }`, { nav: '<button class="action">Book</button>', actions: '' }),
  linkNoMenu: bar(`.link { ${KEY} background: var(--jade-bg-active); }`, { nav: '<a class="action" href="#book">Book</a>', actions: '' }),
  // Each function has a shape of its own
  textoEAcao: bar('.link { padding: 10px 16px; }', { nav: '<a class="action" href="#book">Book</a>' }),
  menuEmTexto: bar('.link { padding: 10px 16px; }'),
  menuAtual: bar(`.here { ${KEY} background: var(--jade-fill-primary); color: var(--jade-on-primary); }`),
  trilho: bar(`nav { display: inline-block; border-radius: 99px; background: var(--jade-bg-active); } .link { ${KEY} border-radius: 99px; }`),
  outraCurva: bar(`.link { ${KEY} border-radius: 99px; background: var(--jade-bg-active); }`),
  soContorno: bar(`.link { ${KEY} border: 1px solid var(--jade-border-strong); }`),
  // What only opens more of the menu is navigation too, and an icon alone has no shape to confuse
  submenu: bar(`.link { ${KEY} background: var(--jade-bg-active); }`, { nav: '<button class="action" aria-expanded="false">More</button>', actions: '<button class="action" aria-label="Theme">☀<span class="name">Theme</span></button>' }),
  certa: pageOf(`
    <p>Text</p>
    <p style="color: var(--jade-text-muted)">Muted</p>
    <p style="background: var(--jade-fill-primary); color: var(--jade-on-primary)">Filled</p>
    <label>Name <input class="field" placeholder="Jane"></label>
    <button disabled style="color: #999; background: #aaa">Disabled</button>
    <span class="iconify" data-jade-audit-skip style="display: inline-block; width: 16px; height: 16px; color: var(--jade-bg)"></span>
  `, '.field { background: transparent; color: inherit; border: 1px solid var(--jade-border-strong); } .field::placeholder { color: var(--jade-text-muted); opacity: 1; }'),
  // Legible on the dark theme only
  umTema: pageOf('<p class="hint">Hint</p>', '.hint { color: #b0b0b0; }'),
  // Legible on neither
  todos: pageOf('<p class="hint">Hint</p>', '.hint { color: var(--jade-bg); }'),
  celular: pageOf('<p class="hint">Hint</p>', '@media (max-width: 600px) { .hint { color: var(--jade-bg); } }'),
  // Short of the minimum on both, worse on the light one
  pior: pageOf('<p class="hint">Hint</p>', '[data-jade-theme="light"] .hint { color: #cccccc; } [data-jade-theme="dark"] .hint { color: #666666; }'),
  cada: pageOf(`
    <p class="text">Text</p>
    <span class="iconify mdi-home"></span>
    <label>Name <input class="field" placeholder="Jane"></label>
  `, '.text, .iconify { color: var(--jade-bg); } .iconify { display: inline-block; width: 16px; height: 16px; } .field { background: transparent; border: 1px solid var(--jade-bg); } .field::placeholder { color: var(--jade-bg); opacity: 1; }'),
  pinos: pageOf('<div class="map"><p class="hint">Pin</p></div><p class="hint other">Hint</p>', HINT),
  privada: ({ headers }) => signedIn(headers.cookie) ? pageOf('<p class="hint">Private</p>', HINT) : '/entrar?token=abc',
  proibida: ({ headers }) => signedIn(headers.cookie) ? pageOf('') : 403,
  entrar: pageOf('<label>Password <input type="password" style="background: var(--jade-bg); color: inherit; border: 1px solid var(--jade-border-strong)"></label>'),
  titulos: pageOf('<h3>Part</h3>'),
  idioma: () => '/certa',
  semDescricao: pageOf('<img src="data:,">'),
  menu: pageOf(`
    <button id="desktop-menu" onclick="document.getElementById('panel').hidden = false">Menu</button>
    <div id="panel" hidden><p class="hint">Hint</p></div>
    <script>addEventListener('keydown', event => { if (event.key === 'Escape') document.getElementById('panel').hidden = true })</script>
  `, '.hint { color: var(--jade-bg); } #desktop-menu { background: var(--jade-bg); color: var(--jade-text); } @media (max-width: 600px) { #desktop-menu { display: none; } }'),
}

// Each test has its own tabs, and mostly waits for the page to settle: they run side by side
describe.concurrent('conferência da tela', () => {
  let browser: Browser
  let server: Awaited<ReturnType<typeof servePages>>
  beforeAll(async () => {
    [browser, server] = await Promise.all([launchBrowser(), servePages(PAGES)])
  })
  afterAll(async () => {
    await Promise.all([browser?.close(), server?.close()])
  })
  const audit = (name: string, options?: ScreenOptions) => auditPages(browser, [server.url(name)], options)

  it('não acusa uma página certa, nem o que está desativado ou marcado para pular', async () => {
    const { findings, themes, sizes } = await audit('certa')
    expect(findings).toEqual([])
    expect(themes).toEqual(['dark', 'light'])
    expect(sizes).toEqual(['desktop', 'mobile'])
  })

  it('dá a regra e a gravidade de cada tipo de contraste', async () => {
    const { findings } = await audit('cada')
    expect(findings.map(({ rule, severity }) => [rule, severity]).sort()).toEqual([
      ['icon-contrast', 'error'],
      ['outline-contrast', 'error'],
      ['placeholder-contrast', 'error'],
      ['text-contrast', 'error'],
    ])
  })

  it('junta os temas e os tamanhos num achado só, e diz quais são', async () => {
    const todos = await audit('todos')
    expect(todos.findings).toHaveLength(1)
    expect(todos.findings[0]).toMatchObject({ url: server.url('todos'), selector: 'main > p.hint', sizes: ['desktop', 'mobile'], themes: ['dark', 'light'] })
    const umTema = await audit('umTema')
    expect(umTema.findings).toEqual([expect.objectContaining({ themes: ['light'], sizes: ['desktop', 'mobile'] })])
  })

  it('acha o que só aparece no celular, e confere um tamanho só quando pedido', async () => {
    expect((await audit('celular')).findings).toEqual([expect.objectContaining({ rule: 'text-contrast', sizes: ['mobile'] })])
    expect((await audit('celular', { sizes: ['desktop'] })).findings).toEqual([])
  })

  it('mostra as cores do pior tema', async () => {
    const [finding] = (await audit('pior')).findings
    expect(finding).toMatchObject({ worstTheme: 'light', color: '#CCCCCC', background: '#FFFFFF', themes: ['dark', 'light'] })
    expect(finding!.message).toContain(`${finding!.ratio}:1`)
  })

  it('confere o que um clique abre, mesmo que o botão só exista num tamanho', async () => {
    expect((await audit('menu')).findings).toEqual([])
    expect((await audit('menu', { open: ['#desktop-menu'] })).findings).toEqual([expect.objectContaining({ sizes: ['desktop'] })])
    await expect(audit('menu', { open: ['#nada'] })).rejects.toThrow('#nada')
  })

  describe('navegação e ação com a mesma forma', () => {
    it.each(['soCor', 'iguais', 'linkDeAcao', 'botaoNoMenu', 'linkNoMenu'])('avisa uma vez por menu: %s', async (name) => {
      const { findings } = await audit(name)
      expect(findings).toEqual([expect.objectContaining({ rule: 'same-shape', severity: 'warning', text: 'Services', sizes: ['desktop', 'mobile'], themes: ['dark', 'light'] })])
      expect(findings[0]!.message).toContain('"Book"')
    })

    it('diz se a cor é a única diferença', async () => {
      expect((await audit('soCor')).findings[0]!.message).toContain('only the color')
      expect((await audit('iguais')).findings[0]!.message).not.toContain('only the color')
    })

    it.each(['menuEmTexto', 'textoEAcao', 'menuAtual', 'trilho', 'outraCurva', 'soContorno', 'submenu'])('não acusa formas diferentes: %s', async (name) => {
      expect((await audit(name)).findings).toEqual([])
    })

    it('fica de fora pelo menu ou pela ação', async () => {
      for (const where of ['nav', '.action']) {
        const entry = { rule: 'same-shape', where, why: 'The brand asks for it' }
        const result = await audit('soCor', { ignore: [entry] })
        expect(result.findings).toEqual([])
        expect(result.ignored).toEqual([{ ...entry, found: true }])
      }
    })
  })

  describe('achados que o projeto mantém', () => {
    const entry = { rule: 'text-contrast' as const, where: '.map', why: 'The art of the map' }

    it('deixa de fora só o que a regra e o seletor pegam, e diz o motivo', async () => {
      const result = await audit('pinos', { ignore: [entry] })
      expect(result.findings.map(finding => finding.selector)).toEqual(['main > p.hint.other'])
      expect(result.ignored).toEqual([{ ...entry, found: true }])
      expect(screenReport(result)).toContain('text-contrast  .map  The art of the map')
    })

    it('não vale para outra regra, e avisa do que não achou', async () => {
      const result = await audit('pinos', { ignore: [{ ...entry, rule: 'icon-contrast' }] })
      expect(result.findings).toHaveLength(2)
      expect(screenReport(result)).toContain('icon-contrast  .map  not found on these pages')
    })

    it('acusa um seletor que não é CSS', async () => {
      await expect(audit('pinos', { ignore: [{ ...entry, where: '.map[' }] })).rejects.toThrow('".map["')
    })
  })

  describe('página que exige login', () => {
    const folder = mkdtempSync(join(tmpdir(), 'jade-session-'))
    const session = join(folder, 'user.json')
    beforeAll(() => {
      const cookie = { name: 'user', value: 'jane', domain: '127.0.0.1', path: '/', expires: -1, httpOnly: true, secure: false, sameSite: 'Lax' }
      writeFileSync(session, JSON.stringify({ cookies: [cookie], origins: [] }))
      writeFileSync(join(folder, 'velha.json'), JSON.stringify({ cookies: [], origins: [] }))
    })
    afterAll(() => rmSync(folder, { recursive: true, force: true }))

    it('com a sessão salva, confere a página de dentro', async () => {
      expect((await audit('privada', { session })).findings).toEqual([expect.objectContaining({ text: 'Private' })])
      expect((await audit('proibida', { session })).findings).toEqual([])
    })

    it('sem sessão, para em vez de conferir a tela de login, sem mostrar a query', async () => {
      const error = await audit('privada').catch((error: Error) => error) as Error
      expect(error.message).toContain('/entrar, which looks like a sign-in. Pass a saved session')
      expect(error.message).not.toContain('abc')
      await expect(audit('proibida')).rejects.toThrow('answered 403')
    })

    it('com a sessão vencida, diz para salvar outra', async () => {
      await expect(audit('privada', { session: join(folder, 'velha.json') })).rejects.toThrow('probably expired')
    })

    it('confere a própria tela de login quando é ela que foi pedida', async () => {
      expect((await audit('entrar')).findings).toEqual([])
    })
  })

  it('segue um endereço que leva a outro, e diz qual conferiu', async () => {
    const result = await audit('idioma')
    expect(result.redirects).toEqual([{ url: server.url('idioma'), to: server.url('certa') }])
    expect(screenReport(result)).toContain('that is the page checked')
  })

  it('o relatório diz a página, o elemento, o problema, a correção, o tamanho e os temas', async () => {
    const report = screenReport(await audit('umTema'))
    for (const part of [server.url('umTema'), 'error  text-contrast', 'Element: main > p.hint  "Hint"', 'needs 4.5:1', 'Fix: Use var(--jade-text)', 'Screen size: desktop, mobile', 'Themes: 1 of 2, light', 'Screen: 1 error, 0 warnings, over 2 theme variants on desktop and mobile.']) {
      expect(report).toContain(part)
    }
    expect(screenReport(await audit('todos'))).toContain('Themes: all 2 (worst: ')
  })

  // Alone: it listens to the console
  it('o comando termina com 1 só quando há erro', { concurrent: false }, async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const cwd = vi.spyOn(process, 'cwd')
    try {
      expect(await run(['audit', '--no-code', '--size', 'desktop', '--url', server.url('certa')])).toBe(0)
      expect(await run(['audit', '--no-code', '--json', '--size', 'desktop', '--url', server.url('umTema')])).toBe(1)
      expect(JSON.parse(log.mock.lastCall![0]).screen).toEqual([expect.objectContaining({ rule: 'text-contrast', severity: 'error', sizes: ['desktop'] })])
      expect(await run(['audit', '--no-code', '--size', 'tablet', '--url', server.url('certa')])).toBe(1)
      expect(error).toHaveBeenLastCalledWith('--size is one of: desktop, mobile')

      // A heading out of order is only a warning
      expect(await run(['audit', '--no-code', '--json', '--size', 'desktop', '--url', server.url('titulos')])).toBe(0)
      expect(JSON.parse(log.mock.lastCall![0]).screen).toEqual([expect.objectContaining({ rule: 'heading-order', severity: 'warning' })])
      expect(await run(['audit', '--no-code', '--no-a11y', '--size', 'desktop', '--url', server.url('semDescricao')])).toBe(0)

      // The project's `jade.audit.json`: the entry with no reason is reported, and doesn't count
      cwd.mockReturnValue(fileURLToPath(new URL('../fixtures/audit', import.meta.url)))
      expect(await run(['audit', '--no-code', '--json', '--size', 'desktop', '--url', server.url('pinos')])).toBe(1)
      const { screen, ignored } = JSON.parse(log.mock.lastCall![0])
      expect(screen).toEqual([expect.objectContaining({ selector: 'main > p.hint.other' })])
      expect(ignored).toEqual([expect.objectContaining({ where: '.map', found: true })])
      expect(error).toHaveBeenLastCalledWith(expect.stringContaining('`ignore[1]` doesn\'t count'))
    }
    finally {
      cwd.mockRestore()
      log.mockRestore()
      error.mockRestore()
    }
  })
})
