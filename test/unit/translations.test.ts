import { describe, it, expect } from 'vitest'
import { DEFAULT_LOCALE, LOCALE_MAP } from '../../src/shared/constants'
import { LAB_TEXT } from '../../src/shared/lab/text'
import { loadTheme } from '../../src/shared/utils/load'

// O seletor fala os idiomas de `LOCALE_MAP`, mas só os que os nomes dos temas
// têm são detectados: um nome sem tradução deixa o menu em dois idiomas.
const LOCALES = Object.values(LOCALE_MAP).sort()

describe('traduções', () => {
  const { groups, modes } = loadTheme().colors

  it.each(Object.entries({ ...modes, ...groups }))('deve ter o nome de %s em todos os idiomas do seletor', (_name, { translations }) => {
    expect(Object.keys(translations ?? {}).sort()).toEqual(LOCALES)
    expect(Object.values(translations ?? {}).every(Boolean)).toBe(true)
  })

  it('deve ter os textos do editor de cores nos mesmos idiomas, sem faltar nenhum', () => {
    expect(Object.keys(LAB_TEXT).sort()).toEqual(LOCALES)
    const keys = Object.keys(LAB_TEXT[DEFAULT_LOCALE])
    for (const [locale, strings] of Object.entries(LAB_TEXT)) {
      expect(Object.keys(strings), locale).toEqual(keys)
      expect(Object.values(strings).every(Boolean), locale).toBe(true)
      expect(strings.adjusted, locale).toContain('{color}')
    }
  })
})
