// src/shared/audit/roles.ts
// One color, one function: warns when things with different functions are seen
// with the same color, or with two that are hard to tell apart. The page is
// measured by `roles-page.ts`; here the colors are compared.
import { hexToLab, labDifference } from '../utils/color-difference'
import type { ColorRole, RolePiece } from './roles-page'

export const REPEATED_COLOR = 'repeated-color'

/** Two colors closer than this (CIEDE2000) are taken for the same one. */
export const MIN_DIFFERENCE = 8

export interface RepeatedColor {
  /** The two functions. */
  roles: [string, string]
  /** The piece to change, and the color each one has. */
  selector: string
  text: string
  color: string
  otherColor: string
  difference: number
  message: string
  fix: string
}

/** The variable that paints with a declared color. */
const variableOf = (color: string) => color.startsWith('fixed-') ? `var(--jade-${color})` : `var(--jade-fill-${color})`

/**
 * The pairs of functions with the same or nearly the same color, each with its
 * closest two pieces. `ignored` has the positions in `ignore` of what was left
 * out: an entry that takes in either of the two pieces does it.
 */
export function findRepeatedColors(pieces: RolePiece[], roles: ColorRole[], ignore: Array<{ rule: string }> = []): { repeated: RepeatedColor[], ignored: number[] } {
  const ignored = new Set<number>()
  const closest = new Map<string, { first: RolePiece, second: RolePiece, difference: number }>()
  const measured = pieces.map(piece => ({ piece, lab: hexToLab(piece.color) }))
  // In the order they are declared, so a pair has the same name wherever it is found
  const order = (role: string) => {
    const index = roles.findIndex(({ name }) => name === role)
    return index < 0 ? roles.length : index
  }
  measured.sort((a, b) => order(a.piece.role) - order(b.piece.role) || a.piece.role.localeCompare(b.piece.role))

  measured.forEach(({ piece: first, lab }, index) => {
    for (const { piece: second, lab: other } of measured.slice(index + 1)) {
      if (first.role === second.role) continue
      const difference = labDifference(lab, other)
      if (difference >= MIN_DIFFERENCE) continue
      const kept = [...first.within, ...second.within].find(entry => ignore[entry]?.rule === REPEATED_COLOR)
      if (kept !== undefined) {
        ignored.add(kept)
        continue
      }
      const key = JSON.stringify([first.role, second.role])
      if (difference < (closest.get(key)?.difference ?? Infinity)) closest.set(key, { first, second, difference })
    }
  })

  const colorOf = (role: string) => roles.find(({ name }) => name === role)?.color
  const seen = ({ color, token }: RolePiece) => token ? `${color}, ${token}` : color
  const repeated = [...closest.values()].map(({ first, second, difference }): RepeatedColor => {
    // The one that isn't in its own color is the one to change; else the one declared last
    const wrong = first.asDeclared === false && second.asDeclared !== false ? first : second
    const other = wrong === first ? second : first
    const color = colorOf(wrong.role)
    const bothRight = first.asDeclared === true && second.asDeclared === true
    return {
      roles: [first.role, second.role],
      selector: wrong.selector,
      text: wrong.text,
      color: wrong.color,
      otherColor: other.color,
      difference: Math.round(difference * 10) / 10,
      message: `\`${wrong.role}\` (${seen(wrong)}) and \`${other.role}\` (${seen(other)}, at ${other.selector}) are different functions ${wrong.color === other.color ? 'with the same color' : `with colors too close to tell apart: a difference of ${difference.toFixed(1)}, and ${MIN_DIFFERENCE} is the least`}.`,
      fix: wrong.asDeclared === false
        ? `\`${wrong.role}\` is declared as \`${color}\`: paint it with ${variableOf(color!)}.`
        : bothRight && color !== colorOf(other.role)
          ? `Both have the color declared for them, and these themes have \`${color}\` and \`${colorOf(other.role)}\` too close. Give one of the two another color in jade.audit.json and in its styles, or tell them apart by shape or icon and keep this in \`ignore\`.`
          : `Paint one of the two with another color of the theme, such as var(--jade-fill-secondary) or var(--jade-fill-accent), and declare it in jade.audit.json. If they are the same function, declare them as one.`,
    }
  })
  return { repeated, ignored: [...ignored] }
}
