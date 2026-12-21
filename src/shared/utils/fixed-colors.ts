// src/shared/utils/fixed-colors.ts
import type { FixedColorsOption } from '../types'

/**
 * `color.fixed`: colors that mean something by themselves (a rarity, an
 * element) and stay the same on every theme. This file only reads the option;
 * the tokens are made in `css/fixed.ts`, with the color engine.
 */

/** A name, or a part of one: lowercase letters, digits and single hyphens, starting with a letter. */
const NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/
const HEX = /^#(?:[\da-f]{3}|[\da-f]{6})$/i

export interface FixedColors {
  /** `#RRGGBB` by name (`rarity-rare`), in the order they were written. */
  colors: Record<string, string>
  /** One message per entry that was left out, for a build warning. */
  issues: string[]
}

/** `#abc` → `#AABBCC`. */
function expand(hex: string): string {
  const digits = hex.length === 4 ? hex.slice(1).replace(/./g, '$&$&') : hex.slice(1)
  return `#${digits.toUpperCase()}`
}

/**
 * Checks `color.fixed` and flattens it: `{ rarity: { rare: '#2196f3' } }` →
 * `{ 'rarity-rare': '#2196F3' }`. A name that isn't lowercase with hyphens, a
 * value that isn't a `#RGB`/`#RRGGBB` color (no transparency: its contrast
 * would depend on what is behind it) and a name given twice are left out,
 * each with a message.
 */
export function normalizeFixedColors(option: FixedColorsOption | undefined): FixedColors {
  const colors: Record<string, string> = {}
  const issues: string[] = []
  if (!option || typeof option !== 'object') return { colors, issues }

  const add = (name: string, value: unknown, path: string) => {
    if (typeof value !== 'string' || !HEX.test(value)) {
      issues.push(`\`${path}\` is \`${String(value)}\`, which is not a \`#RGB\` or \`#RRGGBB\` color.`)
      return
    }
    if (colors[name]) {
      issues.push(`\`${path}\` is named \`${name}\`, like another fixed color.`)
      return
    }
    colors[name] = expand(value)
  }

  for (const [group, value] of Object.entries(option)) {
    if (!NAME.test(group)) {
      issues.push(`\`color.fixed.${group}\`: names are lowercase letters, digits and hyphens, starting with a letter (\`rarity\`, \`tier-2\`).`)
      continue
    }
    if (value && typeof value === 'object') {
      for (const [name, color] of Object.entries(value)) {
        if (!NAME.test(name)) {
          issues.push(`\`color.fixed.${group}.${name}\`: names are lowercase letters, digits and hyphens, starting with a letter (\`common\`, \`tier-2\`).`)
          continue
        }
        add(`${group}-${name}`, color, `color.fixed.${group}.${name}`)
      }
    }
    else {
      add(group, value, `color.fixed.${group}`)
    }
  }

  return { colors, issues }
}
