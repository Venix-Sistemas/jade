// src/shared/audit/screen.ts
// The audit of the pages on screen (`venix-jade audit --url`): opens each one
// on every theme and screen size, and puts together what was found. Node only.
import type { Browser, Page } from 'playwright-core'
import type { Severity } from './code'
import type { ScreenIgnore } from './config'
import { asksPassword, auditTheme, findBadSelector, listThemes } from './page'
import type { PageIssue } from './page'

export type ScreenRule = PageIssue['rule']

/** How bad each rule is. Only an error makes the command exit with 1. */
export const SCREEN_RULES: Record<ScreenRule, Severity> = {
  'text-contrast': 'error',
  'placeholder-contrast': 'error',
  'icon-contrast': 'error',
  'outline-contrast': 'error',
}

const VIEWPORTS = {
  desktop: { viewport: { width: 1280, height: 900 } },
  // As a phone: the page's own `<meta name="viewport">` counts, and `(hover: none)` applies
  mobile: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
}
export type ScreenSize = keyof typeof VIEWPORTS
export const SCREEN_SIZES = Object.keys(VIEWPORTS) as ScreenSize[]

export interface ScreenFinding extends PageIssue {
  severity: Severity
  /** The page, as given with `--url`. */
  url: string
  sizes: ScreenSize[]
  /** The theme variants it happens on. */
  themes: string[]
  /** The variant with the lowest contrast: the colors and the ratio are the ones there. */
  worstTheme: string
  /** What is wrong, in a sentence. */
  message: string
}

export interface ScreenResult {
  findings: ScreenFinding[]
  /** Every theme variant of the pages. */
  themes: string[]
  sizes: ScreenSize[]
  /** What the project keeps on purpose, and whether these pages have it. */
  ignored: Array<ScreenIgnore & { found: boolean }>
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
}

const NOUNS: Record<ScreenRule, string> = {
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
export async function auditPages(browser: Browser, urls: string[], { open = [], sizes = SCREEN_SIZES, ignore = [], session }: ScreenOptions = {}): Promise<ScreenResult> {
  const found = new Map<string, ScreenFinding>()
  const themes = new Set<string>()
  const opened = new Set<string>()
  const ignored = new Set<number>()
  const redirects = new Map<string, string>()

  const add = (url: string, size: ScreenSize, theme: string, issues: PageIssue[]) => {
    for (const issue of issues) {
      const key = [url, issue.rule, issue.selector, issue.colorToken, issue.backgroundToken].join(' ')
      const known = found.get(key)
      if (!known) {
        found.set(key, { ...issue, severity: SCREEN_RULES[issue.rule], url, sizes: [size], themes: [theme], worstTheme: theme, message: describe(issue) })
        continue
      }
      if (!known.sizes.includes(size)) known.sizes.push(size)
      if (!known.themes.includes(theme)) known.themes.push(theme)
      if (issue.ratio < known.ratio) Object.assign(known, issue, { worstTheme: theme, message: describe(issue) })
    }
  }

  const auditOn = async (page: Page, url: string, size: ScreenSize, theme: string) => {
    const result = await page.evaluate(auditTheme, { theme, ignore })
    result.ignored.forEach(index => ignored.add(index))
    add(url, size, theme, result.issues)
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
    for (const theme of ids) {
      themes.add(theme)
      await auditOn(page, url, size, theme)
      for (const selector of open) {
        const activator = page.locator(selector).first()
        if (!await activator.isVisible()) continue
        await activator.click()
        opened.add(selector)
        await auditOn(page, url, size, theme)
        await page.keyboard.press('Escape')
        await page.waitForTimeout(300)
      }
    }
  }

  const pages = await Promise.all(sizes.map(async size => ({ size, page: await browser.newPage({ ...VIEWPORTS[size], ...(session ? { storageState: session } : {}) }) })))
  try {
    const bad = await pages[0]!.page.evaluate(findBadSelector, ignore.map(({ where }) => where))
    if (bad !== undefined) throw new Error(`jade.audit.json: "${bad}" isn't a CSS selector.`)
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
    || a.ratio - b.ratio
    || a.selector.localeCompare(b.selector))
  return {
    findings,
    themes: allThemes,
    sizes,
    ignored: ignore.map((entry, index) => ({ ...entry, found: ignored.has(index) })),
    redirects: [...redirects].map(([url, to]) => ({ url, to })),
  }
}

export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

/** The findings as text, page by page: what is wrong, how to fix it and where it happens. */
export function screenReport({ findings, themes, sizes, ignored, redirects }: ScreenResult): string {
  const lines: string[] = []
  let current = ''
  for (const finding of findings) {
    if (finding.url !== current) lines.push('', current = finding.url)
    const everywhere = finding.themes.length === themes.length
    lines.push(
      `  ${finding.severity}  ${finding.rule}`,
      `      Element: ${finding.selector}  "${finding.text}"`,
      `      Problem: ${finding.message}`,
      `      Fix: ${finding.fix}`,
      `      Screen size: ${finding.sizes.join(', ')}`,
      `      Themes: ${everywhere ? `all ${themes.length}` : `${finding.themes.length} of ${themes.length}, ${finding.themes.join(', ')}`}${finding.themes.length > 1 ? ` (worst: ${finding.worstTheme})` : ''}`,
    )
  }
  if (ignored.length) lines.push('', 'Ignored by jade.audit.json')
  for (const { rule, where, why, found } of ignored) lines.push(`  ${rule}  ${where}  ${found ? why : 'not found on these pages: take it out if it is gone'}`)
  if (redirects.length) lines.push('')
  for (const { url, to } of redirects) lines.push(`${url} opened ${to}: that is the page checked.`)
  const errors = findings.filter(finding => finding.severity === 'error').length
  lines.push('', `Screen: ${plural(errors, 'error')}, ${plural(findings.length - errors, 'warning')}, over ${plural(themes.length, 'theme variant')} on ${sizes.join(' and ')}.`)
  return lines.join('\n')
}
