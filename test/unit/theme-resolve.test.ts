import { describe, it, expect } from 'vitest'
import {
  isColorTheme,
  getActiveSeasonalTheme,
  getDateRange,
  getEasterSunday,
  getSeasonDates,
  getDefaultSelection,
  normalizeThemeSelection,
  resolveThemeSelection,
  resolveThemePreference,
  resolveServerTheme,
} from '../../src/shared/utils/theme-resolve'
import type { ColorModel } from '../../src/shared/utils/theme-resolve'
import { normalizeColorThemes } from '../../src/shared/utils/merge-themes'
import { buildResolvedTheme } from '../../src/shared/utils/theme-config'
import type { ThemeEntry } from '../../src/shared/types'
import { decodeChoices } from '../../src/shared/lab/choice'

const entries: Record<string, ThemeEntry> = {
  // UI placeholder (see theme.json) — exists as a key but has no color at
  // all, only used to show "Automatic" in a theme picker.
  system: { translations: { 'en-US': 'Automatic' } },
  venix: {
    dark: { id: 'dark', primary: '#111111' },
    light: { id: 'light', primary: '#eeeeee' },
  },
}

const carnival: ThemeEntry = {
  seasonal: true,
  dateRange: { start: '02-01', end: '02-10' },
  dark: { id: 'carnival', primary: '#ff00ff' },
  light: { primary: '#ffccff' },
}

function model(extra: Record<string, ThemeEntry> = {}, defaultColor = 'dark'): ColorModel {
  return { ...normalizeColorThemes({ ...entries, ...extra }), defaultColor }
}

const base = model()
const seasonal = model({ carnival })
const feb5 = new Date(2026, 1, 5)
const jun1 = new Date(2026, 5, 1)

describe('isColorTheme', () => {
  it('deve ser falso para um tema sem cores', () => {
    expect(isColorTheme({ translations: { 'en-US': 'Automatic' } })).toBe(false)
  })

  it('deve ser verdadeiro para um tema com `primary`', () => {
    expect(isColorTheme(base.themes.dark)).toBe(true)
  })

  it('deve ser falso para undefined', () => {
    expect(isColorTheme(undefined)).toBe(false)
  })
})

describe('getActiveSeasonalTheme', () => {
  it('deve retornar o tema sazonal ativo dentro do intervalo de datas', () => {
    expect(getActiveSeasonalTheme(seasonal.groups, 'dark', feb5)).toBe('carnival')
    expect(getActiveSeasonalTheme(seasonal.groups, 'light', feb5)).toBe('carnival')
  })

  it('não deve retornar o tema sazonal fora do intervalo de datas', () => {
    expect(getActiveSeasonalTheme(seasonal.groups, 'dark', jun1)).toBeNull()
  })

  it('não deve retornar um tema sazonal sem variante para o modo', () => {
    const darkOnly = model({ carnival: { ...carnival, light: undefined } })
    expect(getActiveSeasonalTheme(darkOnly.groups, 'light', feb5)).toBeNull()
    expect(getActiveSeasonalTheme(darkOnly.groups, 'dark', feb5)).toBe('carnival')
  })

  it('nunca deve considerar a chave "system"', () => {
    const withSeasonalSystem = model({
      carnival,
      system: { seasonal: true, dateRange: { start: '01-01', end: '12-31' }, translations: {} },
    })
    expect(getActiveSeasonalTheme(withSeasonalSystem.groups, 'dark', feb5)).not.toBe('system')
  })
})

describe('getDefaultSelection', () => {
  it('um id de variante (`dark`) vira o tema dela no modo dela', () => {
    expect(getDefaultSelection(base)).toEqual({ theme: 'venix', mode: 'dark', fallbackTheme: 'venix' })
  })

  it('um nome de tema segue o modo do sistema', () => {
    expect(getDefaultSelection(model({}, 'venix'))).toEqual({ theme: 'venix', mode: 'system', fallbackTheme: 'venix' })
  })

  it('`system` deixa tema e modo automáticos, com o primeiro tema não sazonal como base', () => {
    expect(getDefaultSelection(model({ carnival }, 'system'))).toEqual({ theme: 'system', mode: 'system', fallbackTheme: 'venix' })
  })
})

describe('normalizeThemeSelection (cookies, inclusive os de antes da separação tema/modo)', () => {
  it.each([
    // [tema salvo, modo salvo, esperado]
    ['dark', undefined, { theme: 'venix', mode: 'dark' }],
    ['light', undefined, { theme: 'venix', mode: 'light' }],
    ['carnival', undefined, { theme: 'carnival', mode: 'dark' }],
    ['system', undefined, { theme: 'system', mode: 'system' }],
    ['system', 'light', { theme: 'system', mode: 'light' }],
    ['venix', 'system', { theme: 'venix', mode: 'system' }],
    ['dark', 'light', { theme: 'venix', mode: 'light' }],
    ['inexistente', undefined, { theme: 'venix', mode: 'dark' }],
    [undefined, undefined, { theme: 'venix', mode: 'dark' }],
    ['venix', 'roxo', { theme: 'venix', mode: 'dark' }],
  ] as const)('%s + %s → %o', (themePreference, modePreference, expected) => {
    expect(normalizeThemeSelection(themePreference, modePreference, seasonal)).toEqual(expected)
  })

  it('um tema legado de nome igual a um tema novo (`carnival`) mantém o modo salvo', () => {
    expect(normalizeThemeSelection('carnival', 'light', seasonal)).toEqual({ theme: 'carnival', mode: 'light' })
  })
})

describe('nomes dos temas embutidos até a 1.x, salvos nos cookies', () => {
  const { colors } = buildResolvedTheme()

  it.each([
    ['natal', 'dark', 'christmas-dark'],
    ['natal-light', undefined, 'christmas-light'],
    ['carnaval', 'light', 'carnival-light'],
    ['pascoa', 'dark', 'easter-dark'],
    ['pascoa-dark', undefined, 'easter-dark'],
    ['namorados', 'light', 'valentines-light'],
    ['halloween', 'dark', 'halloween-dark'],
  ])('%s + %s → %s', (saved, mode, expected) => {
    expect(resolveThemePreference(saved, mode, colors, mode !== 'dark')).toBe(expected)
  })

  it('não troca o nome de um tema do projeto', () => {
    const own = model({ natal: { light: { primary: '#ff0000' }, dark: { primary: '#ff0000' } } })
    expect(normalizeThemeSelection('natal', 'light', own)).toEqual({ theme: 'natal', mode: 'light' })
  })

  it('usa a variante antiga como pista de claro ou escuro no servidor', () => {
    expect(resolveServerTheme('venix', 'system', 'natal-light', colors)).toBe('light')
    expect(resolveServerTheme('venix', 'system', 'natal', colors)).toBe('dark')
  })

  it('mantém as cores que o visitante mudou (`color.lab`)', () => {
    const saved = decodeChoices('natal,0,s,d|natal-light,0,g,q|halloween,1,v,d', Object.keys(colors.themes))
    expect(Object.keys(saved)).toEqual(['christmas-dark', 'christmas-light', 'halloween-dark'])
  })
})

describe('normalizeThemeSelection sem temas sazonais', () => {
  it('"system" como tema vira o tema base, que é o que ele aplicaria', () => {
    expect(normalizeThemeSelection('system', undefined, base)).toEqual({ theme: 'venix', mode: 'system' })
    expect(normalizeThemeSelection('christmas', 'dark', base)).toEqual({ theme: 'venix', mode: 'dark' })
  })
})

describe('resolveThemeSelection', () => {
  it('modo "system" segue o SO', () => {
    expect(resolveThemeSelection({ theme: 'venix', mode: 'system' }, base, true)).toBe('dark')
    expect(resolveThemeSelection({ theme: 'venix', mode: 'system' }, base, false)).toBe('light')
  })

  it('um modo fixo ignora o SO', () => {
    expect(resolveThemeSelection({ theme: 'venix', mode: 'light' }, base, true)).toBe('light')
  })

  it('tema "system" usa o sazonal ativo, na variante do modo', () => {
    expect(resolveThemeSelection({ theme: 'system', mode: 'dark' }, seasonal, false, feb5)).toBe('carnival')
    expect(resolveThemeSelection({ theme: 'system', mode: 'light' }, seasonal, true, feb5)).toBe('carnival-light')
  })

  it('tema "system" fora de temporada usa o tema padrão', () => {
    expect(resolveThemeSelection({ theme: 'system', mode: 'light' }, seasonal, true, jun1)).toBe('light')
  })

  it('um tema sazonal pode ser escolhido fora da temporada', () => {
    expect(resolveThemeSelection({ theme: 'carnival', mode: 'light' }, seasonal, true, jun1)).toBe('carnival-light')
  })

  it('um tema com uma só variante usa a que tem, qualquer que seja o modo', () => {
    const darkOnly = model({ noite: { dark: { primary: '#000000' } } })
    expect(resolveThemeSelection({ theme: 'noite', mode: 'light' }, darkOnly, false)).toBe('noite-dark')
  })

  it('NUNCA deve retornar "system" como tema resolvido', () => {
    expect(resolveThemeSelection({ theme: 'system', mode: 'system' }, base, true)).not.toBe('system')
  })

  it('deve cair no tema padrão quando o tema não existe', () => {
    expect(resolveThemeSelection({ theme: 'inexistente', mode: 'dark' }, base, true)).toBe('dark')
  })

  it('deve cair em uma variante válida quando até o tema padrão é inválido', () => {
    expect(resolveThemeSelection({ theme: 'inexistente', mode: 'dark' }, model({}, 'tambem-inexistente'), true)).toBe('dark')
  })
})

describe('resolveThemePreference', () => {
  it('normaliza e resolve direto dos cookies', () => {
    expect(resolveThemePreference('light', undefined, base, true)).toBe('light')
    expect(resolveThemePreference('system', undefined, base, false)).toBe('light')
    expect(resolveThemePreference('venix', 'dark', base, false)).toBe('dark')
  })
})

describe('getEasterSunday', () => {
  it.each([
    [2024, '2024-03-31'],
    [2025, '2025-04-20'],
    [2026, '2026-04-05'],
    [2027, '2027-03-28'],
    [2029, '2029-04-01'],
    [2038, '2038-04-25'],
  ])('%i → %s', (year, expected) => {
    const easter = getEasterSunday(year)
    const iso = `${easter.getFullYear()}-${String(easter.getMonth() + 1).padStart(2, '0')}-${String(easter.getDate()).padStart(2, '0')}`
    expect(iso).toBe(expected)
  })
})

describe('dateRange relativo à Páscoa', () => {
  // Carnaval: ~2 semanas antes até a Quarta-feira de Cinzas (`easter-46`)
  const carnavalGroups = model({
    carnival: { ...carnival, dateRange: { start: 'easter-62', end: 'easter-46' } },
  }).groups

  it.each([
    // 2026: Carnaval 14–17/02, Cinzas 18/02
    ['2026-02-02', 'carnival'],
    ['2026-02-17', 'carnival'],
    ['2026-02-18', 'carnival'],
    ['2026-02-19', null],
    ['2026-02-01', null],
    // 2027: Carnaval 06–09/02 — fora do antigo intervalo fixo 14/02–05/03
    ['2027-02-09', 'carnival'],
    ['2027-02-11', null],
    ['2027-01-25', 'carnival'],
  ])('%s → %s', (date, expected) => {
    expect(getActiveSeasonalTheme(carnavalGroups, 'dark', new Date(`${date}T12:00:00`))).toBe(expected)
  })

  it('aceita `easter` e `easter+N` sem deslocamento negativo', () => {
    const easter = model({
      easter: { seasonal: true, dateRange: { start: 'easter', end: 'easter+1' }, light: { primary: '#eeeeee' } },
    }).groups
    expect(getActiveSeasonalTheme(easter, 'light', new Date('2026-04-05T12:00:00'))).toBe('easter')
    expect(getActiveSeasonalTheme(easter, 'light', new Date('2026-04-06T12:00:00'))).toBe('easter')
    expect(getActiveSeasonalTheme(easter, 'light', new Date('2026-04-07T12:00:00'))).toBeNull()
  })
})

describe('temas sazonais embutidos', () => {
  const builtIn = buildResolvedTheme().colors

  it.each([
    // 2026: Páscoa em 05/04 — de Domingo de Ramos (29/03) à segunda (06/04)
    ['2026-03-28', null],
    ['2026-03-29', 'easter'],
    ['2026-04-05', 'easter'],
    ['2026-04-06', 'easter'],
    ['2026-04-07', null],
    // Carnaval 2026 continua só com o Carnaval
    ['2026-02-17', 'carnival'],
  ])('%s → %s', (date, expected) => {
    expect(getActiveSeasonalTheme(builtIn.groups, 'light', new Date(`${date}T12:00:00`))).toBe(expected)
  })

  it.each([
    // Em português do Brasil, de 01/06 ao dia 12
    ['pt-BR', '2026-05-31', null],
    ['pt-BR', '2026-06-01', 'valentines'],
    ['pt-BR', '2026-06-12', 'valentines'],
    ['pt-BR', '2026-06-13', null],
    ['pt-BR', '2027-02-14', null],
    // Nos outros idiomas (e sem idioma), a semana do 14 de fevereiro
    ['en-US', '2027-02-14', 'valentines'],
    ['pt-PT', '2027-02-14', 'valentines'],
    [undefined, '2027-02-14', 'valentines'],
    ['en-US', '2026-06-12', null],
    // Dentro do Carnaval de 2026 (30/01 a 18/02), a estação mais curta vence
    ['en-US', '2026-02-06', 'carnival'],
    ['en-US', '2026-02-10', 'valentines'],
    ['en-US', '2026-02-15', 'carnival'],
    ['pt-BR', '2026-02-10', 'carnival'],
  ])('valentines em %s: %s → %s', (locale, date, expected) => {
    expect(getActiveSeasonalTheme(builtIn.groups, 'light', new Date(`${date}T12:00:00`), locale)).toBe(expected)
  })

  it('deve aceitar o idioma sem a região como chave', () => {
    const range = { start: '06-01', end: '06-12' }
    const meta = { dateRange: { start: '02-07', end: '02-14' }, localeDateRanges: { pt: range } }
    expect(getDateRange(meta, 'pt-PT')).toBe(range)
    expect(getDateRange(meta, 'en-US')).toBe(meta.dateRange)
  })

  it('deve trocar as datas por idioma pelas do projeto quando ele define só `dateRange`', () => {
    const dateRange = { start: '09-01', end: '09-20' }
    const own = buildResolvedTheme({ colorThemes: { valentines: { dateRange } } }).colors.groups.valentines!
    expect(getDateRange(own, 'pt-BR')).toEqual(dateRange)
    const kept = buildResolvedTheme({ colorThemes: { valentines: { translations: { 'en-US': 'Love' } } } }).colors.groups.valentines!
    expect(getDateRange(kept, 'pt-BR')).toEqual({ start: '06-01', end: '06-12' })
  })

  it('a Páscoa resolve para a variante do modo escolhido', () => {
    const easter = new Date('2026-04-05T12:00:00')
    expect(resolveThemeSelection({ theme: 'system', mode: 'light' }, builtIn, true, easter)).toBe('easter-light')
    expect(resolveThemeSelection({ theme: 'system', mode: 'dark' }, builtIn, false, easter)).toBe('easter-dark')
  })
})

describe('resolveServerTheme (SSR, sem matchMedia)', () => {
  it('não devolve um tema sazonal salvo em outra época: recalcula pela data', () => {
    // Cookie resolvido de fevereiro (carnival); em junho o automático é o base
    expect(resolveServerTheme('system', 'system', 'carnival', seasonal, jun1)).toBe('dark')
    expect(resolveServerTheme('system', 'system', 'carnival', seasonal, feb5)).toBe('carnival')
  })

  it('usa o cookie resolvido só como pista de claro/escuro no modo automático', () => {
    expect(resolveServerTheme('venix', 'system', 'light', base, jun1)).toBe('light')
    expect(resolveServerTheme('venix', 'system', 'dark', base, jun1)).toBe('dark')
  })

  it('o modo escolhido explicitamente vence a pista', () => {
    expect(resolveServerTheme('venix', 'dark', 'light', base, jun1)).toBe('dark')
  })

  it('sem pista válida, assume escuro', () => {
    expect(resolveServerTheme('venix', 'system', undefined, base, jun1)).toBe('dark')
    expect(resolveServerTheme('venix', 'system', 'inexistente', base, jun1)).toBe('dark')
  })
})

describe('getSeasonDates (as datas mostradas no seletor)', () => {
  const day = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  const range = (start: string, end: string, now: Date) => {
    const dates = getSeasonDates({ seasonal: true, dateRange: { start, end } }, now)
    return dates && [day(dates.start), day(dates.end)]
  }

  it('dá as datas deste ano enquanto o período não acabou', () => {
    expect(range('10-01', '10-31', new Date(2026, 9, 22))).toEqual(['2026-10-01', '2026-10-31'])
    expect(range('10-01', '10-31', new Date(2026, 2, 1))).toEqual(['2026-10-01', '2026-10-31'])
  })

  it('passa para o próximo ano depois que o período acaba', () => {
    expect(range('12-01', '12-26', new Date(2026, 11, 27))).toEqual(['2027-12-01', '2027-12-26'])
  })

  it('calcula as datas relativas à Páscoa do ano certo', () => {
    // Páscoa de 2027: 28/03 — o Carnaval de 2026 já passou em outubro
    expect(range('easter-65', 'easter-46', new Date(2026, 9, 22))).toEqual(['2027-01-22', '2027-02-10'])
    // Páscoa de 2026: 05/04
    expect(range('easter-7', 'easter+1', new Date(2026, 0, 10))).toEqual(['2026-03-29', '2026-04-06'])
  })

  it('atravessa a virada do ano', () => {
    expect(range('12-20', '01-05', new Date(2027, 0, 2))).toEqual(['2026-12-20', '2027-01-05'])
    expect(range('12-20', '01-05', new Date(2026, 5, 1))).toEqual(['2026-12-20', '2027-01-05'])
  })

  it('não dá datas para um tema que não é sazonal ou sem dateRange válido', () => {
    expect(getSeasonDates({ dateRange: { start: '10-01', end: '10-31' } }, new Date(2026, 9, 22))).toBeNull()
    expect(getSeasonDates({ seasonal: true }, new Date(2026, 9, 22))).toBeNull()
    expect(range('outubro', '10-31', new Date(2026, 9, 22))).toBeNull()
  })
})
