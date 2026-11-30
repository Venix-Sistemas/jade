// src/setup/color-cache.ts
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { engineResults, seedEngineResults } from '../shared/utils/scale'

/**
 * The color engine's results, kept between starts in
 * `node_modules/.cache/jade/colors.json` of the app.
 *
 * Only what the engine finds is stored (key color, background and ratio → hex):
 * the themes, the module options and the contrast level only decide which
 * entries are asked for, and everything else is computed again on every start,
 * so a change to them can't leave old CSS behind. What would change the entries
 * themselves, the versions below, discards the file.
 *
 * The cache only saves time: a file that is missing, broken, from other
 * versions or impossible to write just means computing again.
 */

/** Bump when the engine in `utils/scale.ts` starts finding other colors for the same input. */
const ENGINE_REVISION = 1

const FILE = 'node_modules/.cache/jade/colors.json'
const ENTRY_ID = /^#[\da-f]{6} #[\da-f]{6} \d+(?:\.\d+)?$/i
const STEP = /^#[\da-f]{6}$/i

interface CacheFile {
  versions: string
  checksum: string
  entries: Array<[string, string]>
}

export interface ColorCache {
  /** Writes what the engine found since the file was read, if anything. */
  save: () => void
}

/** The `version` of the package `name` whose files include `entry`. */
function versionOf(entry: string, name: string): string | undefined {
  for (let folder = dirname(entry); folder !== dirname(folder); folder = dirname(folder)) {
    const manifest = join(folder, 'package.json')
    if (!existsSync(manifest)) continue
    const found = JSON.parse(readFileSync(manifest, 'utf8')) as { name?: string, version?: string }
    if (found.name === name) return found.version
  }
  return undefined
}

/**
 * Everything the stored colors depend on besides their input, or `undefined`
 * when a version can't be told: then nothing is read or written.
 */
export function colorCacheVersions(): string | undefined {
  try {
    const here = createRequire(import.meta.url)
    const leonardo = here.resolve('@adobe/leonardo-contrast-colors')
    // Leonardo's own `chroma-js`, which isn't a dependency of this module
    const chroma = createRequire(leonardo).resolve('chroma-js')
    const versions = {
      jade: versionOf(fileURLToPath(import.meta.url), '@venix-sistemas/jade'),
      leonardo: versionOf(leonardo, '@adobe/leonardo-contrast-colors'),
      chroma: versionOf(chroma, 'chroma-js'),
    }
    if (Object.values(versions).includes(undefined)) return undefined
    // The engine is floating point math: another V8 could round a color the other way
    return JSON.stringify({ ...versions, engine: ENGINE_REVISION, v8: process.versions.v8.split('.', 2).join('.') })
  }
  catch {
    return undefined
  }
}

const checksumOf = (entries: Array<[string, string]>) => createHash('sha256').update(JSON.stringify(entries)).digest('hex')

/** The entries of the file, or none when it can't be trusted. */
function read(file: string, versions: string): Array<[string, string]> {
  try {
    const { versions: from, checksum, entries } = JSON.parse(readFileSync(file, 'utf8')) as CacheFile
    if (from !== versions || checksum !== checksumOf(entries)) return []
    return entries.filter(([id, step]) => ENTRY_ID.test(id) && STEP.test(step))
  }
  catch {
    return []
  }
}

/**
 * Written aside and renamed over the file, so another start reading it at the
 * same time sees the old content or the new one, never half of it.
 */
function write(file: string, content: CacheFile): void {
  const aside = `${file}.${randomUUID()}.tmp`
  try {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(aside, JSON.stringify(content))
    renameSync(aside, file)
  }
  catch {
    // No permission, a full disk, the file held by another process: the next start computes again
    try {
      rmSync(aside, { force: true })
    }
    catch { /* nothing left to do */ }
  }
}

/** Reads the app's cache into the engine. `save()` once the colors are generated. */
export function openColorCache(rootDir: string, versions = colorCacheVersions()): ColorCache {
  if (!versions) return { save: () => {} }

  const file = join(rootDir, FILE)
  const stored = read(file, versions)
  seedEngineResults(stored)
  const known = new Set(stored.map(([id]) => id))

  return {
    save() {
      const entries = [...engineResults()]
      if (entries.every(([id]) => known.has(id))) return
      write(file, { versions, checksum: checksumOf(entries), entries })
      for (const [id] of entries) known.add(id)
    },
  }
}
