// src/shared/audit/files.ts
// The files the code audit reads. Node only.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import type { SourceFile } from './code'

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

/** The sources under `paths`, with their path relative to `root`. */
export function readSources(root: string, paths: string[] = ['.'], ignore: string[] = []): SourceFile[] {
  return paths.flatMap(path => collect(resolve(root, path), found => isIgnored(found, root, ignore)))
    .map(path => ({ path: slashes(relative(root, path)), content: readFileSync(path, 'utf-8') }))
}
