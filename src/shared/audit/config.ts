// src/shared/audit/config.ts
// `jade.audit.json`, at the project's root: what the project tells the audit.
// Plain JSON, so the command reads it without running the Nuxt config. Node only.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { didYouMean, findUnknownKeys } from '../utils/options'
import { TOKEN_ROLES } from '../token-names'
import type { ColorRole } from './roles-page'
import { SCREEN_RULES } from './screen'

export const AUDIT_CONFIG_FILE = 'jade.audit.json'

/** A screen finding the project keeps on purpose. */
export interface ScreenIgnore {
  rule: string
  /** A CSS selector: the element, or anything inside it. */
  where: string
  why: string
}

export interface AuditConfig {
  ignore: ScreenIgnore[]
  /** What each accent color is for. Empty turns the repeated color check off. */
  colorRoles: ColorRole[]
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''

/**
 * The config of the text of a `jade.audit.json`, and what in it doesn't count,
 * with the reason. `axeRules` are the names axe-core knows; without them (the
 * accessibility check is off) a rule that isn't Jade's is left out in silence.
 */
export function parseAuditConfig(text: string, axeRules?: readonly string[]): { config: AuditConfig, problems: string[] } {
  let content: unknown
  try {
    content = JSON.parse(text)
  }
  catch (error) {
    throw new Error(`${AUDIT_CONFIG_FILE} isn't valid JSON: ${(error as Error).message}`, { cause: error })
  }
  if (!isObject(content)) throw new Error(`${AUDIT_CONFIG_FILE} has to be an object, such as { "ignore": [] }`)

  const rules = [...Object.keys(SCREEN_RULES), ...axeRules ?? []]
  const problems = findUnknownKeys(AUDIT_CONFIG_FILE, content, ['$schema', 'ignore', 'colorRoles'])
  const ignore: ScreenIgnore[] = []
  if (content.ignore !== undefined && !Array.isArray(content.ignore)) problems.push(`${AUDIT_CONFIG_FILE}: \`ignore\` has to be a list, so it was left out.`)
  const entries: unknown[] = Array.isArray(content.ignore) ? content.ignore : []
  entries.forEach((entry, index) => {
    const reject = (reason: string) => problems.push(`${AUDIT_CONFIG_FILE}: \`ignore[${index}]\` doesn't count: ${reason}`)
    if (!isObject(entry)) return reject('it has to be { "rule", "where", "why" }.')
    const { rule, where, why } = entry
    if (!isText(rule)) return reject('`rule` is the name of the rule, as the report writes it.')
    if (!isText(where)) return reject('`where` is the CSS selector of the element.')
    if (!isText(why)) return reject('write in `why` the reason to keep it.')
    if (rules.includes(rule)) ignore.push({ rule, where, why })
    else if (axeRules) reject(`there is no rule \`${rule}\`.${didYouMean(rule, rules)}`)
  })
  return { config: { ignore, colorRoles: parseColorRoles(content.colorRoles, problems) }, problems }
}

/** `{ "slider": { "color": "secondary", "where": [".v-slider"] } }`. What doesn't count is added to `problems`. */
function parseColorRoles(value: unknown, problems: string[]): ColorRole[] {
  if (value === undefined) return []
  if (!isObject(value)) {
    problems.push(`${AUDIT_CONFIG_FILE}: \`colorRoles\` has to be an object, such as { "slider": { "color": "secondary", "where": [".v-slider"] } }, so it was left out.`)
    return []
  }
  const roles: ColorRole[] = []
  for (const [name, entry] of Object.entries(value)) {
    const path = `${AUDIT_CONFIG_FILE}: \`colorRoles.${name}\``
    if (!isObject(entry)) {
      problems.push(`${path} doesn't count: it has to be { "color", "where" }.`)
      continue
    }
    problems.push(...findUnknownKeys(`${AUDIT_CONFIG_FILE}: colorRoles.${name}`, entry, ['color', 'where']))
    const where = isText(entry.where) ? [entry.where] : entry.where ?? []
    if (!Array.isArray(where) || !where.every(isText)) {
      problems.push(`${path} doesn't count: \`where\` is a list of CSS selectors.`)
      continue
    }
    const role: ColorRole = { name, where }
    if (isText(entry.color) && (entry.color.startsWith('fixed-') || (TOKEN_ROLES as readonly string[]).includes(entry.color))) role.color = entry.color
    else problems.push(`${path}: \`color\` is one of ${TOKEN_ROLES.join(', ')}, or \`fixed-<name>\`.${isText(entry.color) ? didYouMean(entry.color, TOKEN_ROLES) : ''}`)
    const same = role.color && roles.find(({ color }) => color === role.color)
    if (same) problems.push(`${path} has the color of \`${same.name}\`, so the two will be reported. If they are one function, declare it once, with the selectors of both.`)
    roles.push(role)
  }
  return roles
}

/** The project's `jade.audit.json`, or an empty config without one. */
export function readAuditConfig(root: string, axeRules?: readonly string[]): { config: AuditConfig, problems: string[] } {
  const file = join(root, AUDIT_CONFIG_FILE)
  return existsSync(file) ? parseAuditConfig(readFileSync(file, 'utf-8'), axeRules) : { config: { ignore: [], colorRoles: [] }, problems: [] }
}
