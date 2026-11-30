// src/setup/init-script.ts
import { transform } from 'esbuild'
import initTheme from '../runtime/scripts/theme-init'
import type { InitScriptSources } from '../runtime/scripts/theme-init'
import { createThemeResolver } from '../shared/utils/theme-resolver'

/** One function's source, minified and still an expression. */
async function minifyFunction(fn: (...args: never[]) => unknown): Promise<string> {
  // Assigned to a name: a function on its own would be dropped as unused.
  // `es2019` keeps the syntax the browsers got before (no `?.` or `??`).
  const { code } = await transform(`x=${fn.toString()}`, { loader: 'js', minify: true, target: 'es2019' })
  return code.trim().replace(/^x=/, '').replace(/;$/, '')
}

/**
 * The functions of the pre-hydration script, minified: they go inline in every
 * server-rendered page, where no bundler touches them. Each one must stay
 * self-contained (see `runtime/scripts/theme-init.ts`).
 */
export async function minifyInitScript(): Promise<InitScriptSources> {
  const [init, resolver] = await Promise.all([minifyFunction(initTheme), minifyFunction(createThemeResolver)])
  return { init, resolver }
}
