// src/setup/split-styles.ts
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { transform } from 'esbuild'
import type { Nuxt } from '@nuxt/schema'
import { ASSETS_BASE } from '../shared/constants'
import { generateDeferredCSS } from '../shared/css'
import { buildResolvedTheme } from '../shared/utils/theme-config'
import { normalizeThemeSelection, resolveThemeSelection } from '../shared/utils/theme-resolve'
import type { ColorOptions, ThemeConfig, ThemeStyles } from '../shared/types'

/** A theme name that is a file name and part of a URL as it is. */
const FILE_NAME = /^[\w-]+$/

/**
 * The variants a visitor who never chose anything gets outside the seasons:
 * the default theme's light and dark.
 */
export function criticalThemes(options: Pick<ColorOptions, 'defaultColor' | 'themes' | 'seasonal' | 'accessibility'>): string[] {
  const { colors } = buildResolvedTheme({
    defaultTheme: options.defaultColor,
    colorThemes: options.themes,
    // The seasons are by date, and a page may be built on any day
    seasonal: false,
    accessibility: options.accessibility,
  })
  const { theme } = normalizeThemeSelection(undefined, undefined, colors)
  return [...new Set((['light', 'dark'] as const).map(mode => resolveThemeSelection({ theme, mode }, colors, mode === 'dark', new Date())))]
}

/**
 * Which themes get a stylesheet of their own, with their variants. The default
 * one stays in the app's, and so does a theme whose name can't name a file (or
 * differs from another's only in case, one file on some systems).
 */
export function themeFiles(theme: ThemeConfig, critical: string[]): Map<string, string[]> {
  const groups = Object.entries(theme.colors?.groups ?? {})
  const lower = groups.map(([name]) => name.toLowerCase())
  const files = new Map<string, string[]>()
  for (const [name, group] of groups) {
    const variants = Object.values(group.variants).filter((id): id is string => !!id)
    if (!FILE_NAME.test(name) || lower.indexOf(name.toLowerCase()) !== lower.lastIndexOf(name.toLowerCase())) continue
    if (variants.some(id => critical.includes(id))) continue
    files.set(name, variants)
  }
  return files
}

/**
 * What the bundler adds next to `color-scheme` in the app's own stylesheet, for
 * a site that uses `light-dark()` on older browsers. These files skip the
 * bundler, so it is added here.
 */
function addSchemeVars(css: string): string {
  return css.replace(/^([ \t]*)color-scheme: (light|dark);/gm, (_, indent: string, scheme: string) => {
    const [light, dark] = scheme === 'light' ? ['initial', ' '] : [' ', 'initial']
    return `${indent}--lightningcss-light:${light};\n${indent}--lightningcss-dark:${dark};\n${indent}color-scheme: ${scheme};`
  })
}

/**
 * One stylesheet per theme but the default, written to the build and served
 * under `/_jade/themes/`. `critical`, in what it returns, is every variant left
 * for the app's own stylesheet.
 */
export async function registerThemeFiles(nuxt: Nuxt, theme: ThemeConfig, critical: string[]): Promise<ThemeStyles | undefined> {
  const built = await Promise.all([...themeFiles(theme, critical)].map(async ([name, variants]) => {
    const css = generateDeferredCSS(theme, id => variants.includes(id))
    if (!css) return undefined
    const { code } = await transform(addSchemeVars(css), { loader: 'css', minify: true })
    return { name, variants, code }
  }))
  const files = built.filter(file => !!file)
  if (!files.length) return undefined

  // One folder name for the set, so the browser needs only the theme's name
  const hash = createHash('sha256')
  for (const { name, code } of files) hash.update(`${name}\n${code}`)
  const version = hash.digest('hex').slice(0, 10)

  const dir = join(nuxt.options.buildDir, 'jade-themes', version)
  const write = () => {
    mkdirSync(dir, { recursive: true })
    for (const { name, code } of files) writeFileSync(join(dir, `${name}.css`), code)
  }
  write()
  // Again once the build starts: it clears the build directory first
  nuxt.hook('build:before', write)

  const path = `${ASSETS_BASE}/themes/${version}/`
  nuxt.options.nitro.publicAssets ||= []
  // The folder changes with the content, so the files can be kept for a year
  nuxt.options.nitro.publicAssets.push({ dir, baseURL: path.slice(0, -1), maxAge: 60 * 60 * 24 * 365 })

  const split = new Set(files.flatMap(file => file.variants))
  return { path, critical: Object.keys(theme.colors?.themes ?? {}).filter(id => id !== 'system' && !split.has(id)) }
}
