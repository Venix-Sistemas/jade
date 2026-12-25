import { customizeTheme } from '../../../src/setup/customize-theme'
import { loadTheme } from '../../../src/shared/utils/load'
import type { ContrastLevel } from '../../../src/shared/types'

/**
 * Todos os temas embutidos mais alguns personalizados, com tokens em todos,
 * como o setup do módulo os monta.
 */
export function colorTheme(contrast: ContrastLevel, highContrast: boolean) {
  return customizeTheme(loadTheme(), {
    vuetify0: true,
    experimental: true,
    color: {
      contrast,
      highContrast,
      lab: true,
      themes: {
        oceano: {
          light: { primary: '#0B6E8A', secondary: '#0A6462', background: '#F4FAFC' },
          dark: { primary: '#4FC3D9', secondary: '#7FD8C9', background: '#08141A' },
        },
        // Sementes difíceis: claras demais, escuras demais, sem matiz e um fundo colorido
        extremos: {
          light: { primary: '#FFE600', background: '#FFF8F0', neutralTint: 'vivid', brandAreas: true },
          dark: { primary: '#111111', background: '#2A0033', borders: 'soft', menu: 'bold' },
        },
        // Só um fundo, no meio da escala de luminosidade
        cinza: { neutralTint: false, light: { id: 'cinza', primary: '#808080', background: '#9A9A9A' } },
      },
    },
  })
}
