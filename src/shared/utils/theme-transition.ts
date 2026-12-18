// src/shared/utils/theme-transition.ts
//
// When a theme switch is animated with the View Transitions API. The browser
// renders and captures the whole page before and after the switch; on a big
// page (a table of hundreds of rows) that capture blocks for about a second,
// more than the switch itself, and the 0.3 s cross-fade drops frames. So
// `color.transition: 'auto'` (the default) animates only light pages.

/** `color.transition`: always animate the switch, never, or only on light pages. */
export type ThemeTransitionMode = boolean | 'auto'

/** `color.transitionMaxNodes` default: past this many elements, `'auto'` switches without animating. */
export const DEFAULT_TRANSITION_MAX_NODES = 1500

/**
 * With `'auto'`, a transition whose capture (from `startViewTransition` to
 * `ready`) took longer than this turns the later ones off for the rest of
 * the page's life: the page is too heavy to animate on this device.
 */
export const SLOW_TRANSITION_MS = 150

/** A valid `color.transition`, or `'auto'` for anything else. */
export function resolveTransitionMode(value: unknown): ThemeTransitionMode {
  return value === true || value === false || value === 'auto' ? value : 'auto'
}

/** A valid `color.transitionMaxNodes` (a positive integer), or the default. */
export function resolveTransitionMaxNodes(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : DEFAULT_TRANSITION_MAX_NODES
}

interface TransitionLike {
  ready: Promise<unknown>
  finished: Promise<unknown>
}

/** The parts of the browser this needs: given in the tests, the real ones otherwise. */
export interface ThemeTransitionEnv {
  document: {
    startViewTransition?: (update: () => void) => TransitionLike
    getElementsByTagName: (name: string) => { length: number }
  }
  window: {
    matchMedia: (query: string) => { matches: boolean }
  }
  now: () => number
}

export interface ThemeSwitchHooks {
  /** Before the animated switch starts (e.g. pin the custom cursor). Not called when the switch isn't animated. */
  beforeAnimate?: () => void
  /** Inside the transition, right after the switch. Not called when the switch isn't animated. */
  afterUpdate?: () => void
  /** Once the animation ends or is aborted. Not called when the switch isn't animated. */
  done?: () => void
}

function browserEnv(): ThemeTransitionEnv | undefined {
  if (typeof document === 'undefined' || typeof window === 'undefined') return undefined
  return {
    document: document as unknown as ThemeTransitionEnv['document'],
    window,
    now: () => performance.now(),
  }
}

/**
 * Runs theme switches, animated or not by `mode`. `prefers-reduced-motion:
 * reduce` and a browser without the API always switch without animating.
 * Keeps in memory whether an earlier transition was slow (`'auto'` only).
 */
export function createThemeTransition(options: { mode: ThemeTransitionMode, maxNodes?: number }, getEnv: () => ThemeTransitionEnv | undefined = browserEnv) {
  const mode = resolveTransitionMode(options.mode)
  const maxNodes = resolveTransitionMaxNodes(options.maxNodes)
  let slow = false

  const shouldAnimate = (env: ThemeTransitionEnv): boolean => {
    if (mode === false) return false
    if (typeof env.document.startViewTransition !== 'function') return false
    if (env.window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
    if (mode === true) return true
    return !slow && env.document.getElementsByTagName('*').length <= maxNodes
  }

  /** Switches with `update`, inside a View Transition when it should animate. Returns whether it did. */
  const run = (update: () => void, hooks: ThemeSwitchHooks = {}): boolean => {
    const env = getEnv()
    if (!env || !shouldAnimate(env)) {
      update()
      return false
    }

    hooks.beforeAnimate?.()
    const start = env.now()
    // `.ready`/`.finished` reject when the browser skips or aborts the
    // transition (e.g. a new switch arrives before the previous one
    // finishes, or the tab is hidden) — an expected outcome, not a real
    // error; without the `.catch()`s, this turns into "Uncaught (in
    // promise)" in the console.
    const transition = env.document.startViewTransition!(() => {
      update()
      hooks.afterUpdate?.()
    })
    transition.ready.then(() => {
      if (mode === 'auto' && env.now() - start > SLOW_TRANSITION_MS) slow = true
    }).catch(() => {})
    const done = () => hooks.done?.()
    transition.finished.then(done, done)
    return true
  }

  return {
    run,
    /** Whether an earlier transition was too slow, so `'auto'` stopped animating. */
    get slow() {
      return slow
    },
  }
}
