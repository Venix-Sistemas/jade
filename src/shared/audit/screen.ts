// src/shared/audit/screen.ts
// The audit of the pages on screen (`venix-jade audit --url`): opens each one
// on every theme and screen size, and puts together what was found. Node only.
import type { Browser, Page } from 'playwright-core'
import { AXE_COLOR_RULES, AXE_OFF, LABEL_IT, axeFix, axeMessage, axeSeverity } from './axe'
import type { Axe } from './axe'
import type { Severity } from './code'
import type { ScreenIgnore } from './config'
import { asksPassword, auditTheme, auditWithAxe, findBadSelector, findPlaceholderLabels, listThemes } from './page'
import type { PageIssue } from './page'

/** The contrast on each theme, and what axe-core lets through. */
export type ScreenRule = PageIssue['rule'] | 'placeholder-label'

/** How bad each rule of Jade's is (`axeSeverity` says it for axe-core's). Only an error makes the command exit with 1. */
export const SCREEN_RULES: Record<ScreenRule, Severity> = {
  'text-contrast': 'error',
  'placeholder-contrast': 'error',
  'icon-contrast': 'error',
  'outline-contrast': 'error',
  'placeholder-label': 'warning',
}

const VIEWPORTS = {
  desktop: { viewport: { width: 1280, height: 900 } },
  // As a phone: the page's own `<meta name="viewport">` counts, and `(hover: none)` applies
  mobile: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
}
export type ScreenSize = keyof typeof VIEWPORTS
export const SCREEN_SIZES = Object.keys(VIEWPORTS) as ScreenSize[]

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

/** Without the query and the last slash, which a site may add on its own. */
const addressOf = (url: string) => {
  const { origin, pathname } = new URL(url)
  return origin + pathname.replace(/\/$/, '')
}

/** Checks `urls` on every theme variant and screen size. */
export async function auditPages(browser: Browser, urls: string[], { open = [], sizes = SCREEN_SIZES, ignore = [], session, axe }: ScreenOptions = {}): Promise<ScreenResult> {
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
      const key = [url, issue.rule, issue.selector, issue.colorToken, issue.backgroundToken].join(' ')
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
      if (issue.ratio !== undefined && issue.ratio < known.ratio!) Object.assign(known, issue)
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

  const auditSize = async (page: Page, url: string, size: ScreenSize) => {
    const ids = await page.evaluate(listThemes)
    if (!ids.length) throw new Error(`No Jade theme on ${url}`)
    const looked = new Set<string>()
    for (const theme of ids) {
      themes.add(theme)
      await auditOn(page, url, size, theme, ids, theme === ids[0])
      for (const selector of open) {
        const activator = page.locator(selector).first()
        if (!await activator.isVisible()) continue
        await activator.click()
        opened.add(selector)
        await auditOn(page, url, size, theme, ids, !looked.has(selector))
        looked.add(selector)
        await page.keyboard.press('Escape')
        await page.waitForTimeout(300)
      }
    }
  }

  const pages = await Promise.all(sizes.map(async size => ({ size, page: await browser.newPage({ ...VIEWPORTS[size], ...(session ? { storageState: session } : {}) }) })))
  try {
    const bad = await pages[0]!.page.evaluate(findBadSelector, ignore.map(({ where }) => where))
    if (bad !== undefined) throw new Error(`jade.audit.json: "${bad}" isn't a CSS selector.`)
    // Before the page's own code, where its content security policy doesn't reach
    if (axe) await Promise.all(pages.map(({ page }) => page.addInitScript({ content: axe.source })))
    for (const url of urls) {
      // All sizes load before any is measured: a development server may reload
      // the open pages while it prepares one it hadn't served yet
      await Promise.all(pages.map(({ page }) => visit(page, url)))
      await Promise.all(pages.map(({ page, size }) => auditSize(page, url, size)))
    }
  }
  finally {
    await Promise.all(pages.map(({ page }) => page.close()))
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
