// src/shared/audit/session.ts
// The saved sign-in the screen audit opens the pages with (`--session`). It is
// as good as a password: only read here, never written, asked for or printed. Node only.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const HOW = 'Save one with: npx playwright open --save-storage=<file> <address of the site>'

/** The path of a session saved by Playwright, once it is safe and readable. */
export function checkSession(path: string): string {
  const file = resolve(path)
  if (!existsSync(file)) throw new Error(`No session at ${path}. ${HOW}`)

  // 1: in a repository and not ignored, or already committed. 128: not in a repository
  if (spawnSync('git', ['check-ignore', '-q', file], { cwd: dirname(file) }).status === 1) {
    throw new Error(`${path} is a sign-in and could be committed. Add it to .gitignore (and take it out of the repository if it is there), or keep it outside the project.`)
  }

  let saved: { cookies?: unknown, origins?: unknown } | null = null
  try {
    saved = JSON.parse(readFileSync(file, 'utf-8'))
  }
  catch { /* said below, without the content */ }
  if (!Array.isArray(saved?.cookies) || !Array.isArray(saved.origins)) throw new Error(`${path} isn't a session saved by Playwright. ${HOW}`)
  return file
}
