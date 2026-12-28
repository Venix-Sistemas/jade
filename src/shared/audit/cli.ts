// src/shared/audit/cli.ts
// The `venix-jade` command. Node only: nothing of the module or the app imports it.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadAxe } from './axe'
import { auditCode } from './code'
import type { CodeFinding } from './code'
import { readAuditConfig } from './config'
import { detectStack, readSources } from './files'
import { SCREEN_SIZES, auditPages, plural, screenReport } from './screen'
import type { ScreenFinding, ScreenResult, ScreenSize } from './screen'
import { checkSession } from './session'
import { withClaudeBlock } from './claude'

const HELP = `venix-jade: checks how a project uses the Jade colors

  venix-jade audit [folders...]       the code (default: the current folder)
  venix-jade audit --url <address>    also the page on screen, on every theme (repeatable)
      --open <selector>           also with this clicked, for menus and dialogs (repeatable)
      --size <desktop|mobile>     only on this screen size (default: both)
      --session <file>            signed in, with a session saved by Playwright
      --no-a11y                   only the contrast: no axe-core rules, no keyboard
      --ignore <path>             leaves a file or folder out (repeatable)
      --no-code                       only the pages
      --json                          the findings as JSON
  venix-jade claude                   adds the color guide to this project's CLAUDE.md

Exits with 1 when there is an error. \`jade-audit-ignore\` in a comment on a line,
or the line above, keeps the code audit quiet about it; \`jade-audit-ignore-file\`
about the whole file. What the page audit finds is left out in \`ignore\`, in jade.audit.json.`

/** Playwright, from the project first: it is optional, only the page audit needs it. */
async function loadBrowser() {
  const require = createRequire(pathToFileURL(join(process.cwd(), 'package.json')))
  for (const name of ['playwright', 'playwright-core']) {
    let found: string
    try {
      found = require.resolve(name)
    }
    catch {
      continue
    }
    const playwright = await import(pathToFileURL(found).href)
    const chromium = playwright.chromium ?? playwright.default.chromium
    // Its own browser when installed, else the one on the machine
    for (const channel of [undefined, 'chrome', 'msedge']) {
      try {
        // Without the graphics card: the keyboard check takes many small images, and would wait for whatever else is using it
        return await chromium.launch({ args: ['--disable-gpu'], ...(channel ? { channel } : {}) })
      }
      catch { /* the next one */ }
    }
    throw new Error('No browser to open the page with. Install one: npx playwright install chromium')
  }
  throw new Error('The page audit needs Playwright: npm install -D playwright')
}

function printCode(findings: CodeFinding[], files: number) {
  let current = ''
  for (const finding of findings) {
    if (finding.file !== current) console.log(`\n${current = finding.file}`)
    console.log(`  ${finding.line}  ${finding.severity}  ${finding.rule}\n      ${finding.code}\n      ${finding.message}`)
  }
  const errors = findings.filter(finding => finding.severity === 'error').length
  console.log(`\nCode: ${plural(errors, 'error')}, ${plural(findings.length - errors, 'warning')} in ${plural(files, 'file')}.`)
}

export async function run(argv: string[]): Promise<number> {
  const [command, ...rest] = argv

  if (command === 'claude') {
    const file = resolve('CLAUDE.md')
    writeFileSync(file, withClaudeBlock(existsSync(file) ? readFileSync(file, 'utf-8') : ''))
    console.log(`The Jade color guide is now in ${file}`)
    return 0
  }
  if (command !== 'audit') {
    console.log(HELP)
    return command && command !== 'help' && command !== '--help' ? 1 : 0
  }

  const urls: string[] = []
  const paths: string[] = []
  const open: string[] = []
  const ignore: string[] = []
  const sizes: ScreenSize[] = []
  let sessionFile = ''
  for (let i = 0; i < rest.length; i++) {
    const argument = rest[i]!
    if (argument === '--url' && rest[i + 1]) urls.push(rest[++i]!)
    else if (argument === '--ignore' && rest[i + 1]) ignore.push(rest[++i]!)
    else if (argument === '--open' && rest[i + 1]) open.push(rest[++i]!)
    else if (argument === '--session' && rest[i + 1]) sessionFile = rest[++i]!
    else if (argument === '--size') {
      const size = SCREEN_SIZES.find(known => known === rest[i + 1])
      if (!size) {
        console.error(`--size is one of: ${SCREEN_SIZES.join(', ')}`)
        return 1
      }
      if (!sizes.includes(size)) sizes.push(size)
      i++
    }
    else if (!argument.startsWith('--')) paths.push(argument)
    else if (!['--no-code', '--no-a11y', '--json'].includes(argument)) {
      console.error(`Unknown option: ${argument}`)
      return 1
    }
  }

  const json = rest.includes('--json')
  let code: CodeFinding[] = []
  if (!rest.includes('--no-code')) {
    const missing = paths.find(path => !existsSync(path))
    if (missing) {
      console.error(`No such file or folder: ${missing}`)
      return 1
    }
    const files = readSources(process.cwd(), paths.length ? paths : ['.'], ignore)
    code = auditCode(files, detectStack(process.cwd()))
    if (!json) printCode(code, files.length)
  }

  let screen: ScreenFinding[] = []
  let kept: Pick<ScreenResult, 'ignored' | 'review'> = { ignored: [], review: [] }
  if (urls.length) {
    try {
      const session = sessionFile ? checkSession(sessionFile) : undefined
      const axe = rest.includes('--no-a11y') ? undefined : loadAxe()
      const { config, problems } = readAuditConfig(process.cwd(), axe?.rules)
      // Not on the standard output, which `--json` keeps for the data
      for (const problem of problems) console.error(problem)
      const browser = await loadBrowser()
      try {
        const result = await auditPages(browser, urls, { open, session, axe, keyboard: !!axe, ignore: config.ignore, colorRoles: config.colorRoles, ...(sizes.length ? { sizes } : {}) })
        screen = result.findings
        kept = { ignored: result.ignored, review: result.review }
        if (!json) console.log(screenReport(result))
      }
      finally {
        await browser.close()
      }
    }
    catch (error) {
      console.error((error as Error).message)
      return 1
    }
  }

  if (json) console.log(JSON.stringify({ code, screen, ...kept }, null, 2))
  return [...code, ...screen].some(finding => finding.severity === 'error') ? 1 : 0
}
