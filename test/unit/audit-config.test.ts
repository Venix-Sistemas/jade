import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { axeFix, axeMessage, loadAxe } from '../../src/shared/audit/axe'
import { parseAuditConfig, readAuditConfig } from '../../src/shared/audit/config'
import { checkSession } from '../../src/shared/audit/session'

const AXE_RULES = ['image-alt', 'target-size']
const parse = (content: unknown, rules: string[] | undefined = AXE_RULES) => parseAuditConfig(JSON.stringify(content), rules)

describe('jade.audit.json', () => {
  const entry = { rule: 'text-contrast', where: '.map', why: 'The art of the map' }

  it('lê o que ignorar, e não reclama do que está certo', () => {
    expect(parse({ $schema: 'x', ignore: [entry] })).toEqual({ config: { ignore: [entry], colorRoles: [] }, problems: [] })
    expect(parse({})).toEqual({ config: { ignore: [], colorRoles: [] }, problems: [] })
    expect(readAuditConfig(tmpdir())).toEqual({ config: { ignore: [], colorRoles: [] }, problems: [] })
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

  it('aceita as regras do axe-core, e sem ele não reclama delas', () => {
    const image = { ...entry, rule: 'image-alt' }
    expect(parse({ ignore: [entry, image] })).toEqual({ config: { ignore: [entry, image], colorRoles: [] }, problems: [] })
    expect(parseAuditConfig(JSON.stringify({ ignore: [entry, image] }))).toEqual({ config: { ignore: [entry], colorRoles: [] }, problems: [] })
  })

  it('avisa de uma chave que não existe, e para num arquivo que não é JSON', () => {
    expect(parse({ ignored: [] }).problems).toEqual([expect.stringContaining('Did you mean `ignore`?')])
    expect(parse({ ignore: entry }).problems).toEqual([expect.stringContaining('has to be a list')])
    expect(() => parseAuditConfig('{ ignore: [] }')).toThrow('jade.audit.json isn\'t valid JSON')
    expect(() => parseAuditConfig('[]')).toThrow('has to be an object')
  })
})

describe('axe-core', () => {
  const issue = { rule: 'x', selector: 'a', text: '', wcag: true, help: 'Things must work', details: ['It is broken'], guide: 'https://example.com/x' }

  it('sem ele instalado, diz como instalar e como dispensar', () => {
    expect(() => loadAxe(tmpdir())).toThrow(/npm install -D axe-core.*--no-a11y/)
  })

  it('não traz as regras de contraste, que o Jade mede', () => {
    const { rules } = loadAxe()
    expect(rules).toContain('button-name')
    expect(rules).not.toContain('color-contrast')
  })

  it('usa a explicação do axe-core na regra que não tem uma do Jade', () => {
    expect(axeMessage(issue)).toBe('Things must work. It is broken.')
    expect(axeFix(issue)).toBe('Solve this: It is broken. Guide: https://example.com/x')
    expect(axeFix({ ...issue, details: ['No text', 'No label'] })).toBe('Solve one of these: No text; No label. Guide: https://example.com/x')
    expect(axeFix({ ...issue, details: [] })).toBe('See the guide. Guide: https://example.com/x')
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
