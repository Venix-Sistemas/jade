// src/setup/runtime-tokens.ts
// The values behind `useJade().tokens` travel in the public runtime config, so
// inside every page's HTML. The CSS doesn't need them, so they only go along
// when the app reads them.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Nuxt } from '@nuxt/schema'

const SOURCE_FILE = /\.(?:vue|[cm]?[jt]sx?|mdx?)$/
/** Config files name `tokens` to set up themes, not to read them. */
const CONFIG_FILE = /\.config\.[cm]?[jt]s$/
const SKIPPED = new Set(['node_modules', 'dist', 'coverage'])
/** Skipped only at the top of a layer: deeper down they're ordinary folder names. */
const SKIPPED_AT_ROOT = new Set(['public', 'server', 'test', 'tests'])

/**
 * Whether a source file may read `useJade().tokens`. Errs toward `true`: a
 * false positive only costs HTML weight, a false negative leaves the app
 * without the values.
 */
export function readsTokens(source: string): boolean {
  // A `.tokens` class in a stylesheet reads nothing. A space takes its place, so
  // the text around it doesn't join into something that wasn't there
  const code = source.replace(/<style\b[\s\S]*?<\/style>/g, ' ')
  if (!code.includes('tokens')) return false
  return /\.\s*tokens\b|\[\s*(['"`])tokens\1\s*\]/.test(code) // `jade.tokens`, `jade['tokens']`
    || /\{[^{}]*\btokens\b[^{}]*\}\s*=/.test(code) // `const { tokens } = …`
    || (/\b(?:useJade|useVenixTheme)\b/.test(code) && /\btokens\b/.test(code))
}

function someFileReadsTokens(dir: string, atRoot: boolean): boolean {
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  }
  catch {
    return false
  }

  return entries.some((entry) => {
    const { name } = entry
    if (name.startsWith('.')) return false
    if (entry.isDirectory()) {
      if (SKIPPED.has(name) || (atRoot && SKIPPED_AT_ROOT.has(name))) return false
      return someFileReadsTokens(join(dir, name), false)
    }
    if (!entry.isFile() || !SOURCE_FILE.test(name) || CONFIG_FILE.test(name)) return false
    return readsTokens(readFileSync(join(dir, name), 'utf-8'))
  })
}

/**
 * `color.runtimeTokens`. With `'auto'`, looks for a use in the app and its
 * layers; in development always `true`, since the code is still being written.
 */
export function needsRuntimeTokens(nuxt: Nuxt, option: boolean | 'auto'): boolean {
  if (option !== 'auto') return option
  if (nuxt.options.dev) return true

  const dirs = new Set(nuxt.options._layers.flatMap(layer => [layer.config.rootDir, layer.config.srcDir]))
  return [...dirs].some(dir => !!dir && someFileReadsTokens(dir, true))
}
