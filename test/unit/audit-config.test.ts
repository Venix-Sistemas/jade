import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { parseAuditConfig, readAuditConfig } from '../../src/shared/audit/config'
import { checkSession } from '../../src/shared/audit/session'

const parse = (content: unknown) => parseAuditConfig(JSON.stringify(content))

describe('jade.audit.json', () => {
  const entry = { rule: 'text-contrast', where: '.map', why: 'The art of the map' }

  it('lê o que ignorar, e não reclama do que está certo', () => {
    expect(parse({ $schema: 'x', ignore: [entry] })).toEqual({ config: { ignore: [entry] }, problems: [] })
    expect(parse({})).toEqual({ config: { ignore: [] }, problems: [] })
    expect(readAuditConfig(tmpdir())).toEqual({ config: { ignore: [] }, problems: [] })
  })

  it.each([
    ['sem motivo', { ...entry, why: undefined }, '`why`'],
    ['com o motivo em branco', { ...entry, why: '  ' }, '`why`'],
    ['sem seletor', { ...entry, where: '' }, '`where`'],
    ['com uma regra que não existe', { ...entry, rule: 'text-contrst' }, 'Did you mean `text-contrast`?'],
    ['que não é um objeto', 'text-contrast', '{ "rule", "where", "why" }'],
  ])('não aplica um item %s, e diz por quê', (_, item, reason) => {
    const { config, problems } = parse({ ignore: [entry, item] })
    expect(config.ignore).toEqual([entry])
    expect(problems).toEqual([expect.stringContaining('`ignore[1]` doesn\'t count')])
    expect(problems[0]).toContain(reason)
  })

  it('avisa de uma chave que não existe, e para num arquivo que não é JSON', () => {
    expect(parse({ ignored: [] }).problems).toEqual([expect.stringContaining('Did you mean `ignore`?')])
    expect(parse({ ignore: entry }).problems).toEqual([expect.stringContaining('has to be a list')])
    expect(() => parseAuditConfig('{ ignore: [] }')).toThrow('jade.audit.json isn\'t valid JSON')
    expect(() => parseAuditConfig('[]')).toThrow('has to be an object')
  })
})

describe('sessão salva', () => {
  const root = mkdtempSync(join(tmpdir(), 'jade-session-'))
  const save = (path: string, content = '{"cookies":[],"origins":[]}') => {
    writeFileSync(join(root, path), content)
    return join(root, path)
  }
  beforeAll(() => {
    mkdirSync(join(root, 'repo/.auth'), { recursive: true })
    execFileSync('git', ['init', '-q', join(root, 'repo')])
    save('repo/.gitignore', '.auth\n')
  })
  afterAll(() => rmSync(root, { recursive: true, force: true }))

  it('aceita fora de um repositório, ou dentro dele no `.gitignore`', () => {
    for (const file of [save('user.json'), save('repo/.auth/user.json')]) expect(checkSession(file)).toBe(file)
  })

  it('recusa a que pode ir num commit, mesmo com o `.gitignore` posto depois', () => {
    expect(() => checkSession(save('repo/user.json'))).toThrow('.gitignore')
    const committed = save('repo/.auth/old.json')
    execFileSync('git', ['add', '-f', '.auth/old.json'], { cwd: join(root, 'repo') })
    expect(() => checkSession(committed)).toThrow('.gitignore')
  })

  it('diz como salvar quando falta ou não é do Playwright, sem mostrar o conteúdo', () => {
    expect(() => checkSession(join(root, 'nada.json'))).toThrow('--save-storage')
    for (const content of ['segredo', '{"token":"segredo"}', 'null']) {
      const file = save('outra.json', content)
      expect(() => checkSession(file)).toThrow('isn\'t a session saved by Playwright')
      expect(() => checkSession(file)).not.toThrow('segredo')
    }
  })
})
