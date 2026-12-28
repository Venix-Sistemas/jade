import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Browser } from 'playwright-core'
import { loadAxe } from '../../src/shared/audit/axe'
import { auditPages, screenReport } from '../../src/shared/audit/screen'
import type { ScreenOptions } from '../../src/shared/audit/screen'
import { pageOf, servePages } from './helpers/pages'
import { launchBrowser } from './helpers/vuetify'

/** The accessibility rules of the screen audit (axe-core), on pages that are right and pages that are wrong. */

const PAGES: Record<string, string> = {
  acessivel: pageOf(`
    <h2>Section</h2><h3>Part</h3>
    <button aria-label="Close"><i class="mdi-close" aria-hidden="true"></i></button>
    <button>Save</button>
    <a href="#a" aria-label="Home page"><img src="data:," alt=""></a>
    <img src="data:," alt="A red bicycle">
    <label>Name <input placeholder="Jane"></label> <input aria-label="Search">
    <p>Read <a href="#b" class="underlined">the rules</a> before you play the next round.</p>
    <a href="#c" class="tiny" aria-label="Alone"></a>
    <div class="scroll" tabindex="0" role="region" aria-label="List"><p class="tall">Long</p></div>
  `, 'input::placeholder { color: var(--jade-text); opacity: 1; } button { min-width: 24px; min-height: 24px; } .underlined { color: var(--jade-fill-primary); } .tiny { display: block; width: 16px; height: 16px; margin: 40px; } .scroll { height: 50px; overflow: auto; } .tall { height: 400px; }'),
  inacessivel: pageOf(`
    <h3>Part</h3>
    <button class="icon"><i class="mdi-close"></i></button><button class="icon"><i class="mdi-close"></i></button><button class="icon"><i class="mdi-close"></i></button>
    <a href="#a" class="logo"><img src="data:," alt=""></a>
    <img class="photo" src="data:,">
    <input class="search"> <input class="email" placeholder="E-mail">
    <div class="tiny-row"><button class="tiny" aria-label="One"></button><button class="tiny" aria-label="Two"></button></div>
  `, '.email::placeholder { color: var(--jade-text); opacity: 1; } .icon, .logo { display: inline-block; width: 40px; height: 40px; } .tiny { width: 12px; height: 12px; padding: 0; border: 0; } .tiny-row { display: flex; }'),
  video: pageOf('<video class="clip" src="data:," controls></video>'),
  semIdioma: pageOf('').replace(' lang="en"', ''),
  // Told from the text by the color alone, and too close to it on the dark theme only
  linkSoCor: pageOf('<p>Read <a href="#b" class="link">the rules</a> before you play the next round.</p>', '.link { text-decoration: none; } [data-jade-theme="light"] .link { color: #0070c9; } [data-jade-theme="dark"] .link { color: #dddddd; }'),
  csp: pageOf('<img class="photo" src="data:,">').replace('<meta', '<meta http-equiv="content-security-policy" content="script-src \'none\'"><meta'),
  dialogo: pageOf(`
    <button id="open" onclick="document.getElementById('panel').hidden = false">Open</button>
    <div id="panel" role="dialog" aria-label="Panel" hidden><button class="close"></button></div>
  `, '#open { min-height: 24px; background: var(--jade-bg); color: var(--jade-text); } .close { width: 40px; height: 40px; }'),
}

// Each test has its own tabs, and mostly waits for the page to settle: they run side by side
describe.concurrent('acessibilidade da tela', () => {
  let browser: Browser
  let server: Awaited<ReturnType<typeof servePages>>
  beforeAll(async () => {
    [browser, server] = await Promise.all([launchBrowser(), servePages(PAGES)])
  })
  afterAll(async () => {
    await Promise.all([browser?.close(), server?.close()])
  })
  const audit = (name: string, options?: ScreenOptions) => auditPages(browser, [server.url(name)], options)
  const axe = loadAxe()
  const found = async (name: string, options?: ScreenOptions) =>
    (await audit(name, { axe, ...options })).findings.map(({ rule, severity, selector }) => [rule, severity, selector])

  it('não acusa uma página certa', async () => {
    expect(await found('acessivel')).toEqual([])
  })

  it('acusa nomes, rótulos, descrições, títulos e área de toque, com a gravidade de cada um', async () => {
    expect(await found('inacessivel')).toEqual([
      ['button-name', 'error', 'main > button.icon'],
      ['image-alt', 'error', 'main > img.photo'],
      ['label', 'error', 'main > input.search'],
      ['link-name', 'error', 'main > a.logo'],
      ['heading-order', 'warning', 'main > h3'],
      ['placeholder-label', 'warning', 'main > input.email'],
      ['target-size', 'warning', 'div.tiny-row > button.tiny'],
    ])
    expect(await found('semIdioma')).toEqual([['html-has-lang', 'error', 'html']])
  })

  it('vale para todos os temas, junta os iguais e diz como corrigir', async () => {
    const result = await audit('inacessivel', { axe })
    const button = result.findings.find(({ rule }) => rule === 'button-name')!
    expect(button).toMatchObject({ themes: ['dark', 'light'], sizes: ['desktop', 'mobile'], count: 3 })
    expect(button.fix).toMatch(/aria-label.+Guide: https:\/\/dequeuniversity\.com\/rules\/axe\/[\d.]+\/button-name$/)
    const report = screenReport(result)
    expect(report).toContain('(and 2 more like it)')
    expect(report).toContain('Problem: Buttons must have discernible text.')
    expect(report).toContain('Themes: all 2\n')
  })

  it('confere em cada tema o link que só a cor separa do texto', async () => {
    const { findings } = await audit('linkSoCor', { axe })
    expect(findings).toEqual([expect.objectContaining({ rule: 'link-in-text-block', severity: 'error', themes: ['dark'] })])
  })

  it('confere o que um clique abre, e uma página com política de segurança de conteúdo', async () => {
    expect(await found('dialogo')).toEqual([])
    expect(await found('dialogo', { open: ['#open'] })).toEqual([['button-name', 'error', 'div > button.close']])
    expect(await found('csp')).toEqual([['image-alt', 'error', 'main > img.photo']])
  })

  it('entrega a uma pessoa o que o axe-core não sabe decidir, sem contar como erro', async () => {
    const result = await audit('video', { axe })
    expect(result.findings).toEqual([])
    expect(result.review).toEqual([{ url: server.url('video'), rule: 'video-caption', selector: 'main > video.clip' }])
    expect(screenReport(result)).toContain('  video-caption  main > video.clip  ')
  })

  it('ignora com motivo, e sem o axe-core só mede o contraste', async () => {
    const result = await audit('csp', { axe, ignore: [{ rule: 'image-alt', where: '.photo', why: 'Loaded by a partner' }] })
    expect(result.findings).toEqual([])
    expect(result.ignored).toEqual([expect.objectContaining({ found: true })])
    expect((await audit('inacessivel')).findings.filter(({ rule }) => !rule.endsWith('-contrast'))).toEqual([])
  })
})
