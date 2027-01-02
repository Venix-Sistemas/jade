// src/shared/audit/screen.ts
// The audit of the pages on screen (`venix-jade audit --url`): opens each one
// on every theme and screen size, and puts together what was found. Node only.
import type { Browser, BrowserContext, Page } from 'playwright-core'
import { AXE_COLOR_RULES, AXE_OFF, LABEL_IT, axeFix, axeMessage, axeSeverity } from './axe'
import type { Axe } from './axe'
import type { Severity } from './code'
import type { ScreenIgnore } from './config'
import { KEYBOARD_TEXTS, openKeyboard } from './keyboard'
import type { Keyboard, KeyboardFinding, KeyboardRule } from './keyboard'
import { asksPassword, auditTheme, auditWithAxe, findBadSelector, findPlaceholderLabels, leaveFocus, listThemes, settle } from './page'
import type { PageIssue } from './page'
import { REPEATED_COLOR, findRepeatedColors } from './roles'
import { measureRoles } from './roles-page'
import type { ColorRole } from './roles-page'
import { SAME_SHAPE, findSameShapes } from './shapes-page'
import type { SameShape } from './shapes-page'

/** The contrast on each theme, the keyboard, what axe-core lets through, and one color or shape with two functions. */
export type ScreenRule = PageIssue['rule'] | KeyboardRule | 'placeholder-label' | typeof REPEATED_COLOR | typeof SAME_SHAPE

/** How bad each rule of Jade's is (`axeSeverity` says it for axe-core's). Only an error makes the command exit with 1. */
export const SCREEN_RULES: Record<ScreenRule, Severity> = {
  'text-contrast': 'error',
  'placeholder-contrast': 'error',
  'icon-contrast': 'error',
  'outline-contrast': 'error',
  'keyboard-unreachable': 'error',
  'keyboard-trap': 'error',
  'focus-visible': 'error',
  'focus-contrast': 'warning',
  'placeholder-label': 'warning',
  [REPEATED_COLOR]: 'warning',
  [SAME_SHAPE]: 'warning',
}

const VIEWPORTS = {
  desktop: { viewport: { width: 1280, height: 900 } },
  // As a phone: the page's own `<meta name="viewport">` counts, and `(hover: none)` applies
  mobile: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
}
export type ScreenSize = keyof typeof VIEWPORTS
export const SCREEN_SIZES = Object.keys(VIEWPORTS) as ScreenSize[]
/** How many themes one tab goes through before another one is worth opening, and the most tabs of a size. */
const THEMES_PER_TAB = 8
const MAX_TABS = 3

export interface ScreenFinding extends Partial<Omit<PageIssue, 'rule'>> {
  /** One of Jade's (`SCREEN_RULES`) or of axe-core's. */
  rule: string
  severity: Severity
  /** The page, as given with `--url`. */
  url: string
  sizes: ScreenSize[]
  /** The theme variants it happens on: all of them, when it isn't a matter of color. */
  themes: string[]
  /** The variant with the lowest contrast: the colors and the ratio are the ones there. */
  worstTheme?: string
  /** Where: the element and its parent, by tag and classes. */
  selector: string
  /** Its text, or the start of its HTML. */
  text: string
  /** How many elements like it the page has. */
  count: number
  /** What is wrong, in a sentence. */
  message: string
  fix: string
  /** The two functions with the same color, and how far apart the two colors are (`repeated-color`). */
  roles?: [string, string]
  difference?: number
}

export interface ScreenResult {
  findings: ScreenFinding[]
  /** Every theme variant of the pages. */
  themes: string[]
  sizes: ScreenSize[]
  /** What the project keeps on purpose, and whether these pages have it. */
  ignored: Array<ScreenIgnore & { found: boolean }>
  /** What axe-core couldn't decide by itself: a person has to look. */
  review: Array<{ url: string, rule: string, selector: string }>
  /** The pages that opened another address, which is the one that was checked. */
  redirects: Array<{ url: string, to: string }>
}

export interface ScreenOptions {
  /** Selectors to click, for what only shows when opened. */
  open?: string[]
  sizes?: ScreenSize[]
  ignore?: ScreenIgnore[]
  /** The file of a session saved by Playwright, for pages behind a sign-in. */
  session?: string
  /** The project's axe-core. Without it only the contrast is checked. */
  axe?: Axe
  /** Also walks the page with the Tab key, and looks at the focus on every theme. */
  keyboard?: boolean
  /** What each accent color is for. The HTML may say it too (`data-jade-role`). */
  colorRoles?: ColorRole[]
}

const NOUNS: Record<PageIssue['rule'], string> = {
  'text-contrast': 'text',
  'placeholder-contrast': 'placeholder',
  'icon-contrast': 'icon',
  'outline-contrast': 'field outline',
}

function describe(issue: PageIssue): string {
  const named = (color: string, token?: string) => token ? `${color} (${token})` : color
  return `The ${NOUNS[issue.rule]} has a contrast of ${issue.ratio}:1 and needs ${issue.min}:1: ${named(issue.color, issue.colorToken)} on ${named(issue.background, issue.backgroundToken)}.`
}

function describeShape({ text, selector, otherText, otherSelector, onlyColor }: SameShape) {
  return {
    rule: SAME_SHAPE,
    severity: SCREEN_RULES[SAME_SHAPE],
    selector,
    text,
    message: `This link goes somewhere and "${otherText}" (${otherSelector}) does something, but they have the same shape${onlyColor ? ': only the color tells them apart' : ' and the same colors'}.`,
    fix: 'Keep the filled button for the action. Draw the navigation as text, or as one bar around all its links, with only the current one marked. A link painted apart because it is the current page needs aria-current.',
  }
}

/** Without the query and the last slash, which a site may add on its own. */
const addressOf = (url: string) => {
  const { origin, pathname } = new URL(url)
  return origin + pathname.replace(/\/$/, '')
}

/** Checks `urls` on every theme variant and screen size. */
export async function auditPages(browser: Browser, urls: string[], { open = [], sizes = SCREEN_SIZES, ignore = [], session, axe, keyboard = false, colorRoles = [] }: ScreenOptions = {}): Promise<ScreenResult> {
  const found = new Map<string, ScreenFinding>()
  const themes = new Set<string>()
  const opened = new Set<string>()
  const ignored = new Set<number>()
  const redirects = new Map<string, string>()
  const review = new Map<string, ScreenResult['review'][number]>()

  /** Keeps what one look at a page found: the same element, on any theme or size, is one finding. */
  const add = (url: string, size: ScreenSize, theme: string, look: Array<Omit<ScreenFinding, 'url' | 'sizes' | 'themes' | 'count'>>) => {
    const counts = new Map<string, number>()
    for (const issue of look) {
      // Two functions are one finding, whichever of their pieces are the closest on each theme
      const key = [url, issue.rule, ...(issue.roles ?? [issue.selector, issue.colorToken, issue.backgroundToken])].join(' ')
      const count = (counts.get(key) ?? 0) + 1
      counts.set(key, count)
      const known = found.get(key)
      if (!known) {
        found.set(key, { ...issue, url, sizes: [size], themes: [theme], count })
        continue
      }
      known.count = Math.max(known.count, count)
      if (!known.sizes.includes(size)) known.sizes.push(size)
      if (!known.themes.includes(theme)) known.themes.push(theme)
      if ((issue.ratio ?? Infinity) < known.ratio! || (issue.difference ?? Infinity) < known.difference!) Object.assign(known, issue)
    }
  }

  const runAxe = async (page: Page, url: string, only?: string[]) => {
    const result = await page.evaluate(auditWithAxe, { ignore, skip: [...AXE_OFF, ...AXE_COLOR_RULES], only })
    result.ignored.forEach(index => ignored.add(index))
    for (const { rule, selector } of result.review) review.set([url, rule, selector].join(' '), { url, rule, selector })
    return result.issues.map(issue => ({
      rule: issue.rule,
      severity: axeSeverity(issue),
      selector: issue.selector,
      text: issue.text,
      message: axeMessage(issue),
      fix: axeFix(issue),
    }))
  }

  /** Checks what is on screen now. What doesn't depend on the color is only looked at when `first`, for every theme in `ids`. */
  const auditOn = async (page: Page, url: string, size: ScreenSize, theme: string, ids: string[], first: boolean) => {
    const result = await page.evaluate(auditTheme, { theme, ignore })
    result.ignored.forEach(index => ignored.add(index))
    add(url, size, theme, result.issues.map(issue => ({ ...issue, severity: SCREEN_RULES[issue.rule], worstTheme: theme, message: describe(issue) })))
    const { repeated, ignored: apart } = findRepeatedColors(await page.evaluate(measureRoles, { roles: colorRoles, ignore }), colorRoles, ignore)
    apart.forEach(index => ignored.add(index))
    add(url, size, theme, repeated.map(({ roles, selector, text, difference, message, fix }) => ({ rule: REPEATED_COLOR, severity: SCREEN_RULES[REPEATED_COLOR], worstTheme: theme, roles, selector, text, difference, message, fix })))
    const shapes = await page.evaluate(findSameShapes, ignore)
    shapes.ignored.forEach(index => ignored.add(index))
    add(url, size, theme, shapes.issues.map(describeShape))
    if (!axe) return
    add(url, size, theme, await runAxe(page, url, AXE_COLOR_RULES))
    if (!first) return
    const labels = await page.evaluate(findPlaceholderLabels, ignore)
    labels.ignored.forEach(index => ignored.add(index))
    const look = [...await runAxe(page, url), ...labels.issues.map(issue => ({
      ...issue,
      rule: 'placeholder-label',
      severity: SCREEN_RULES['placeholder-label'],
      message: 'The placeholder is the only name of the field, and it goes away as soon as someone types.',
      fix: LABEL_IT,
    }))]
    for (const id of ids) add(url, size, id, look)
  }

  /** Opens a page, and stops when what opened is the sign-in: checking it instead would pass for the page asked for. */
  const visit = async (page: Page, url: string) => {
    const status = (await page.goto(url, { waitUntil: 'networkidle', timeout: 120_000 }))?.status()
    const signIn = session ? 'The session has probably expired: save it again.' : 'Pass a saved session with --session <file>.'
    if (status === 401 || status === 403) throw new Error(`${url} answered ${status}: it needs a sign-in. ${signIn}`)
    if (addressOf(page.url()) === addressOf(url)) return
    // Never the query: a sign-in may carry tokens in it
    const to = addressOf(page.url())
    if (new URL(to).origin !== new URL(url).origin || await page.evaluate(asksPassword)) {
      throw new Error(`${url} opened ${to}, which looks like a sign-in. ${signIn}`)
    }
    redirects.set(url, to)
  }

  const addKeyboard = (url: string, size: ScreenSize, themes: string[], look: KeyboardFinding[]) => {
    const kept = look.filter(({ rule, within }) => {
      const entry = within.find(index => ignore[index]!.rule === rule)
      if (entry !== undefined) ignored.add(entry)
      return entry === undefined
    })
    for (const theme of themes) {
      add(url, size, theme, kept.map(({ rule, selector, text }) => ({ rule, severity: SCREEN_RULES[rule], selector, text, ...KEYBOARD_TEXTS[rule] })))
    }
  }

  interface Tab { page: Page, keyboard?: Keyboard }
  const contexts: BrowserContext[] = []
  // One context for each tab: the tabs of a visitor follow each other's theme
  const openTab = async (size: ScreenSize): Promise<Tab> => {
    const context = await browser.newContext({ ...VIEWPORTS[size], ...(session ? { storageState: session } : {}) })
    contexts.push(context)
    const page = await context.newPage()
    // Before the page's own code, where its content security policy doesn't reach
    if (axe) await page.addInitScript({ content: axe.source })
    return { page, keyboard: keyboard ? await openKeyboard(page, ignore) : undefined }
  }

  /** Checks an open page on `some` of its themes. */
  const auditTab = async ({ page, keyboard }: Tab, url: string, size: ScreenSize, ids: string[], some: string[]) => {
    const looked = new Set<string>()
    for (const theme of some) {
      // What doesn't depend on the color: once, on the tab that has the first theme
      const first = theme === ids[0]
      // The colors are the same on every size, so the focus is looked at on every theme only on one of them
      const focuses = !!keyboard && (first || size === sizes[0])
      await auditOn(page, url, size, theme, ids, first)
      if (focuses) {
        if (theme === some[0]) {
          const walked = await keyboard.walk('')
          if (first) addKeyboard(url, size, ids, walked)
        }
        addKeyboard(url, size, [theme], await keyboard.focus(''))
        await page.evaluate(leaveFocus)
      }

      for (const selector of open) {
        const activator = page.locator(selector).first()
        if (!await activator.isVisible()) continue
        const close = async () => {
          await page.keyboard.press('Escape')
          await page.evaluate(settle)
        }
        await activator.click()
        opened.add(selector)
        await auditOn(page, url, size, theme, ids, first && !looked.has(selector))
        if (focuses) {
          if (!looked.has(selector)) {
            const walked = await keyboard.walk(selector)
            if (first) addKeyboard(url, size, ids, walked)
            // Tab may have left what was open, and closed it
            await close()
            await activator.click()
            await page.evaluate(settle)
          }
          addKeyboard(url, size, [theme], await keyboard.focus(selector))
        }
        looked.add(selector)
        await close()
        if (focuses) await page.evaluate(leaveFocus)
      }
    }
  }

  try {
    const tabs = await Promise.all(sizes.map(async size => ({ size, open: [await openTab(size)] })))
    const bad = await tabs[0]!.open[0]!.page.evaluate(findBadSelector, [...ignore, ...colorRoles].flatMap(({ where }) => where))
    if (bad !== undefined) throw new Error(`jade.audit.json: "${bad}" isn't a CSS selector.`)
    for (const url of urls) {
      // All sizes load before any is measured: a development server may reload
      // the open pages while it prepares one it hadn't served yet
      await Promise.all(tabs.map(({ open: [tab] }) => visit(tab!.page, url)))
      await Promise.all(tabs.map(async ({ size, open: some }) => {
        const ids = await some[0]!.page.evaluate(listThemes)
        if (!ids.length) throw new Error(`No Jade theme on ${url}`)
        ids.forEach(id => themes.add(id))
        // Only the focus takes long enough to split
        const count = keyboard && size === sizes[0] ? Math.min(MAX_TABS, Math.ceil(ids.length / THEMES_PER_TAB)) : 1
        while (some.length < count) some.push(await openTab(size))
        await Promise.all(some.slice(0, count).map(async (tab, i) => {
          if (i > 0) await visit(tab.page, url)
          await auditTab(tab, url, size, ids, ids.filter((_, j) => j % count === i))
        }))
      }))
    }
  }
  finally {
    await Promise.all(contexts.map(context => context.close()))
  }
  const missing = open.filter(selector => !opened.has(selector))
  if (missing.length) throw new Error(`Nothing to click for --open ${missing.join(', ')}`)

  // The sizes run side by side, so the order they finish in says nothing
  const order = <T>(all: readonly T[], some: T[]) => all.filter(item => some.includes(item))
  const allThemes = [...themes].sort()
  const findings = [...found.values()].map(finding => ({ ...finding, sizes: order(sizes, finding.sizes), themes: order(allThemes, finding.themes) }))
  findings.sort((a, b) =>
    urls.indexOf(a.url) - urls.indexOf(b.url)
    || Number(a.severity !== 'error') - Number(b.severity !== 'error')
    || (a.ratio ?? Infinity) - (b.ratio ?? Infinity) || a.rule.localeCompare(b.rule)
    || a.selector.localeCompare(b.selector))
  return {
    findings,
    themes: allThemes,
    sizes,
    ignored: ignore.map((entry, index) => ({ ...entry, found: ignored.has(index) })),
    review: [...review.keys()].sort().map(key => review.get(key)!),
    redirects: [...redirects].map(([url, to]) => ({ url, to })),
  }
}

export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

/** The findings as text, page by page: what is wrong, how to fix it and where it happens. */
export function screenReport({ findings, themes, sizes, ignored, review, redirects }: ScreenResult): string {
  const lines: string[] = []
  let current = ''
  for (const finding of findings) {
    if (finding.url !== current) lines.push('', current = finding.url)
    const everywhere = finding.themes.length === themes.length
    lines.push(
      `  ${finding.severity}  ${finding.rule}`,
      `      Element: ${finding.selector}  "${finding.text}"${finding.count > 1 ? ` (and ${finding.count - 1} more like it)` : ''}`,
      `      Problem: ${finding.message}`,
      `      Fix: ${finding.fix}`,
      `      Screen size: ${finding.sizes.join(', ')}`,
      `      Themes: ${everywhere ? `all ${themes.length}` : `${finding.themes.length} of ${themes.length}, ${finding.themes.join(', ')}`}${finding.worstTheme && finding.themes.length > 1 ? ` (worst: ${finding.worstTheme})` : ''}`,
    )
  }
  if (ignored.length) lines.push('', 'Ignored by jade.audit.json')
  for (const { rule, where, why, found } of ignored) lines.push(`  ${rule}  ${where}  ${found ? why : 'not found on these pages: take it out if it is gone'}`)
  if (review.length) lines.push('', 'For a person to look at: axe-core couldn\'t decide')
  for (const { url, rule, selector } of review) lines.push(`  ${rule}  ${selector}  ${url}`)
  if (redirects.length) lines.push('')
  for (const { url, to } of redirects) lines.push(`${url} opened ${to}: that is the page checked.`)
  const errors = findings.filter(finding => finding.severity === 'error').length
  lines.push('', `Screen: ${plural(errors, 'error')}, ${plural(findings.length - errors, 'warning')}, over ${plural(themes.length, 'theme variant')} on ${sizes.join(' and ')}.`)
  return lines.join('\n')
}
