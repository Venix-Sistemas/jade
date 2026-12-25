// src/shared/css/vuetify0.ts
import type { ThemeColors } from '../types'
import { TOKEN_ROLES } from '../token-names'

/**
 * The colors of a variant under Vuetify0's names (`--v0-primary`,
 * `--v0-on-surface`…), pointing at the semantic tokens, so they follow
 * whatever those become, inside a bold panel included.
 */
export function vuetify0Colors(colors: ThemeColors): Record<string, string> {
  const roles = TOKEN_ROLES.filter(role => colors[role] || colors.primary).flatMap(role => [
    [role, `var(--jade-fill-${role})`],
    [`on-${role}`, `var(--jade-on-${role})`],
  ])
  return {
    ...Object.fromEntries(roles) as Record<string, string>,
    'background': 'var(--jade-bg)',
    'on-background': 'var(--jade-text)',
    'surface': 'var(--jade-bg-subtle)',
    'on-surface': 'var(--jade-text)',
    'divider': 'var(--jade-border)',
  }
}

/** The `--v0-*` declarations of a variant, one per line. */
export function vuetify0Vars(colors: ThemeColors): string {
  return Object.entries(vuetify0Colors(colors))
    .map(([name, value]) => `  --v0-${name}: ${value};`)
    .join('\n')
}
