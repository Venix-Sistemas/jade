import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Browser } from 'playwright-core'
import { auditPages } from '../../src/shared/audit/screen'
import type { ScreenOptions } from '../../src/shared/audit/screen'
import { pageOf, servePages } from './helpers/pages'
import { launchBrowser } from './helpers/vuetify'

/** The keyboard part of the screen audit: what Tab reaches, where it gets stuck and whether the focus shows. */

const RING = ':focus-visible { outline: 2px solid var(--jade-fill-primary); outline-offset: 2px; } button, .box { min-width: 80px; min-height: 30px; background: var(--jade-bg); color: var(--jade-text); border: 1px solid var(--jade-border-strong); } .pointer { cursor: pointer; }'
const onClick = (selector: string) => `<script>document.querySelector('${selector}').addEventListener('click', () => {})</script>`

const PAGES: Record<string, string> = {
  certa: pageOf(`
    <button>Save</button> <a href="#a">Link</a>
    <div class="box pointer" role="button" tabindex="0" id="good">Div</div>${onClick('#good')}
    <fieldset><label><input type="radio" name="r" checked> A</label><label><input type="radio" name="r"> B</label></fieldset>
    <div role="tablist"><button role="tab" aria-selected="true">One</button><button role="tab" aria-selected="false" tabindex="-1">Two</button></div>
    <label class="pointer" id="label">Name <input></label>${onClick('#label')}
    <div class="pointer" id="card"><a href="#b">Card</a></div>${onClick('#card')}
    <div><input aria-label="City"><button tabindex="-1" aria-label="Open the list">v</button></div>
    <button disabled style="cursor: pointer">Off</button>
    <div class="pointer" id="icon-of" aria-hidden="true">x</div>${onClick('#icon-of')}
    <div class="box" id="listens">Only listens</div>${onClick('#listens')}
    <div class="drawer"><button tabindex="-1">Closed</button></div>
  `, `${RING} .drawer { position: fixed; left: 0; top: 0; transform: translateX(-110%); }`),
  fora: pageOf(`
    <button>Save</button>
    <div class="box pointer" id="listener">Listener</div>${onClick('#listener')}
    <span class="pointer tag" onclick="void 0"><b class="pointer">Attribute</b></span>
    <button class="skipped" tabindex="-1">Taken out</button>
  `, RING),
  presaNoCampo: pageOf(`
    <button>Before</button><textarea class="editor" onkeydown="if (event.key === 'Tab') event.preventDefault()"></textarea><button>After</button>
  `, RING),
  presaEmVolta: pageOf(`
    <button class="first">First</button><button class="last" onkeydown="if (event.key === 'Tab') { event.preventDefault(); document.querySelector('.first').focus() }">Last</button><button>After</button>
  `, RING),
  janela: pageOf(`
    <button id="open" onclick="const d = document.querySelector('dialog'); d.showModal(); d.querySelector('button').focus()">Open</button><button>Behind</button>
    <dialog><button>Yes</button><button>No</button><div class="box pointer" id="lost">Lost</div>${onClick('#lost')}</dialog>
  `, `${RING} dialog { background: var(--jade-bg); }`),
  foco: pageOf(`
    <button class="good">Good</button>
    <button class="none">None</button>
    <button class="same">Same color</button>
    <div class="cut"><button class="inside">Cut</button></div>
    <button class="light-only">Light only</button>
    <button class="weak">Weak</button>
    <input class="caret" aria-label="Name">
    <label class="switch"><input type="checkbox"> <span>Switch</span></label>
  `, `${RING}
    .none:focus-visible, .weak:focus-visible, .caret:focus-visible { outline: none; }
    .same:focus-visible { outline-color: var(--jade-bg); }
    .cut { overflow: hidden; width: fit-content; } .cut button { display: block; }
    [data-jade-theme="dark"] .light-only:focus-visible { outline: none; }
    [data-jade-theme="light"] .weak:focus-visible { background: #e4e4e4; } [data-jade-theme="dark"] .weak:focus-visible { background: #303030; }
    .switch input { position: absolute; opacity: 0; width: 1px; height: 1px; } .switch input:focus-visible + span { outline: 2px solid var(--jade-text); }`),
}

// Each test has its own tabs, and mostly waits for the page to settle: they run side by side
describe.concurrent('teclado na conferência da tela', () => {
  let browser: Browser
  let server: Awaited<ReturnType<typeof servePages>>
  beforeAll(async () => {
    [browser, server] = await Promise.all([launchBrowser(), servePages(PAGES)])
  })
  afterAll(async () => {
    await Promise.all([browser?.close(), server?.close()])
  })
  const audit = async (name: string, options?: ScreenOptions) =>
    (await auditPages(browser, [server.url(name)], { keyboard: true, ...options }))
  const found = async (name: string, options?: ScreenOptions) =>
    (await audit(name, options)).findings.map(({ rule, severity, selector }) => [rule, severity, selector])

  it('não acusa uma página certa: setas em abas e opções, rótulos, atalhos do campo e o que está fechado', async () => {
    expect(await found('certa')).toEqual([])
  })

  it('acusa o que se clica e a tecla Tab não alcança', async () => {
    expect(await found('fora')).toEqual([
      ['keyboard-unreachable', 'error', 'main > button.skipped'],
      ['keyboard-unreachable', 'error', 'main > div.box.pointer'],
      ['keyboard-unreachable', 'error', 'main > span.pointer.tag'],
    ])
    const { findings } = await audit('fora')
    expect(findings[0]).toMatchObject({ sizes: ['desktop', 'mobile'], themes: ['dark', 'light'] })
  })

  it('acusa o foco preso num campo ou em volta, uma vez só', async () => {
    expect(await found('presaNoCampo')).toEqual([['keyboard-trap', 'error', 'main > textarea.editor']])
    expect(await found('presaEmVolta')).toEqual([['keyboard-trap', 'error', 'main > button.first']])
  })

  it('deixa a janela modal prender o foco, e confere só o que está nela', async () => {
    expect(await found('janela')).toEqual([])
    expect(await found('janela', { open: ['#open'] })).toEqual([['keyboard-unreachable', 'error', 'dialog > div.box.pointer']])
  })

  it('acusa o foco que não aparece, em cada tema, também o cortado e o da cor do fundo', async () => {
    const { findings } = await audit('foco')
    expect(findings.map(({ rule, severity, selector, themes }) => [rule, severity, selector, themes])).toEqual([
      ['focus-visible', 'error', 'div.cut > button.inside', ['dark', 'light']],
      ['focus-visible', 'error', 'main > button.light-only', ['dark']],
      ['focus-visible', 'error', 'main > button.none', ['dark', 'light']],
      ['focus-visible', 'error', 'main > button.same', ['dark', 'light']],
      ['focus-contrast', 'warning', 'main > button.weak', ['dark', 'light']],
      // The text cursor shows, and only it
      ['focus-contrast', 'warning', 'main > input.caret', ['dark', 'light']],
    ])
  })

  it('ignora com motivo só a regra pedida', async () => {
    const why = 'The partner\'s widget'
    const result = await audit('fora', { ignore: [{ rule: 'keyboard-unreachable', where: '.tag', why }, { rule: 'focus-visible', where: '.skipped', why }] })
    expect(result.findings.map(({ selector }) => selector)).toEqual(['main > button.skipped', 'main > div.box.pointer'])
    expect(result.ignored.map(({ found }) => found)).toEqual([true, false])
  })

  it('não confere o teclado sem ser pedido', async () => {
    expect((await auditPages(browser, [server.url('fora')])).findings).toEqual([])
  })
})
