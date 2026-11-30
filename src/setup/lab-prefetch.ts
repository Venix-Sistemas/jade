// src/setup/lab-prefetch.ts
import type { Nuxt } from '@nuxt/schema'

/** The color editor and the color engine it imports, as keys of the build manifest (module sources). */
const ON_DEMAND = /(?:^|\/)(?:runtime\/components\/ThemeLabPanel\.vue|shared\/lab\/preview\.[jt]s)$/

interface ManifestChunk {
  src?: string
  css?: string[]
  dynamicImports?: string[]
}

/**
 * Takes the color editor out of what Nuxt prefetches. It is a dynamic import,
 * so every visitor would download it (and, with `color.lab`, the color
 * engine) while the browser is idle, though few ever open it. The import
 * itself stays: the files come when the editor is opened.
 */
export function dropLabPrefetch(manifest: Record<string, ManifestChunk>): void {
  const skip = new Set<string>()
  for (const [key, chunk] of Object.entries(manifest)) {
    if (!ON_DEMAND.test(chunk.src ?? key)) continue
    skip.add(key)
    // Its stylesheet, which may be listed on its own
    for (const file of chunk.css ?? []) skip.add(file)
  }
  if (!skip.size) return

  for (const chunk of Object.values(manifest)) {
    if (chunk.dynamicImports) chunk.dynamicImports = chunk.dynamicImports.filter(key => !skip.has(key))
  }
}

export function registerLabPrefetch(nuxt: Nuxt) {
  nuxt.hook('build:manifest', dropLabPrefetch)
}
