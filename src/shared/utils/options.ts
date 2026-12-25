import { likelyTypoOf } from './closest'

/**
 * Resolves a module option in `boolean | Partial<Config>` form against a base
 * config. `false` disables the feature, an object enables it and merges in
 * customizations, `true` forces the feature enabled (even if the base comes
 * disabled, e.g. `theme.customCursor.enabled: false`), and `undefined` leaves
 * the base config untouched.
 */
export function resolveFeatureOption<T extends { enabled: boolean }>(
  option: boolean | Partial<T> | undefined,
  base: T,
): T {
  if (option === false) {
    return { ...base, enabled: false }
  }

  if (option === true) {
    return { ...base, enabled: true }
  }

  if (typeof option === 'object' && option !== null) {
    return { ...base, ...option, enabled: option.enabled ?? true }
  }

  return base
}

/** " Did you mean `x`?", or nothing when no known name is near. */
export function didYouMean(name: string, known: readonly string[]): string {
  const closest = likelyTypoOf(name, known)
  return closest ? ` Did you mean \`${closest}\`?` : ''
}

/**
 * One message per key of an options object that the module doesn't have, and
 * so ignores. `removed`: the ones it had up to 1.x, with what to do instead.
 */
export function findUnknownKeys(path: string, option: unknown, known: readonly string[], removed: Record<string, string> = {}): string[] {
  if (typeof option !== 'object' || option === null) return []
  return Object.keys(option)
    .filter(key => !known.includes(key))
    .map(key => removed[key]
      ? `\`${path}.${key}\` was removed in 2.0, so it is ignored. ${removed[key]}`
      : `\`${path}.${key}\` is not an option, so it is ignored.${didYouMean(key, known)}`)
}
