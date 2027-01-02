import { fileURLToPath } from 'node:url'
import { describe, it, expect, afterEach } from 'vitest'
import { setup, url, getBrowser } from '@nuxt/test-utils/e2e'
import type { BrowserContext, BrowserContextOptions, Page } from 'playwright-core'
import { AXE_OFF, loadAxe } from '../../src/shared/audit/axe'
import { auditWithAxe, settle } from '../../src/shared/audit/page'
import { openKeyboard } from '../../src/shared/audit/keyboard'
import { LAUNCH } from './helpers/vuetify'
import { contrastRatio } from '../../src/shared/utils/contrast'

/**
 * What only a browser shows: the theme the visitor sees before Vue hydrates,
 * what survives a reload, the clock-driven seasonal theme, the switcher by
 * keyboard, and one tab following another. Locally it drives the Edge that is
 * already installed; CI installs Chromium.
 */
describe('theme in a browser', async () => {
  await setup({
    rootDir: fileURLToPath(new URL('../fixtures/browser', import.meta.url)),
    browser: true,
    browserOptions: { type: 'chromium', launch: LAUNCH },
  })

  const COOKIE = { preference: 'venix-theme-preference', mode: 'venix-theme-mode' }
  const CONSENT = JSON.stringify({ functionality: true })
  const contexts: BrowserContext[] = []

  async function newContext(options: BrowserContextOptions = {}): Promise<BrowserContext> {
    const context = await (await getBrowser()).newContext({ baseURL: url('/'), locale: 'en-US', ...options })
    contexts.push(context)
    return context
  }

  afterEach(async () => {
    await Promise.all(contexts.splice(0).map(context => context.close()))
  })

  /** A day with no season running, the project's own included. */
  const OFF_SEASON = '2026-07-10T12:00:00'

  /**
   * A visitor who saved the automatic theme and mode earlier: the project default is `dark`, so these cookies are what make the page follow the system and the season.
   * The season is the one of `time`, set on the browser's clock, which keeps running from there. The server renders with the real date, but the pre-hydration script and the app resolve the theme again with the browser's.
   */
  const followSystem = async (context: BrowserContext, time = OFF_SEASON) => {
    await context.clock.install({ time: new Date(time) })
    await context.addCookies([
      { name: COOKIE.preference, value: 'system', url: url('/') },
      { name: COOKIE.mode, value: 'system', url: url('/') },
    ])
  }

  /** Gives consent before any page script runs, the way a cookie banner would have in an earlier visit. */
  const grantConsent = (context: BrowserContext) =>
    context.addInitScript((value) => { localStorage.setItem('venix-cookie-consent', value) }, CONSENT)

  const dataTheme = (page: Page) => page.evaluate(() => document.documentElement.dataset.jadeTheme)
  const state = async (page: Page) => (await page.locator('#state').textContent())?.trim() ?? ''

  async function openMenu(page: Page) {
    await page.getByRole('button', { name: 'Website color' }).click()
    await page.getByRole('menu').waitFor()
  }

  /** The mode group of the menu: `Light`, `Dark` or `Automatic`. */
  const pickMode = async (page: Page, name: string) => {
    await openMenu(page)
    await page.getByRole('menuitemradio', { name }).click()
  }

  describe('before hydration', () => {
    // Blocking the app's scripts leaves what the server rendered plus the
    // inline script: that is the theme on the first paint, before Vue exists.
    async function firstPaint(context: BrowserContext) {
      const page = await context.newPage()
      await page.route('**/_nuxt/**', route => route.abort())
      await page.goto('/')
      return dataTheme(page)
    }

    it.each(['light', 'dark'] as const)('deve seguir o %s do sistema quando o visitante escolheu o modo automático', async (scheme) => {
      const context = await newContext({ colorScheme: scheme })
      await context.addCookies([
        { name: COOKIE.preference, value: 'venix', url: url('/') },
        { name: COOKIE.mode, value: 'system', url: url('/') },
      ])
      expect(await firstPaint(context)).toBe(scheme)
    })

    it.each(['light', 'dark'] as const)('deve usar o modo %s salvo, mesmo com o sistema no oposto', async (saved) => {
      const context = await newContext({ colorScheme: saved === 'light' ? 'dark' : 'light' })
      await context.addCookies([
        { name: COOKIE.preference, value: 'venix', url: url('/') },
        { name: COOKIE.mode, value: saved, url: url('/') },
      ])
      expect(await firstPaint(context)).toBe(saved)
    })

    it('deve usar o padrão do projeto (dark) para quem não tem cookie, mesmo com o sistema claro', async () => {
      const context = await newContext({ colorScheme: 'light' })
      expect(await firstPaint(context)).toBe('dark')
    })
  })

  describe('persistência', () => {
    it('deve manter a escolha depois de recarregar quando há consentimento', async () => {
      const context = await newContext({ colorScheme: 'light' })
      await followSystem(context)
      await grantConsent(context)
      const page = await context.newPage()
      await page.goto('/')
      expect(await dataTheme(page)).toBe('light')

      await pickMode(page, 'Dark')
      await page.waitForFunction(() => document.documentElement.dataset.jadeTheme === 'dark')

      await page.reload()
      expect(await dataTheme(page)).toBe('dark')
      expect(await state(page)).toContain('|dark')
    })

    it('não deve guardar a escolha sem consentimento: ao recarregar volta ao sistema', async () => {
      const context = await newContext({ colorScheme: 'light' })
      await followSystem(context)
      const page = await context.newPage()
      await page.goto('/')
      expect(await dataTheme(page)).toBe('light')

      await pickMode(page, 'Dark')
      await page.waitForFunction(() => document.documentElement.dataset.jadeTheme === 'dark')
      expect((await context.cookies()).find(cookie => cookie.name === COOKIE.mode)?.value).toBe('system')

      await page.reload()
      expect(await dataTheme(page)).toBe('light')
    })
  })

  describe('tema sazonal', () => {
    const open = async (time: string) => {
      const context = await newContext({ colorScheme: 'light' })
      await followSystem(context, time)
      const page = await context.newPage()
      await page.goto('/')
      return page
    }

    it('deve ligar o tema da estação dentro do período e desligá-lo fora dele', async () => {
      expect(await dataTheme(await open('2026-12-10T12:00:00'))).toMatch(/^christmas/)
      expect(await dataTheme(await open('2026-07-10T12:00:00'))).not.toMatch(/^christmas/)
    })

    it('deve rever a data à meia-noite e sair do tema quando o período acaba', async () => {
      const page = await open('2026-12-26T23:59:50')
      expect(await dataTheme(page)).toMatch(/^christmas/)

      await page.waitForLoadState('networkidle')
      await page.clock.runFor(20_000)
      await page.waitForFunction(() => !document.documentElement.dataset.jadeTheme?.startsWith('christmas'))
    })
  })

  describe('datas por idioma', () => {
    const open = async (locale: string, time: string) => {
      const context = await newContext({ colorScheme: 'light', locale })
      await followSystem(context, time)
      const page = await context.newPage()
      await page.goto('/')
      return page
    }

    it.each([
      ['pt-BR', '2025-06-12T12:00:00', true],
      ['pt-BR', '2027-02-14T12:00:00', false],
      ['en-US', '2027-02-14T12:00:00', true],
      ['en-US', '2025-06-12T12:00:00', false],
    ])('deve seguir o idioma do navegador (%s em %s)', async (locale, time, on) => {
      const page = await open(locale, time)
      await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)

      expect(((await dataTheme(page))!).startsWith('valentines')).toBe(on)
    })
  })

  describe('botões dos temas sazonais', () => {
    /** The menu, open, on a given day. */
    const openOn = async (time: string) => {
      const context = await newContext({ colorScheme: 'light' })
      await followSystem(context, time)
      const page = await context.newPage()
      await page.goto('/')
      await openMenu(page)
      return page
    }
    const row = (page: Page) => page.getByRole('group', { name: 'Seasonal themes' }).getByRole('menuitemradio')
    const caption = (page: Page) => page.locator('.jade-theme-switcher__season-caption')

    it('deve ter um botão por tema sazonal, na cor dele, os do projeto também', async () => {
      const page = await openOn('2025-07-10T12:00:00')
      const labels = await row(page).evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label')!.split(',')[0]))

      expect(labels.sort()).toEqual(['Carnival', 'Christmas', 'Easter', 'Halloween', 'Party', 'Valentine\'s Day'])
      for (const button of await row(page).all()) expect(await button.getAttribute('style')).toContain('--venix-switcher-theme')
    })

    it('deve nomear, sob os botões, o tema da estação com as datas dele', async () => {
      const page = await openOn('2025-12-10T12:00:00')

      expect(await caption(page).locator('.jade-theme-switcher__season-name').textContent()).toBe('Christmas')
      expect(await caption(page).locator('.jade-theme-switcher__item-season').textContent()).toMatch(/12.*12/)
    })

    it('fora de estação não nomeia nada, e um clique escolhe o tema sem sair da tela', async () => {
      const page = await openOn('2025-07-10T12:00:00')
      expect(await caption(page).count()).toBe(0)

      const christmas = row(page).and(page.getByRole('menuitemradio', { name: /Christmas/ }))
      await christmas.click()
      await page.waitForFunction(() => document.documentElement.dataset.jadeTheme?.startsWith('christmas'))

      expect(await christmas.getAttribute('aria-checked')).toBe('true')
      expect(await caption(page).locator('.jade-theme-switcher__season-name').textContent()).toBe('Christmas')
      expect(await page.getByRole('menu').isVisible()).toBe(true)
    })
  })

  describe('seletor pelo teclado', () => {
    it('deve abrir, andar pelas opções com as setas e devolver o foco ao botão com Escape', async () => {
      const context = await newContext()
      const page = await context.newPage()
      await page.goto('/')
      await page.waitForLoadState('networkidle')

      const trigger = page.getByRole('button', { name: 'Website color' })
      await trigger.focus()
      await page.keyboard.press('Enter')
      await page.getByRole('menu').waitFor()
      await expect.poll(() => trigger.getAttribute('aria-expanded')).toBe('true')

      const activeLabel = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent?.trim())
      await page.keyboard.press('ArrowDown')
      const first = await activeLabel()
      await page.keyboard.press('ArrowDown')
      const second = await activeLabel()
      expect(second).not.toBe(first)
      await page.keyboard.press('ArrowUp')
      expect(await activeLabel()).toBe(first)

      await page.keyboard.press('Escape')
      await expect.poll(() => trigger.getAttribute('aria-expanded')).toBe('false')
      await expect.poll(() => page.evaluate(() => document.activeElement?.classList.contains('jade-theme-switcher__trigger'))).toBe(true)
    })
  })

  describe('botão do seletor', () => {
    const TRIGGER = '.jade-theme-switcher__trigger'
    const look = (page: Page) => page.locator(TRIGGER).evaluate((button) => {
      const { backgroundColor, borderTopColor, color } = getComputedStyle(button)
      return { background: backgroundColor, border: borderTopColor, color }
    })
    const visit = async (path: string, options: BrowserContextOptions = {}) => {
      // Without transitions, a color is read at its final value
      const page = await (await newContext({ reducedMotion: 'reduce', ...options })).newPage()
      await page.goto(path)
      await page.waitForLoadState('networkidle')
      await page.addStyleTag({ content: `${TRIGGER} { transition: none !important }` })
      return page
    }

    it('deve dizer o que abre em uma dica, com o nome que o leitor de tela lê', async () => {
      const page = await visit('/')
      expect(await page.locator(TRIGGER).getAttribute('title')).toBe('Website color')
    })

    it('com `showLabel`, o nome deve ter o texto que está no botão', async () => {
      const page = await visit('/?label')
      const button = page.locator(TRIGGER)
      const text = (await button.locator('.jade-theme-switcher__trigger-label').textContent())!.trim()
      expect(text).toMatch(/ · /)
      expect(await button.getAttribute('aria-label')).toBe(`Website color: ${text}`)
      expect(await button.getAttribute('title')).toBe(`Website color: ${text}`)
    })

    it('deve mudar enquanto o menu está aberto, também com o mouse em cima, e voltar ao fechar', async () => {
      const page = await visit('/')
      const closed = await look(page)
      await page.locator(TRIGGER).hover()
      const hovered = await look(page)
      await openMenu(page)
      const open = await look(page)
      expect(open.background).not.toBe(closed.background)
      expect(open.background).not.toBe(hovered.background)
      expect(open.border).not.toBe(closed.border)
      await page.keyboard.press('Escape')
      await page.mouse.move(400, 500)
      await page.evaluate(() => (document.activeElement as HTMLElement).blur())
      expect(await look(page)).toEqual(closed)
    })

    it('deve trocar as duas cores do sistema enquanto aberto, com `forced-colors`', async () => {
      const page = await visit('/', { forcedColors: 'active' })
      const closed = await look(page)
      await openMenu(page)
      const open = await look(page)
      expect([open.background, open.color]).toEqual([closed.color, closed.background])
    })

    it.each([[true, 44], [false, 38]])('com toque %s, deve ter %d px', async (hasTouch, size) => {
      const page = await visit('/', { hasTouch, isMobile: hasTouch })
      const box = (await page.locator(TRIGGER).boundingBox())!
      expect([Math.round(box.width), Math.round(box.height)]).toEqual([size, size])
    })

    it('no toque, deve aceitar o tamanho que o site der e crescer com o texto', async () => {
      const page = await visit('/?label', { hasTouch: true, isMobile: true })
      const labeled = (await page.locator(TRIGGER).boundingBox())!
      expect(Math.round(labeled.height)).toBe(44)
      expect(labeled.width).toBeGreaterThan(60)
      const own = await visit('/', { hasTouch: true, isMobile: true })
      await own.addStyleTag({ content: `header ${TRIGGER} { width: 36px; height: 36px }` })
      const box = (await own.locator(TRIGGER).boundingBox())!
      expect([Math.round(box.width), Math.round(box.height)]).toEqual([36, 36])
    })

    it('sem fundo, deve seguir a cor do texto do cabeçalho e ainda mostrar que está aberto', async () => {
      const page = await visit('/?bare')
      const header = await page.locator('header').evaluate(element => getComputedStyle(element).color)
      expect(header).not.toBe((await look(await visit('/'))).color)
      expect(await look(page)).toEqual({ background: 'rgba(0, 0, 0, 0)', border: 'rgba(0, 0, 0, 0)', color: header })
      await openMenu(page)
      expect((await look(page)).background).toBe('rgba(127, 127, 127, 0.25)')
    })
  })

  describe('configurações do seletor', () => {
    const openSettings = async (page: Page) => {
      await page.goto('/')
      await page.waitForLoadState('networkidle')
      await openMenu(page)
      await page.getByRole('menuitem', { name: 'Settings' }).click()
      await page.getByRole('menuitemcheckbox').first().waitFor()
    }

    it('deve alcançar o link do crédito pelas setas', async () => {
      const page = await (await newContext()).newPage()
      await openSettings(page)

      await page.keyboard.press('End')
      expect(await page.evaluate(() => document.activeElement?.getAttribute('href'))).toContain('github.com')
    })

    // Contraste forçado (temas de contraste do Windows): o navegador descarta
    // fundos e sombras, e as chaves e a seleção sumiam com eles
    it.each(['light', 'dark'] as const)('deve mostrar as chaves, os ícones e a seleção no contraste forçado (%s)', async (colorScheme) => {
      const page = await (await newContext({ forcedColors: 'active', colorScheme })).newPage()
      await openSettings(page)

      const paint = (selector: string, pseudo?: string) => page.evaluate(([selector, pseudo]) => {
        const style = getComputedStyle(document.querySelector(selector!)!, pseudo)
        return { background: style.backgroundColor, color: style.color, shadow: style.boxShadow }
      }, [selector, pseudo] as const)
      const { background } = await paint('.jade-theme-switcher__menu')

      expect((await paint('.jade-theme-switcher__item--on .jade-theme-switcher__switch')).background).not.toBe(background)
      const off = '.jade-theme-switcher__item--toggle:not(.jade-theme-switcher__item--on) .jade-theme-switcher__switch'
      expect((await paint(off)).shadow).not.toBe('none')
      expect((await paint(off, '::after')).background).not.toBe(background)
      expect((await paint('.jade-theme-switcher__item--toggle .iconify')).background).not.toBe(background)

      await page.getByRole('menuitem', { name: 'Back' }).click()
      const selected = await paint('.jade-theme-switcher__item--active')
      expect(selected.background).not.toBe(background)
      expect(selected.color).toBe(background)

      // O nome do tema sazonal em uso, na cor do texto e não na do tema nem na da página
      await page.addStyleTag({ content: 'body { color: rgb(1, 2, 3); }' })
      await page.getByRole('menuitemradio', { name: /Christmas/ }).click()
      await page.locator('.jade-theme-switcher__season-name').waitFor()
      expect((await paint('.jade-theme-switcher__season-name')).color).toBe((await paint('.jade-theme-switcher__heading')).color)
    })
  })

  describe('acessibilidade do seletor', () => {
    const axe = loadAxe()
    /** What the audit finds in the switcher as it is now. What belongs to the page around it (its title, its language, the landmark the switcher is in) is not here. */
    const issuesOf = async (page: Page) => {
      // The menu grows as it opens, and everything in it is too small until then
      await page.evaluate(settle)
      await page.waitForFunction(() => document.getAnimations().every(({ playState, effect }) => playState !== 'running' || effect?.getTiming().iterations === Infinity))
      return (await page.evaluate(auditWithAxe, { ignore: [], skip: [...AXE_OFF, 'region'] })).issues
        .map(({ rule, selector }) => [rule, selector])
        .filter(([, selector]) => !selector!.startsWith('html') && selector!.includes('jade-'))
    }

    it.each([['computador', { width: 1280, height: 900 }], ['celular', { width: 390, height: 844 }]])('deve passar na conferência no %s: menu, temas de acessibilidade, configurações e editor de cores', async (_, viewport) => {
      const context = await newContext({ viewport })
      await context.addInitScript({ content: axe.source })
      const page = await context.newPage()
      await page.goto('/')
      await openMenu(page)
      expect(await issuesOf(page)).toEqual([])

      await page.locator('.jade-theme-switcher__item--accessibility').click()
      expect(await issuesOf(page)).toEqual([])
      await page.keyboard.press('Escape')

      await openMenu(page)
      await page.locator('.jade-theme-switcher__heading + .jade-theme-switcher__icon-button, .jade-theme-switcher__lab-button + .jade-theme-switcher__icon-button').first().click()
      expect(await issuesOf(page)).toEqual([])
      await page.keyboard.press('Escape')

      await openMenu(page)
      await page.locator('.jade-theme-switcher__lab-button').click()
      await page.locator('.jade-theme-lab').waitFor()
      expect(await issuesOf(page)).toEqual([])
    })

    it.each([
      ['menu', []],
      ['temas de acessibilidade', ['.jade-theme-switcher__item--accessibility']],
      ['configurações', ['.jade-theme-switcher__heading + .jade-theme-switcher__icon-button, .jade-theme-switcher__lab-button + .jade-theme-switcher__icon-button']],
      ['editor de cores', ['.jade-theme-switcher__lab-button']],
    ])('deve alcançar tudo com o Tab e mostrar o foco: %s', async (_, clicks) => {
      const page = await (await newContext({ viewport: { width: 1280, height: 900 } })).newPage()
      const keyboard = await openKeyboard(page)
      await page.goto('/')
      const open = async () => {
        await openMenu(page)
        for (const selector of clicks) await page.locator(selector).first().click()
        await page.evaluate(settle)
      }
      await open()
      const walked = await keyboard.walk('open')
      // Tab may have left the menu, and closed it
      await page.keyboard.press('Escape')
      await page.evaluate(settle)
      if (await page.locator('.jade-theme-lab').count()) await page.reload()
      await open()
      const own = (all: typeof walked) => all.filter(({ selector }) => selector.includes('jade-')).map(({ rule, selector }) => [rule, selector])
      expect(own([...walked, ...await keyboard.focus('open')])).toEqual([])
      // And the check does look at them: with no ring there is something to say
      await page.addStyleTag({ content: '*:focus-visible { outline: none !important; box-shadow: none !important; background: none !important; }' })
      expect(own(await keyboard.focus('open')).length).toBeGreaterThan(0)
    })
  })

  describe('cor dada pelo site (`theme.customize()`)', () => {
    type Colors = Record<string, string>
    const customize = (page: Page, colors: Record<string, unknown> | null, name?: string) => page.evaluate(
      ([colors, name]) => (window as unknown as { __jade: { theme: { customize: (...args: unknown[]) => Promise<Record<string, Colors>> } } }).__jade.theme.customize(colors, name ?? undefined),
      [colors, name] as const,
    )
    const token = (page: Page, name: string) => page.evaluate(name => getComputedStyle(document.documentElement).getPropertyValue(`--jade-${name}`).trim().toUpperCase(), name)
    const open = async () => {
      const page = await (await newContext()).newPage()
      await page.goto('/')
      await page.waitForFunction(() => '__jade' in window)
      return page
    }

    it('deve pintar os dois modos, trocar com o modo e sair com null', async () => {
      const page = await open()
      const before = await token(page, 'bg')
      const applied = await customize(page, { light: { primary: '#C8102E', background: '#FAF7F2' }, dark: { primary: '#C8102E', background: '#161616' } })
      expect(applied.light).toMatchObject({ primary: '#C8102E', background: '#FAF7F2' })
      expect(applied.dark!.background).toBe('#161616')
      expect(await token(page, 'bg')).toBe('#161616')

      await pickMode(page, 'Light')
      await expect.poll(() => token(page, 'bg')).toBe('#FAF7F2')
      await pickMode(page, 'Dark')
      await expect.poll(() => token(page, 'bg')).toBe('#161616')

      expect(await customize(page, null)).toEqual({})
      expect(await token(page, 'bg')).toBe(before)
      expect(await page.evaluate(() => document.documentElement.hasAttribute('data-jade-lab'))).toBe(false)
    })

    it('a última chamada vale, mesmo sem esperar a anterior', async () => {
      const page = await open()
      await Promise.all([customize(page, { background: '#101820' }), customize(page, { background: '#181010' })])
      expect(await token(page, 'bg')).toBe('#181010')
    })

    it('não deve salvar nada, nem com consentimento', async () => {
      const context = await newContext()
      await grantConsent(context)
      const page = await context.newPage()
      await page.goto('/')
      await page.waitForFunction(() => '__jade' in window)
      const before = await token(page, 'bg')
      await customize(page, { background: '#101820' })
      expect(await token(page, 'bg')).toBe('#101820')
      expect((await context.cookies()).map(cookie => cookie.name)).not.toContain('jade-theme-custom')
      await page.reload()
      await page.waitForFunction(() => '__jade' in window)
      expect(await token(page, 'bg')).toBe(before)
    })

    it('a cor da marca vale para os dois modos, mais clara no escuro', async () => {
      const page = await open()
      const before = await token(page, 'bg')
      const applied = await customize(page, { primary: '#1B7A3D', light: { background: '#FAF7F2' } })
      expect(applied.light).toMatchObject({ primary: '#1B7A3D', background: '#FAF7F2' })
      expect(applied.dark!.primary).not.toBe('#1B7A3D')
      expect(await token(page, 'fill-primary')).toBe(applied.dark!.primary)
      expect(await token(page, 'bg')).toBe(before)
    })

    it('só muda o tema pedido', async () => {
      const page = await open()
      const before = await token(page, 'bg')
      await customize(page, { background: '#101820' }, 'christmas')
      expect(await token(page, 'bg')).toBe(before)
    })
  })

  describe('contorno de foco do navegador', () => {
    it('deve seguir o tema no contorno do navegador, e deixar como está o que o site definiu ou tirou', async () => {
      const page = await (await newContext()).newPage()
      await page.goto('/')
      await page.evaluate(() => {
        document.head.insertAdjacentHTML('beforeend', '<style>@layer site { .layer:focus-visible { outline: 1px dotted rgb(1, 2, 3); } .reset { outline: none; } }</style>')
        document.body.insertAdjacentHTML('beforeend', '<button class="plain">a</button><button class="layer">b</button><button class="reset">c</button><button class="area" data-jade-surface="bold">d</button>')
      })
      await page.keyboard.press('Shift')
      const ring = (selector: string) => page.locator(selector).evaluate((element: HTMLElement) => {
        element.focus()
        const { outlineStyle, outlineWidth, outlineColor, outlineOffset } = getComputedStyle(element)
        const probe = element.appendChild(document.createElement('i'))
        probe.style.color = 'var(--jade-border-focus)'
        return [outlineStyle, outlineWidth, outlineColor === getComputedStyle(probe).color ? 'token' : outlineColor, outlineOffset]
      })
      expect(await ring('.plain')).toEqual(['auto', '2px', 'token', '2px'])
      expect((await ring('.area')).slice(2)).toEqual(['token', '-4px'])
      expect((await ring('.layer')).slice(0, 3)).toEqual(['dotted', '1px', 'rgb(1, 2, 3)'])
      expect((await ring('.reset'))[0]).toBe('none')
    })
  })

  describe('movimento reduzido', () => {
    it.each([['reduce', true], ['no-preference', false]] as const)('com %s, o ícone animado parado deve ser %s', async (reducedMotion, still) => {
      const page = await (await newContext({ reducedMotion })).newPage()
      await page.goto('/')
      await pickMode(page, 'Light')
      await page.waitForFunction(() => document.documentElement.dataset.jadeTheme === 'light')
      await page.locator('.jade-theme-switcher__trigger svg [repeatCount="indefinite"]').first().waitFor({ state: 'attached' })

      const icons = () => page.evaluate(() => [...document.querySelectorAll<SVGSVGElement>('.jade-theme-switcher svg')].map(icon => icon.animationsPaused()))
      expect((await icons()).length).toBeGreaterThan(5)
      await expect.poll(async () => (await icons()).every(paused => paused === still)).toBe(true)
    })
  })

  describe('idioma do navegador', () => {
    it.each([['fr-FR', 'Couleur du site', 'Noël'], ['de-DE', 'Website-Farbe', 'Weihnachten'], ['ja-JP', 'サイトの色', 'クリスマス']])('deve mostrar o seletor e os temas em %s', async (locale, label, christmas) => {
      const page = await (await newContext({ locale })).newPage()
      await page.goto('/')
      await page.waitForLoadState('networkidle')
      await page.getByRole('button', { name: label }).click()

      expect(await page.locator('.jade-theme-switcher__season').evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label')!.split(',')[0]))).toContain(christmas)
    })

    it.each([['/it', 'Colore del sito'], ['/it-services', 'Website color']])('deve ler o idioma de %s só quando é um prefixo', async (path, label) => {
      const page = await (await newContext()).newPage()
      await page.goto(path)
      expect(await page.locator('.jade-theme-switcher__trigger').getAttribute('aria-label')).toBe(label)
    })
  })

  describe('theme-color', () => {
    const bar = (page: Page) => page.evaluate(() => [...document.head.querySelectorAll('meta[name="theme-color"]')].map(meta => meta.getAttribute('content')))

    it.each([['light', '#FAFAFA'], ['dark', '#0C0C0C']] as const)('deve pôr a cor do fundo do tema %s antes da hidratação, em uma tag só', async (scheme, background) => {
      const context = await newContext({ colorScheme: scheme })
      await followSystem(context)
      const page = await context.newPage()
      await page.route('**/_nuxt/**', route => route.abort())
      await page.goto('/')
      expect(await bar(page)).toEqual([background])
    })

    it('deve acompanhar a troca de tema, sem criar outra tag', async () => {
      const context = await newContext({ colorScheme: 'light' })
      await followSystem(context)
      const page = await context.newPage()
      await page.goto('/')
      await page.waitForLoadState('networkidle')
      expect(await bar(page)).toEqual(['#FAFAFA'])

      await pickMode(page, 'Dark')
      await page.waitForFunction(() => document.documentElement.dataset.jadeTheme === 'dark')
      expect(await bar(page)).toEqual(['#0C0C0C'])
    })
  })

  describe('prefers-contrast', () => {
    /** The contrast of the helper text on the page, as the browser computes the variables. */
    const mutedContrast = (page: Page) => page.evaluate(() => {
      const style = getComputedStyle(document.documentElement)
      return [style.getPropertyValue('--jade-text-muted').trim(), style.getPropertyValue('--jade-bg').trim()]
    }).then(([text, background]) => contrastRatio(text!, background!))

    it.each(['light', 'dark'] as const)('deve dar texto muted de 7:1 (AAA) a quem pede mais contraste, no tema %s', async (scheme) => {
      const context = await newContext({ colorScheme: scheme })
      await followSystem(context)
      const page = await context.newPage()
      await page.goto('/')

      await page.emulateMedia({ contrast: 'no-preference' })
      const regular = await mutedContrast(page)
      expect(regular).toBeGreaterThanOrEqual(4.5)
      expect(regular).toBeLessThan(7)

      await page.emulateMedia({ contrast: 'more' })
      expect(await mutedContrast(page)).toBeGreaterThanOrEqual(7)
    })
  })

  describe('alto contraste automático', () => {
    const preference = async (context: BrowserContext) => (await context.cookies()).find(cookie => cookie.name === COOKIE.preference)?.value

    it('deve seguir o pedido do sistema para quem nunca escolheu, sem salvar como escolha', async () => {
      const context = await newContext({ colorScheme: 'dark', contrast: 'more' })
      await grantConsent(context)
      const page = await context.newPage()
      await page.goto('/')
      await page.waitForLoadState('networkidle')
      expect(await dataTheme(page)).toBe('highContrast-dark')
      await expect.poll(() => state(page)).toContain('highContrast-dark')

      // Mudar só o modo não é escolher um tema
      await pickMode(page, 'Light')
      await page.waitForFunction(() => document.documentElement.dataset.jadeTheme === 'highContrast-light')
      expect(await preference(context)).toBeUndefined()

      await page.emulateMedia({ contrast: 'no-preference' })
      await page.waitForFunction(() => document.documentElement.dataset.jadeTheme === 'light')
      expect(await preference(context)).toBeUndefined()
    })

    it('deve manter o tema escolhido na tela de acessibilidade, mesmo com o sistema pedindo contraste', async () => {
      const context = await newContext({ colorScheme: 'dark', contrast: 'more' })
      await grantConsent(context)
      const page = await context.newPage()
      await page.goto('/')
      await page.waitForLoadState('networkidle')

      await openMenu(page)
      await page.getByRole('menuitem', { name: 'Accessibility themes' }).click()
      await page.getByRole('menuitemradio', { name: 'Tritanopia' }).click()
      await page.waitForFunction(() => document.documentElement.dataset.jadeTheme === 'tritanopia-dark')
      await expect.poll(() => preference(context)).toBe('tritanopia')

      await page.reload()
      await page.waitForLoadState('networkidle')
      expect(await dataTheme(page)).toBe('tritanopia-dark')
    })

    it('deve salvar a escolha do tema que já estava valendo sozinho', async () => {
      const context = await newContext({ colorScheme: 'dark', contrast: 'more' })
      await grantConsent(context)
      const page = await context.newPage()
      await page.goto('/')
      await page.waitForLoadState('networkidle')

      await openMenu(page)
      await page.getByRole('menuitem', { name: 'Accessibility themes' }).click()
      await page.getByRole('menuitemradio', { name: 'High contrast' }).click()
      await expect.poll(() => preference(context)).toBe('highContrast')
    })
  })

  describe('duas abas', () => {
    it('deve levar a escolha de uma aba à outra', async () => {
      const context = await newContext({ colorScheme: 'light' })
      await followSystem(context)
      await grantConsent(context)
      const first = await context.newPage()
      const second = await context.newPage()
      await first.goto('/')
      await second.goto('/')
      await second.waitForLoadState('networkidle')
      expect(await dataTheme(second)).toBe('light')

      await pickMode(first, 'Dark')
      await first.waitForFunction(() => document.documentElement.dataset.jadeTheme === 'dark')

      await second.waitForFunction(() => document.documentElement.dataset.jadeTheme === 'dark', undefined, { timeout: 5000 })
    })
  })
})
