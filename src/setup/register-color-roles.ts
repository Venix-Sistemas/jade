// src/setup/register-color-roles.ts
// One color, one function (`colorRoles` in `jade.audit.json`) inside `nuxt dev`:
// the page open in the browser says what it shows, on the theme it is on, and
// the warning comes out in the terminal. Every theme is up to `venix-jade audit`.
import { join } from 'node:path'
import { addPlugin, addTemplate, addVitePlugin, useLogger } from '@nuxt/kit'
import type { Resolver } from '@nuxt/kit'
import type { Nuxt } from '@nuxt/schema'
import { AUDIT_CONFIG_FILE, readAuditConfig } from '../shared/audit/config'
import type { AuditConfig } from '../shared/audit/config'
import { REPEATED_COLOR, findRepeatedColors } from '../shared/audit/roles'
import type { RolePiece } from '../shared/audit/roles-page'
import { COLOR_ROLES_EVENT } from '../shared/constants'

/** What the page sends: what it shows, or a selector of the file it couldn't read. */
export interface ColorRolesMessage {
  path: string
  theme: string
  pieces?: RolePiece[]
  badSelector?: string
}

/** Turns what the pages send into warnings, each one said once until it is solved. */
export function colorRolesReporter({ colorRoles, ignore }: AuditConfig, warn: (message: string) => void) {
  const said = new Map<string, Set<string>>()
  return ({ path, theme, pieces = [], badSelector }: ColorRolesMessage) => {
    // By page and not by theme: going through the themes would repeat the same pair on each
    const before = said.get(path) ?? new Set()
    if (badSelector !== undefined) {
      if (!before.has(badSelector)) warn(`${AUDIT_CONFIG_FILE}: "${badSelector}" isn't a CSS selector.`)
      said.set(path, new Set([badSelector]))
      return
    }
    const { repeated } = findRepeatedColors(pieces, colorRoles, ignore)
    const fresh = repeated.filter(({ roles }) => !before.has(roles.join(' ')))
    said.set(path, new Set(repeated.map(({ roles }) => roles.join(' '))))
    if (!fresh.length) return
    warn([
      `Color audit of ${path}, on the ${theme} theme: ${fresh.length} warning(s).`,
      ...fresh.map(({ selector, text, message, fix }) => `  ${REPEATED_COLOR}  ${selector}  "${text}"\n      Problem: ${message}\n      Fix: ${fix}`),
      'On every theme and screen size: npx venix-jade audit --url <address of the page>',
    ].join('\n'))
  }
}

export function registerColorRoles(nuxt: Nuxt, resolver: Resolver) {
  if (!nuxt.options.dev || nuxt.options._prepare) return
  const logger = useLogger('jade')
  // A change in the file starts the server again, and so does creating it. Nuxt only knows paths with `/`
  nuxt.options.watch.push(join(nuxt.options.rootDir, AUDIT_CONFIG_FILE).replaceAll('\\', '/'))

  let config: AuditConfig
  try {
    const read = readAuditConfig(nuxt.options.rootDir)
    config = read.config
    for (const problem of read.problems) logger.warn(problem)
  }
  catch (error) {
    logger.warn((error as Error).message)
    return
  }
  // Without the declaration there is nothing to compare, and nothing is added to the page
  if (!config.colorRoles.length) return

  const { colorRoles, ignore } = config
  addTemplate({
    filename: 'jade-color-roles.mjs',
    getContents: () => `export default ${JSON.stringify({ roles: colorRoles, ignore: ignore.map(({ where }) => ({ where })) })}`,
  })
  addPlugin({ src: resolver.resolve('./runtime/plugins/color-roles.client'), mode: 'client' })

  const report = colorRolesReporter(config, message => logger.warn(message))
  addVitePlugin({
    name: 'jade:color-roles',
    configureServer(server) {
      server.ws.on(COLOR_ROLES_EVENT, report)
    },
  }, { server: false })
}
