import { describe, it, expect } from 'vitest'
import { findThemeConfigIssues } from '../../src/shared/utils/merge-themes'
import { getBaseThemeEntries } from '../../src/shared/utils/theme-config'
import type { ThemeEntry } from '../../src/shared/types'

const base = getBaseThemeEntries()
const issues = (themes?: Record<string, Partial<ThemeEntry>>) => findThemeConfigIssues(base, themes)

describe('findThemeConfigIssues', () => {
  it('has nothing to say about the built-in themes or a valid project theme', () => {
    expect(issues()).toEqual([])
    expect(issues({
      summer: {
        seasonal: true,
        dateRange: { start: '06-21', end: 'easter+10' },
        light: { primary: '#ff8800', background: '#fff' },
        dark: { primary: '#FFAA00' },
      },
    })).toEqual([])
  })

  it('warns about a color that is not a hex, which is dropped', () => {
    const messages = issues({ promo: { light: { primary: 'rgb(255 0 0)', secondary: 'red', accent: 'FF0000', error: '#ff00' } } })

    expect(messages).toHaveLength(4)
    expect(messages[0]).toContain('`color.themes.promo.light.primary`')
    expect(messages[0]).toContain('"rgb(255 0 0)"')
    expect(messages.join('\n')).toContain('`color.themes.promo.light.secondary`')
  })

  it('checks an override of a built-in theme too', () => {
    expect(issues({ venix: { dark: { primary: 'tomato' } } })[0]).toContain('`color.themes.venix.dark.primary`')
  })

  it('warns about a name that does not exist, with the closest one', () => {
    const messages = issues({ promo: { bordres: 'soft', light: { primry: '#ff0000', zzzzzz: 1 } } as never })

    expect(messages).toHaveLength(3)
    expect(messages[0]).toContain('`color.themes.promo.bordres` is not a theme option')
    expect(messages[0]).toContain('Did you mean `borders`?')
    expect(messages[1]).toContain('Did you mean `primary`?')
    expect(messages[2]).not.toContain('Did you mean')
  })

  it('warns about a name at the wrong level, which nothing reads', () => {
    const messages = issues({ promo: { primary: '#ff0000', light: { primary: '#ff0000', tokens: {} } } as never })

    expect(messages).toHaveLength(2)
    expect(messages[0]).toContain('`color.themes.promo.primary` is ignored there: it goes inside `light` or `dark`')
    expect(messages[1]).toContain('`color.themes.promo.light.tokens` is ignored there: it goes on the theme')
  })

  it('warns about a choice with a value that does not exist', () => {
    const messages = issues({ promo: { brandAreas: 'bold', light: { neutralTint: 'strong', menu: 'faint' }, dark: { backgroundTone: 'yes' } } as never })

    expect(messages).toHaveLength(3)
    expect(messages[0]).toContain('`color.themes.promo.brandAreas` is `"bold"`')
    expect(messages[0]).toContain('(`true`, `false`)')
    expect(messages[1]).toContain('(`true`, `false`, `\'vivid\'`, `\'gray\'`)')
    expect(messages[2]).toContain('`color.themes.promo.dark.backgroundTone`')
  })

  it('says what replaces what 2.0 removed', () => {
    const messages = issues({ promo: { surfaces: 'bold', dark: true, primary: '#ff0000' }, other: { light: { primary: '#ff0000', neutralBackgrounds: true } } } as never)

    expect(messages).toHaveLength(4)
    expect(messages[0]).toContain('`color.themes.promo.surfaces` was removed in 2.0')
    expect(messages[0]).toContain('`brandAreas: true`')
    expect(messages[1]).toContain('`color.themes.promo.dark` is `true`, from the format of 1.x')
    expect(messages[2]).toContain('`color.themes.promo.primary` is ignored there: it goes inside `light` or `dark`')
    expect(messages[3]).toContain('`color.themes.other.light.neutralBackgrounds` was removed in 2.0')
    expect(messages[3]).toContain('`neutralTint: \'gray\'`')
  })

  it('avisa das superfícies e dos booleanos de `tokens` que a 2.0 deixou de ler', () => {
    const messages = issues({ mar: { tokens: true, light: { primary: '#ff0000', background2: '#eeeeee', background3: '#dddddd' } }, sol: { tokens: false } } as never)
    expect(messages).toHaveLength(4)
    expect(messages[0]).toContain('`color.themes.mar.tokens` is `true`, which does nothing since 2.0')
    expect(messages[1]).toContain('`color.themes.mar.light.background2` was removed in 2.0, so it is ignored. The `bg-subtle` token replaces it')
    expect(messages[2]).toContain('`bg-muted`')
    expect(messages[3]).toContain('`color.themes.sol.tokens` is `false`')
  })

  it('avisa quando um nome antigo de tema embutido criaria um tema novo', () => {
    const [message, ...rest] = issues({ natal: { light: { menu: 'soft' } } })
    expect(rest).toEqual([])
    expect(message).toContain('`color.themes.natal` is a new theme')
    expect(message).toContain('`christmas`')
    // Um tema do próprio projeto com esse nome
    expect(issues({ natal: { translations: { 'pt-BR': 'Natal' }, light: { primary: '#ff0000' } } })).toEqual([])
  })

  it('accepts every documented option', () => {
    expect(issues({
      full: {
        accessibility: true, prefersContrast: true, contrast: 'AAA', translations: { 'en-US': 'Full' }, icon: '🎨', tokens: { 'bg-subtle': 'neutral-3' },
        neutralTint: 'gray', brandAreas: true, borders: 'soft', menu: 'plain', backgroundTone: 'brand',
        light: { id: 'full', primary: '#ff0000', background: '#fff', neutralTint: false, brandAreas: false, borders: 'default', menu: 'faint', backgroundTone: 'theme' },
      },
    })).toEqual([])
  })

  it('warns about a seasonal theme without a dateRange', () => {
    const messages = issues({ promo: { seasonal: true, light: { primary: '#ff0000' } } })

    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('no `dateRange`')
  })

  it('warns about a dateRange without seasonal: true', () => {
    const messages = issues({ promo: { dateRange: { start: '01-01', end: '01-10' }, light: { primary: '#ff0000' } } })

    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('without `seasonal: true`')
  })

  it('warns about each bound that is not a date', () => {
    const range = (start: string, end: string) => issues({ promo: { seasonal: true, dateRange: { start, end }, light: { primary: '#ff0000' } } })

    expect(range('13-45', '01-03')).toHaveLength(1)
    expect(range('13-45', '01-03')[0]).toContain('`color.themes.promo.dateRange.start`')
    expect(range('1201', 'easter-x')).toHaveLength(2)
    expect(range('02-30', '04-31')).toHaveLength(2)
    expect(range('02-29', '12-1')).toEqual([])
    expect(range(' easter-47 ', 'easter+1')).toEqual([])
  })

  it('warns about two variants with the same id', () => {
    const messages = issues({
      one: { light: { primary: '#ff0000', id: 'shared' } },
      two: { dark: { primary: '#00ff00', id: 'shared' } },
    })

    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('`color.themes.one.light` and `color.themes.two.dark`')
    expect(messages[0]).toContain('`shared`')
  })

  it('warns when a project variant takes the id of a built-in one', () => {
    const messages = issues({ mine: { dark: { primary: '#00ff00', id: 'carnival-dark' } } })

    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('`color.themes.mine.dark`')
    expect(messages[0]).toContain('`color.themes.carnival.dark`')
  })
})
