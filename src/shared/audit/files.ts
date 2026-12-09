// src/shared/audit/files.ts
// The files the code audit reads. Node only.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import type { SourceFile, Stack } from './code'

const SKIPPED_FOLDERS = new Set(['node_modules', 'dist', 'coverage', 'test', 'tests', '__tests__'])
const SOURCES = /\.(?:vue|css|scss|less|[jt]sx?|mjs|mts)$/
/** Not written by hand, or not what the app shows. */
const SKIPPED_FILES = /\.(?:min\.\w+|d\.m?ts|(?:test|spec)\.\w+)$/

const slashes = (path: string) => path.replaceAll('\\', '/')

/** `ignore` are files or folders, relative to `root`. */
function isIgnored(path: string, root: string, ignore: string[]): boolean {
  const own = slashes(relative(root, path))
  return ignore.some((entry) => {
    const prefix = slashes(relative(root, resolve(root, entry)))
    return own === prefix || own.startsWith(`${prefix}/`)
  })
}

/** Server code writes e-mails and documents, where the theme doesn't reach. */
const SERVER_SCRIPT = /(?:^|\/)server\/.*\.(?:[jt]s|mjs|mts)$/

function collect(path: string, skip: (path: string) => boolean, files: string[] = []): string[] {
  if (statSync(path).isFile()) {
    if (SOURCES.test(path) && !skip(path)) files.push(path)
    return files
  }
  for (const entry of readdirSync(path, { withFileTypes: true })) {
    const child = join(path, entry.name)
    if (skip(child)) continue
    // Hidden folders are build output and tools (`.nuxt`, `.output`, `.git`)
    if (entry.isDirectory()) {
      if (!SKIPPED_FOLDERS.has(entry.name) && !entry.name.startsWith('.')) collect(child, skip, files)
    }
    else if (SOURCES.test(entry.name) && !SKIPPED_FILES.test(entry.name)) {
      files.push(child)
    }
  }
  return files
}

/** The root's `docs` and server scripts, unless that folder was asked for by name. */
function isOutsideTheApp(found: string, asked: string): boolean {
  if (/^(?:\.\/)?(?:docs|server)(?:\/|$)/.test(slashes(asked))) return false
  return found === 'docs' || SERVER_SCRIPT.test(found)
}

/** The sources under `paths`, with their path relative to `root`. */
export function readSources(root: string, paths: string[] = ['.'], ignore: string[] = []): SourceFile[] {
  return paths.flatMap(path => collect(resolve(root, path), found => isIgnored(found, root, ignore) || isOutsideTheApp(slashes(relative(root, found)), path)))
    .map(path => ({ path: slashes(relative(root, path)), content: readFileSync(path, 'utf-8') }))
}

const NUXT_CONFIGS = ['nuxt.config.ts', 'nuxt.config.js', 'nuxt.config.mjs']
/** `cursor: false` (or `enabled: false`) in the module's options. */
const CURSOR_OFF = /(?<![\w-])cursor\s*:\s*(?:false|\{\s*enabled\s*:\s*false)/

const UNO_CONFIGS = ['uno.config.ts', 'uno.config.js', 'uno.config.mjs', 'unocss.config.ts', 'unocss.config.js']

/** What the project at `root` paints with: Vuetify in its dependencies, the Jade preset in its UnoCSS config. */
export function detectStack(root: string): Stack {
  const read = (name: string) => existsSync(join(root, name)) ? readFileSync(join(root, name), 'utf-8') : ''
  return {
    vuetify: /"(?:vuetify|vuetify-nuxt-module)"\s*:/.test(read('package.json')),
    unocss: UNO_CONFIGS.some(name => /(?:jade|venix)UnoPreset/.test(read(name))),
    cursor: !NUXT_CONFIGS.some(name => CURSOR_OFF.test(read(name))),
  }
}
