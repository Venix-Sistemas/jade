import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Browser } from 'playwright-core'
import { run } from '../../src/shared/audit/cli'
import { auditPages, screenReport } from '../../src/shared/audit/screen'
import type { ScreenOptions } from '../../src/shared/audit/screen'
import { pageOf, servePages } from './helpers/pages'
import { launchBrowser } from './helpers/vuetify'

/** The screen audit (`venix-jade audit --url`) on pages that are right and pages that are wrong. */

const PAGES: Record<string, string> = {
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
  menu: pageOf(`
    <button id="desktop-menu" onclick="document.getElementById('panel').hidden = false">Menu</button>
    <div id="panel" hidden><p class="hint">Hint</p></div>
    <script>addEventListener('keydown', event => { if (event.key === 'Escape') document.getElementById('panel').hidden = true })</script>
  `, '.hint { color: var(--jade-bg); } #desktop-menu { background: var(--jade-bg); color: var(--jade-text); } @media (max-width: 600px) { #desktop-menu { display: none; } }'),
}

describe('conferência da tela', () => {
  let browser: Browser
  let server: Awaited<ReturnType<typeof servePages>>
  beforeAll(async () => {
    [browser, server] = await Promise.all([launchBrowser(), servePages(PAGES)])
  })
  afterAll(async () => {
    await Promise.all([browser?.close(), server?.close()])
  })
  const audit = (name: string, options?: ScreenOptions) => auditPages(browser, [server.url(name)], options)

  it.concurrent('não acusa uma página certa, nem o que está desativado ou marcado para pular', async () => {
    const { findings, themes, sizes } = await audit('certa')
    expect(findings).toEqual([])
    expect(themes).toEqual(['dark', 'light'])
    expect(sizes).toEqual(['desktop', 'mobile'])
  })

  it.concurrent('dá a regra e a gravidade de cada tipo de contraste', async () => {
    const { findings } = await audit('cada')
    expect(findings.map(({ rule, severity }) => [rule, severity]).sort()).toEqual([
      ['icon-contrast', 'error'],
      ['outline-contrast', 'error'],
      ['placeholder-contrast', 'error'],
      ['text-contrast', 'error'],
    ])
  })

  it.concurrent('junta os temas e os tamanhos num achado só, e diz quais são', async () => {
    const todos = await audit('todos')
    expect(todos.findings).toHaveLength(1)
    expect(todos.findings[0]).toMatchObject({ url: server.url('todos'), selector: 'main > p.hint', sizes: ['desktop', 'mobile'], themes: ['dark', 'light'] })
    const umTema = await audit('umTema')
    expect(umTema.findings).toEqual([expect.objectContaining({ themes: ['light'], sizes: ['desktop', 'mobile'] })])
  })

  it.concurrent('acha o que só aparece no celular, e confere um tamanho só quando pedido', async () => {
    expect((await audit('celular')).findings).toEqual([expect.objectContaining({ rule: 'text-contrast', sizes: ['mobile'] })])
    expect((await audit('celular', { sizes: ['desktop'] })).findings).toEqual([])
  })

  it.concurrent('mostra as cores do pior tema', async () => {
    const [finding] = (await audit('pior')).findings
    expect(finding).toMatchObject({ worstTheme: 'light', color: '#CCCCCC', background: '#FFFFFF', themes: ['dark', 'light'] })
    expect(finding!.message).toContain(`${finding!.ratio}:1`)
  })

  it.concurrent('confere o que um clique abre, mesmo que o botão só exista num tamanho', async () => {
    expect((await audit('menu')).findings).toEqual([])
    expect((await audit('menu', { open: ['#desktop-menu'] })).findings).toEqual([expect.objectContaining({ sizes: ['desktop'] })])
    await expect(audit('menu', { open: ['#nada'] })).rejects.toThrow('#nada')
  })

  it.concurrent('o relatório diz a página, o elemento, o problema, a correção, o tamanho e os temas', async () => {
    const report = screenReport(await audit('umTema'))
    for (const part of [server.url('umTema'), 'error  text-contrast', 'Element: main > p.hint  "Hint"', 'needs 4.5:1', 'Fix: Use var(--jade-text)', 'Screen size: desktop, mobile', 'Themes: 1 of 2, light', 'Screen: 1 error, 0 warnings, over 2 theme variants on desktop and mobile.']) {
      expect(report).toContain(part)
    }
    expect(screenReport(await audit('todos'))).toContain('Themes: all 2 (worst: ')
  })

  // Alone: it listens to the console
  it('o comando termina com 1 só quando há erro', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      expect(await run(['audit', '--no-code', '--size', 'desktop', '--url', server.url('certa')])).toBe(0)
      expect(await run(['audit', '--no-code', '--json', '--size', 'desktop', '--url', server.url('umTema')])).toBe(1)
      expect(JSON.parse(log.mock.lastCall![0]).screen).toEqual([expect.objectContaining({ rule: 'text-contrast', severity: 'error', sizes: ['desktop'] })])
      expect(await run(['audit', '--no-code', '--size', 'tablet', '--url', server.url('certa')])).toBe(1)
      expect(error).toHaveBeenLastCalledWith('--size is one of: desktop, mobile')
    }
    finally {
      log.mockRestore()
      error.mockRestore()
    }
  })
})
