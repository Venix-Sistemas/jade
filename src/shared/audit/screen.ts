// src/shared/audit/screen.ts
// The audit of the pages on screen (`venix-jade audit --url`): opens each one
// on every theme and screen size, and puts together what was found. Node only.
import type { Browser, Page } from 'playwright-core'
import type { Severity } from './code'
import { auditTheme, listThemes } from './page'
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
}

export interface ScreenOptions {
  /** Selectors to click, for what only shows when opened. */
  open?: string[]
  sizes?: ScreenSize[]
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

/** Checks `urls` on every theme variant and screen size. */
export async function auditPages(browser: Browser, urls: string[], { open = [], sizes = SCREEN_SIZES }: ScreenOptions = {}): Promise<ScreenResult> {
  const found = new Map<string, ScreenFinding>()
  const themes = new Set<string>()
  const opened = new Set<string>()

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

  const auditSize = async (page: Page, url: string, size: ScreenSize) => {
    const ids = await page.evaluate(listThemes)
    if (!ids.length) throw new Error(`No Jade theme on ${url}`)
    for (const theme of ids) {
      themes.add(theme)
      add(url, size, theme, await page.evaluate(auditTheme, theme))
      for (const selector of open) {
        const activator = page.locator(selector).first()
        if (!await activator.isVisible()) continue
        await activator.click()
        opened.add(selector)
        add(url, size, theme, await page.evaluate(auditTheme, theme))
        await page.keyboard.press('Escape')
        await page.waitForTimeout(300)
      }
    }
  }

  const pages = await Promise.all(sizes.map(async size => ({ size, page: await browser.newPage(VIEWPORTS[size]) })))
  try {
    for (const url of urls) {
      // All sizes load before any is measured: a development server may reload
      // the open pages while it prepares one it hadn't served yet
      await Promise.all(pages.map(({ page }) => page.goto(url, { waitUntil: 'networkidle', timeout: 120_000 })))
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
  return { findings, themes: allThemes, sizes }
}

export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

/** The findings as text, page by page: what is wrong, how to fix it and where it happens. */
export function screenReport({ findings, themes, sizes }: ScreenResult): string {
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
  const errors = findings.filter(finding => finding.severity === 'error').length
  lines.push('', `Screen: ${plural(errors, 'error')}, ${plural(findings.length - errors, 'warning')}, over ${plural(themes.length, 'theme variant')} on ${sizes.join(' and ')}.`)
  return lines.join('\n')
}
