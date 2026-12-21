// src/setup/register-audit.ts
// The code audit inside `nuxt dev` and `nuxt build`: whoever runs the project,
// a person or an assistant, sees the wrong colors without asking for them.
import { resolve, relative } from 'node:path'
import { useLogger } from '@nuxt/kit'
import type { Nuxt } from '@nuxt/schema'
import { auditCode } from '../shared/audit/code'
import type { CodeFinding } from '../shared/audit/code'
import { detectStack, readSources } from '../shared/audit/files'

export interface AuditOptions {
  enabled: boolean
  /** `nuxt build` stops on an error. */
  failOnError: boolean
  /** Files or folders left out, relative to the project root. */
  ignore: string[]
}

const SHOWN = 20

export function auditReport(findings: CodeFinding[]): string {
  const errors = findings.filter(finding => finding.severity === 'error').length
  // Errors first: they are the ones that must not be cut off
  const shown = [...findings].sort((a, b) => Number(a.severity !== 'error') - Number(b.severity !== 'error')).slice(0, SHOWN)
  return [
    `Color audit: ${errors} error(s), ${findings.length - errors} warning(s).`,
    ...shown.map(finding => `  ${finding.file}:${finding.line}  ${finding.severity}  ${finding.rule}  ${finding.code}\n      ${finding.message}`),
    ...(findings.length > SHOWN ? [`  …and ${findings.length - SHOWN} more.`] : []),
    'Fix them before finishing (guide: node_modules/@venix-sistemas/jade/AI.md). All of them: npx venix-jade audit',
  ].join('\n')
}

/**
 * `cursor`: whether the module's cursor is on, which the config file alone may not tell.
 * `fixed`: the names of the fixed colors (`color.fixed`), so a token of another name is reported.
 */
export function registerAudit(nuxt: Nuxt, options: AuditOptions, cursor = true, fixed: readonly string[] = []) {
  // `nuxt prepare` (on install) has nothing to say
  if (!options.enabled || nuxt.options._prepare) return

  const logger = useLogger('jade')
  const root = nuxt.options.rootDir
  const audit = () => auditCode(readSources(root, ['.'], options.ignore), { ...detectStack(root), cursor, fixed })

  nuxt.hook('build:before', () => {
    const findings = audit()
    if (!findings.length) return
    if (options.failOnError && !nuxt.options.dev && findings.some(finding => finding.severity === 'error')) {
      throw new Error(`[jade] ${auditReport(findings)}`)
    }
    logger.warn(auditReport(findings))
  })

  // On each save, only what the saved file got wrong
  nuxt.hook('builder:watch', (event, path) => {
    if (event !== 'add' && event !== 'change') return
    const saved = relative(root, resolve(nuxt.options.srcDir, path)).replaceAll('\\', '/')
    const findings = audit().filter(finding => finding.file === saved)
    if (findings.length) logger.warn(auditReport(findings))
  })
}
