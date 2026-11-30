import { describe, it, expect } from 'vitest'
import { dropLabPrefetch } from '../../src/setup/lab-prefetch'

// Como o Nuxt descreve o build: o plugin e o seletor entram no `entry`, o
// editor e o motor de cores chegam por import dinâmico.
const manifest = (root: string) => ({
  'entry.js': {
    src: 'entry.js',
    dynamicImports: [`${root}/runtime/components/ThemeLabPanel.vue`, `${root}/shared/lab/preview.js`, 'pages/about.vue'],
  },
  [`${root}/runtime/components/ThemeLabPanel.vue`]: {
    src: `${root}/runtime/components/ThemeLabPanel.vue`,
    css: ['ThemeLabPanel.abc.css'],
    dynamicImports: [`${root}/shared/lab/preview.js`],
  },
  [`${root}/shared/lab/preview.js`]: { src: `${root}/shared/lab/preview.js` },
  'ThemeLabPanel.abc.css': { file: 'ThemeLabPanel.abc.css' },
  'pages/about.vue': { src: 'pages/about.vue' },
})

describe('dropLabPrefetch', () => {
  it.each([
    '../node_modules/@venix-sistemas/jade/dist',
    '../node_modules/.pnpm/@venix-sistemas+jade@1.6.1/node_modules/@venix-sistemas/jade/dist',
    '../src',
  ])('deve tirar o editor e o motor de cores do prefetch (%s)', (root) => {
    const build = manifest(root)
    // A folha de estilos do editor listada sozinha
    build['entry.js']!.dynamicImports!.push('ThemeLabPanel.abc.css')

    dropLabPrefetch(build)

    expect(build['entry.js']!.dynamicImports).toEqual(['pages/about.vue'])
    expect(build[`${root}/runtime/components/ThemeLabPanel.vue`]!.dynamicImports).toEqual([])
    // Os arquivos continuam no build: é só o prefetch que sai
    expect(Object.keys(build)).toHaveLength(5)
  })

  it('não deve mexer num componente do projeto com o mesmo nome', () => {
    const build = {
      'entry.js': { dynamicImports: ['components/ThemeLabPanel.vue'] },
      'components/ThemeLabPanel.vue': { src: 'components/ThemeLabPanel.vue' },
    }
    dropLabPrefetch(build)
    expect(build['entry.js'].dynamicImports).toEqual(['components/ThemeLabPanel.vue'])
  })
})
