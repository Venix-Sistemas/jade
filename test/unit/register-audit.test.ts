import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Nuxt } from '@nuxt/schema'
import { afterAll, describe, expect, it } from 'vitest'
import { registerAudit } from '../../src/setup/register-audit'

const root = mkdtempSync(join(tmpdir(), 'jade-audit-'))
writeFileSync(join(root, 'a.css'), '.a { color: #fff; }')
afterAll(() => rmSync(root, { recursive: true, force: true }))

function build(dev: boolean, options: { failOnError?: boolean, ignore?: string[] } = {}) {
  const hooks: Record<string, () => void> = {}
  const hook = (name: string, run: () => void) => {
    hooks[name] = run
  }
  const nuxt = { options: { dev, rootDir: root, srcDir: root }, hook }
  registerAudit(nuxt as unknown as Nuxt, { enabled: true, failOnError: false, ignore: [], ...options })
  return () => hooks['build:before']!()
}

describe('auditoria no Nuxt', () => {
  it('só avisa por padrão', () => {
    expect(build(false)).not.toThrow()
  })

  it('com `failOnError`, para o build, mas não o dev', () => {
    expect(build(false, { failOnError: true })).toThrow(/a\.css:1/)
    expect(build(true, { failOnError: true })).not.toThrow()
  })

  it('deixa de fora o que está em `ignore`', () => {
    expect(build(false, { failOnError: true, ignore: ['a.css'] })).not.toThrow()
  })
})
