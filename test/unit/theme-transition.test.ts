import { describe, it, expect, vi } from 'vitest'
import { createThemeTransition, DEFAULT_TRANSITION_MAX_NODES, resolveTransitionMaxNodes, resolveTransitionMode, SLOW_TRANSITION_MS } from '../../src/shared/utils/theme-transition'
import type { ThemeTransitionEnv, ThemeTransitionMode } from '../../src/shared/utils/theme-transition'
import { processTheme } from '../../src/shared/css'
import { customizeTheme } from '../../src/setup/customize-theme'
import { loadTheme } from '../../src/shared/utils/load'

/** Um navegador de mentira: quantos elementos a página tem, se pede menos movimento e quanto a captura demora. */
function fakeEnv(options: { nodes?: number, reducedMotion?: boolean, supported?: boolean, captureMs?: number, skipped?: boolean } = {}) {
  let clock = 0
  const calls: string[] = []
  const startViewTransition = vi.fn((update: () => void) => {
    // Como o navegador: captura, roda a troca e só então `ready`
    clock += options.captureMs ?? 10
    update()
    const ready = options.skipped ? Promise.reject(new Error('skipped')) : Promise.resolve()
    const finished = options.skipped ? Promise.reject(new Error('skipped')) : ready.then(() => calls.push('finished'))
    return { ready, finished }
  })
  const env: ThemeTransitionEnv = {
    document: {
      ...(options.supported !== false && { startViewTransition }),
      getElementsByTagName: () => ({ length: options.nodes ?? 100 }),
    },
    window: {
      matchMedia: (query: string) => ({ matches: query.includes('reduced-motion') && options.reducedMotion === true }),
    },
    now: () => clock,
  }
  return { env, startViewTransition, calls }
}

/** Uma troca, com os ganchos do cursor anotados em `log`. */
function switchTheme(mode: ThemeTransitionMode, env: ThemeTransitionEnv, maxNodes?: number) {
  const transition = createThemeTransition({ mode, maxNodes }, () => env)
  const log: string[] = []
  const animated = transition.run(() => log.push('apply'), {
    beforeAnimate: () => log.push('pin'),
    afterUpdate: () => log.push('pin-new'),
    done: () => log.push('restore'),
  })
  return { transition, log, animated }
}

const flush = () => new Promise(resolve => setTimeout(resolve, 0))

describe('color.transition', () => {
  it('false: troca sem View Transition e sem mexer no cursor', async () => {
    const { env, startViewTransition } = fakeEnv()
    const { log, animated } = switchTheme(false, env)
    await flush()
    expect(animated).toBe(false)
    expect(startViewTransition).not.toHaveBeenCalled()
    expect(log).toEqual(['apply'])
  })

  it('true: anima mesmo numa página grande, e solta o cursor no fim', async () => {
    const { env, startViewTransition } = fakeEnv({ nodes: 50_000, captureMs: 1000 })
    const { log, animated } = switchTheme(true, env)
    await flush()
    expect(animated).toBe(true)
    expect(startViewTransition).toHaveBeenCalledOnce()
    expect(log).toEqual(['pin', 'apply', 'pin-new', 'restore'])
  })

  it('\'auto\' abaixo do limite: anima', async () => {
    const { env, startViewTransition } = fakeEnv({ nodes: DEFAULT_TRANSITION_MAX_NODES })
    const { log, animated } = switchTheme('auto', env)
    await flush()
    expect(animated).toBe(true)
    expect(startViewTransition).toHaveBeenCalledOnce()
    expect(log).toEqual(['pin', 'apply', 'pin-new', 'restore'])
  })

  it('\'auto\' acima do limite: troca direto, sem prender o cursor', async () => {
    const { env, startViewTransition } = fakeEnv({ nodes: DEFAULT_TRANSITION_MAX_NODES + 1 })
    const { log, animated } = switchTheme('auto', env)
    await flush()
    expect(animated).toBe(false)
    expect(startViewTransition).not.toHaveBeenCalled()
    expect(log).toEqual(['apply'])
  })

  it('\'auto\' segue `transitionMaxNodes`', () => {
    expect(switchTheme('auto', fakeEnv({ nodes: 3000 }).env, 5000).animated).toBe(true)
    expect(switchTheme('auto', fakeEnv({ nodes: 3000 }).env, 2000).animated).toBe(false)
  })

  it('\'auto\': depois de uma captura lenta, as próximas trocas não animam', async () => {
    const { env, startViewTransition } = fakeEnv({ captureMs: SLOW_TRANSITION_MS + 50 })
    const transition = createThemeTransition({ mode: 'auto' }, () => env)
    expect(transition.run(() => {})).toBe(true)
    await flush()
    expect(transition.slow).toBe(true)
    expect(transition.run(() => {})).toBe(false)
    expect(startViewTransition).toHaveBeenCalledOnce()
  })

  it('\'auto\': capturas rápidas continuam animando', async () => {
    const { env, startViewTransition } = fakeEnv({ captureMs: SLOW_TRANSITION_MS - 50 })
    const transition = createThemeTransition({ mode: 'auto' }, () => env)
    transition.run(() => {})
    await flush()
    expect(transition.run(() => {})).toBe(true)
    expect(startViewTransition).toHaveBeenCalledTimes(2)
  })

  it('true não deixa de animar por uma captura lenta', async () => {
    const { env } = fakeEnv({ captureMs: 1000 })
    const transition = createThemeTransition({ mode: true }, () => env)
    transition.run(() => {})
    await flush()
    expect(transition.run(() => {})).toBe(true)
  })

  it('uma transição pulada pelo navegador também solta o cursor', async () => {
    const { env } = fakeEnv({ skipped: true })
    const { log, animated } = switchTheme(true, env)
    await flush()
    expect(animated).toBe(true)
    expect(log).toEqual(['pin', 'apply', 'pin-new', 'restore'])
  })

  it('sem a API no navegador, troca direto', () => {
    const { env } = fakeEnv({ supported: false })
    expect(switchTheme(true, env).log).toEqual(['apply'])
  })

  it('fora do navegador (SSR), só troca', () => {
    const transition = createThemeTransition({ mode: true }, () => undefined)
    const update = vi.fn()
    expect(transition.run(update)).toBe(false)
    expect(update).toHaveBeenCalledOnce()
  })
})

describe('prefers-reduced-motion', () => {
  for (const mode of [true, false, 'auto'] as const) {
    it(`desliga a transição com ${String(mode)}`, async () => {
      const { env, startViewTransition } = fakeEnv({ reducedMotion: true })
      const { log, animated } = switchTheme(mode, env)
      await flush()
      expect(animated).toBe(false)
      expect(startViewTransition).not.toHaveBeenCalled()
      expect(log).toEqual(['apply'])
    })
  }
})

describe('valores das opções', () => {
  it('um modo inválido vira \'auto\'', () => {
    expect(resolveTransitionMode(true)).toBe(true)
    expect(resolveTransitionMode(false)).toBe(false)
    expect(resolveTransitionMode('auto')).toBe('auto')
    expect(resolveTransitionMode('fast')).toBe('auto')
    expect(resolveTransitionMode(undefined)).toBe('auto')
  })

  it('um limite inválido vira o padrão', () => {
    expect(resolveTransitionMaxNodes(3000)).toBe(3000)
    expect(resolveTransitionMaxNodes(0)).toBe(DEFAULT_TRANSITION_MAX_NODES)
    expect(resolveTransitionMaxNodes(-5)).toBe(DEFAULT_TRANSITION_MAX_NODES)
    expect(resolveTransitionMaxNodes(Number.NaN)).toBe(DEFAULT_TRANSITION_MAX_NODES)
    expect(resolveTransitionMaxNodes(undefined)).toBe(DEFAULT_TRANSITION_MAX_NODES)
  })
})

describe('CSS da transição', () => {
  // Sem temas: só o que vem antes deles importa aqui, e gerar as escalas é lento
  const base = loadTheme()
  const withTransition = (transition?: boolean | 'auto') => ({ ...base, colors: { ...base.colors, themes: {}, transition } })

  it('vai no CSS por padrão, com true e com \'auto\'', () => {
    for (const mode of [undefined, true, 'auto'] as const) {
      expect(processTheme(withTransition(mode))).toContain('::view-transition-old(root)')
    }
  })

  it('não vai com false', () => {
    expect(processTheme(withTransition(false))).not.toContain('::view-transition')
  })

  it('`color.transition` chega ao tema montado', () => {
    expect(customizeTheme(loadTheme(), { color: { transition: false } }).colors.transition).toBe(false)
  })
})
