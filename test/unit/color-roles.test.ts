import { describe, expect, it, vi } from 'vitest'
import { parseAuditConfig } from '../../src/shared/audit/config'
import { findRepeatedColors } from '../../src/shared/audit/roles'
import type { ColorRole, RolePiece } from '../../src/shared/audit/roles-page'
import { colorRolesReporter } from '../../src/setup/register-color-roles'
import { colorDifference, hexToLab, labDifference } from '../../src/shared/utils/color-difference'

const roles: ColorRole[] = [
  { name: 'main-action', color: 'primary', where: ['.btn-main'] },
  { name: 'slider', color: 'secondary', where: ['.slider'] },
  { name: 'badge', color: 'accent', where: ['.badge'] },
]
const piece = (role: string, color: string, extra: Partial<RolePiece> = {}): RolePiece => ({ role, color, selector: `main > .${role}`, text: role, asDeclared: true, within: [], ...extra })

describe('diferença entre cores (CIEDE2000)', () => {
  // Pairs of the reference table (Sharma, Wu and Dalal, 2005)
  it.each([
    [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
    [[50, -1, 2], [50, 0, 0], 2.3669],
    [[50, 2.49, -0.001], [50, -2.49, 0.0011], 7.2195],
    [[50, 2.5, 0], [73, 25, -18], 27.1492],
    [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
    [[22.7233, 20.0904, -46.694], [23.0331, 14.973, -42.5619], 2.0373],
    [[2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514], 0.9082],
  ] as Array<[[number, number, number], [number, number, number], number]>)('%j e %j', (first, second, expected) => {
    expect(labDifference(first, second)).toBeCloseTo(expected, 4)
    expect(labDifference(second, first)).toBeCloseTo(expected, 4)
  })

  it('lê o hex', () => {
    expect(hexToLab('#ffffff').map(value => Math.round(Math.abs(value)))).toEqual([100, 0, 0])
    expect(hexToLab('#ff0000').map(value => Math.round(value))).toEqual([53, 80, 67])
    expect(colorDifference('#000000', '#ffffff')).toBeCloseTo(100, 1)
    expect(colorDifference('#0b5cad', '#0B5CAD')).toBe(0)
  })
})

describe('colorRoles no jade.audit.json', () => {
  const parse = (colorRoles: unknown) => {
    const { config, problems } = parseAuditConfig(JSON.stringify({ colorRoles }))
    return { roles: config.colorRoles, problems }
  }

  it('lê as funções, com um seletor só ou uma lista, e a cor fixa do projeto', () => {
    expect(parse({ 'main-action': { color: 'primary', where: '.a' }, 'rare': { color: 'fixed-rare', where: ['.b', '.c'] }, 'by-html': { color: 'accent' } })).toEqual({
      roles: [{ name: 'main-action', color: 'primary', where: ['.a'] }, { name: 'rare', color: 'fixed-rare', where: ['.b', '.c'] }, { name: 'by-html', color: 'accent', where: [] }],
      problems: [],
    })
    expect(parse(undefined)).toEqual({ roles: [], problems: [] })
  })

  it.each([
    ['uma lista', ['x'], 0, 'has to be an object'],
    ['uma função que não é objeto', { a: 'primary' }, 0, '{ "color", "where" }'],
    ['um seletor que não é texto', { a: { color: 'primary', where: [1] } }, 0, 'list of CSS selectors'],
    ['uma cor que não existe', { a: { color: 'primry', where: '.a' } }, 1, 'Did you mean `primary`?'],
    ['nenhuma cor', { a: { where: '.a' } }, 1, '`color` is one of'],
    ['uma chave errada', { a: { color: 'primary', were: '.a' } }, 1, 'Did you mean `where`?'],
    ['a mesma cor em duas funções', { a: { color: 'primary', where: '.a' }, b: { color: 'primary', where: '.b' } }, 2, 'has the color of `a`'],
  ])('avisa de %s', (_, value, count, reason) => {
    const { roles, problems } = parse(value)
    expect(roles).toHaveLength(count)
    expect(problems).toEqual([expect.stringContaining(reason)])
  })
})

describe('comparação', () => {
  const find = (pieces: RolePiece[], ignore?: Array<{ rule: string }>) => findRepeatedColors(pieces, roles, ignore)

  it('não acusa a mesma função repetida nem cores bem diferentes', () => {
    expect(find([piece('main-action', '#0B5CAD'), piece('main-action', '#0B5CAE'), piece('slider', '#C2185B')]).repeated).toEqual([])
  })

  it('acusa a peça fora da cor declarada, com a variável certa', () => {
    const [found, ...rest] = find([piece('slider', '#0B5CAD', { asDeclared: false, token: '--jade-fill-primary' }), piece('main-action', '#0B5CAD', { token: '--jade-fill-primary' })]).repeated
    expect(rest).toEqual([])
    expect(found).toMatchObject({ roles: ['main-action', 'slider'], selector: 'main > .slider', difference: 0, fix: '`slider` is declared as `secondary`: paint it with var(--jade-fill-secondary).' })
    expect(found!.message).toBe('`slider` (#0B5CAD, --jade-fill-primary) and `main-action` (#0B5CAD, --jade-fill-primary, at main > .main-action) are different functions with the same color.')
  })

  it('acusa a primeira das duas, quando é ela a que está fora', () => {
    expect(find([piece('main-action', '#C2185B', { asDeclared: false }), piece('slider', '#C2185B')]).repeated[0]).toMatchObject({ selector: 'main > .main-action' })
  })

  it('acusa duas cores próximas demais, com a diferença e o que fazer quando as duas são as declaradas', () => {
    const [found] = find([piece('main-action', '#0B5CAD'), piece('slider', '#1565C0')]).repeated
    expect(found!.difference).toBeGreaterThan(0)
    expect(found!.message).toContain('too close to tell apart')
    expect(found!.fix).toContain('`secondary` and `primary` too close')
  })

  it('junta as peças de um par num achado, o das duas mais próximas', () => {
    const { repeated } = find([piece('main-action', '#0B5CAD'), piece('slider', '#1565C0'), piece('slider', '#0B5CAD', { selector: 'x' })])
    expect(repeated).toHaveLength(1)
    expect(repeated[0]).toMatchObject({ selector: 'x', difference: 0 })
  })

  it('ignora com motivo pelo seletor de uma das duas, só nessa regra', () => {
    const pieces = [piece('main-action', '#0B5CAD', { within: [0] }), piece('slider', '#0B5CAD')]
    expect(find(pieces, [{ rule: 'repeated-color' }])).toEqual({ repeated: [], ignored: [0] })
    expect(find(pieces, [{ rule: 'text-contrast' }]).repeated).toHaveLength(1)
  })
})

describe('aviso no nuxt dev', () => {
  const same = [piece('main-action', '#0B5CAD'), piece('slider', '#0B5CAD', { asDeclared: false })]
  const start = () => {
    const warn = vi.fn<(message: string) => void>()
    return { warn, report: colorRolesReporter({ colorRoles: roles, ignore: [] }, warn) }
  }

  it('diz a página, o tema, o elemento, o problema e a correção', () => {
    const { warn, report } = start()
    report({ path: '/settings', theme: 'light', pieces: same })
    const [text] = warn.mock.calls[0]!
    for (const part of ['/settings', 'light theme', 'repeated-color', 'main > .slider', 'Problem:', 'Fix:', 'npx venix-jade audit --url']) expect(text).toContain(part)
  })

  it('avisa uma vez, e de novo só se o problema voltar', () => {
    const { warn, report } = start()
    const page = { path: '/', theme: 'light' }
    report({ ...page, pieces: same })
    report({ ...page, theme: 'dark', pieces: same })
    expect(warn).toHaveBeenCalledTimes(1)
    report({ ...page, pieces: [] })
    expect(warn).toHaveBeenCalledTimes(1)
    report({ ...page, pieces: same })
    expect(warn).toHaveBeenCalledTimes(2)
  })

  it('avisa do seletor que não é CSS', () => {
    const { warn, report } = start()
    report({ path: '/', theme: 'light', badSelector: '..x' })
    report({ path: '/', theme: 'light', badSelector: '..x' })
    expect(warn.mock.calls).toEqual([['jade.audit.json: "..x" isn\'t a CSS selector.']])
  })
})
