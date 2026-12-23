// src/shared/utils/closest.ts

/** How many letters to change, add or remove to turn `a` into `b`. */
function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let last = row[0]!
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j]!
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, last + (a[i - 1] === b[j - 1] ? 0 : 1))
      last = keep
    }
  }
  return row[b.length]!
}

/** The closest of `candidates` to `name`, for a "did you mean" about a name that doesn't exist. */
export function closestOf(name: string, candidates: readonly string[]): string {
  // The same words in another order (`primary-text` for `text-primary`) count as closest
  const words = (value: string) => value.split('-').sort().join('-')
  return candidates.find(known => words(known) === words(name))
    ?? candidates.reduce((best, known) => distance(name, known) < distance(name, best) ? known : best)
}

/** Like `closestOf`, but only for what looks like a slip of the keyboard: `undefined` when nothing is near. */
export function likelyTypoOf(name: string, candidates: readonly string[]): string | undefined {
  const closest = closestOf(name, candidates)
  return distance(name.toLowerCase(), closest.toLowerCase()) <= Math.max(1, Math.floor(closest.length / 3)) ? closest : undefined
}
