// src/shared/audit/keyboard.ts
// The keyboard part of the screen audit: walks the page with the Tab key, and
// looks at the focus of each kind of stop on every theme. Node only.
import type { CDPSession, Page } from 'playwright-core'
import { beforeFocus, comparePairs, endWalk, listLooks, readStop, rememberClicks, startWalk, takeFocus } from './focus'
import type { KeyboardIssue } from './focus'
import type { PageIgnore } from './page'

export type KeyboardRule = 'keyboard-unreachable' | 'keyboard-trap' | 'focus-visible' | 'focus-contrast'

export interface KeyboardFinding extends KeyboardIssue {
  rule: KeyboardRule
}

/** Past this many stops the rest of the page isn't walked. */
const MAX_STOPS = 1500
/** Presses with no new stop: a date field or a frame takes several, all on the same element. */
const MAX_REPEATS = 40

export const KEYBOARD_TEXTS: Record<KeyboardRule, { message: string, fix: string }> = {
  'keyboard-unreachable': {
    message: 'It can be clicked, but the Tab key never gets to it.',
    fix: 'Use a `<button>`, or an `<a href>` for what opens a page, instead of a click on another element. If it has to stay as it is, add `role="button"`, `tabindex="0"` and the Enter and Space keys. For one that only repeats something the keyboard already does, use `aria-hidden="true"`.',
  },
  'keyboard-trap': {
    message: 'The focus gets here and the Tab key doesn\'t leave it, so the rest of the page is out of reach.',
    fix: 'Don\'t hold the Tab key (`event.preventDefault()` in a `keydown`) outside a dialog. In a dialog, use `role="dialog"` with `aria-modal="true"` and close it with Escape.',
  },
  'focus-visible': {
    message: 'Nothing on screen shows that it has the focus.',
    fix: 'Look for what takes the browser\'s ring away: an `outline: none` with nothing in its place, an `overflow: hidden` that cuts it, or a color equal to the background. Your own is `outline: 2px solid var(--jade-border-focus)` in `:focus-visible`. When the element is itself a `data-jade-surface`, draw it inside (`outline-offset: -4px`): its tokens are for its own background.',
  },
  'focus-contrast': {
    message: 'Its look barely changes with the focus: less than 3:1 between before and after.',
    fix: 'Give it a ring: `outline: 2px solid var(--jade-border-focus)` in `:focus-visible`, instead of `outline: none`.',
  },
}

export interface Keyboard {
  /** Walks what is on screen now, and keeps under `name` what it finds. The page itself (`''`) from the top, what a click opened from there. */
  walk: (name: string) => Promise<KeyboardFinding[]>
  /** Looks at the focus of what the walk with this `name` found, on the current theme. */
  focus: (name: string) => Promise<KeyboardFinding[]>
}

/** Prepares a page for the check. Has to be called before the page is opened. */
export async function openKeyboard(page: Page, ignore: PageIgnore = []): Promise<Keyboard> {
  await page.addInitScript(rememberClicks)
  const session: CDPSession = await page.context().newCDPSession(page)
  const looks = new Map<string, string[]>()
  const shoot = async (clip: { x: number, y: number, width: number, height: number }) =>
    (await session.send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: 1 }, optimizeForSpeed: true })).data

  /** The looks whose focus doesn't show, or barely does. */
  const measure = async (some: string[]): Promise<Array<{ look: string, finding: KeyboardFinding }>> => {
    const shots: Array<{ look: string, stop: NonNullable<Awaited<ReturnType<typeof takeFocus>>>, pair: [string, string] }> = []
    for (const look of some) {
      const clip = await page.evaluate(beforeFocus, look)
      if (!clip) continue
      const before = await shoot(clip)
      const stop = await page.evaluate(takeFocus, ignore)
      if (stop) shots.push({ look, stop, pair: [before, await shoot(clip)] })
    }
    // Here and not in a page of its own: a second page in the context slows the frames of this one to 1 a second
    const changes = await page.evaluate(comparePairs, shots.map(({ pair }) => pair))
    return shots.flatMap(({ look, stop: { selector, text, within, size, field } }, i) => {
      const { seen, strong } = changes[i]!
      // About a line along one side of the element
      const enough = Math.max(8, size / 4)
      if (strong >= enough) return []
      return [{ look, finding: { rule: seen >= enough || field ? 'focus-contrast' : 'focus-visible', selector, text, within } }]
    })
  }

  return {
    async walk(name) {
      const fromStart = name === ''
      await page.evaluate(startWalk, fromStart)
      const path: number[] = []
      let repeats = 0
      let left = false
      let around = false
      for (let i = 0; i < MAX_STOPS && repeats < MAX_REPEATS && !around; i++) {
        await page.keyboard.press('Tab')
        const { index, isNew, frame } = await page.evaluate(readStop)
        if (index < 0) {
          // Out of the page: from the top that was all of it, else the walk goes on around
          if (fromStart || left) break
          left = true
          continue
        }
        around = index === path[0] && index !== path.at(-1)
        // Inside a frame every stop is the frame itself
        repeats = isNew || frame ? 0 : repeats + 1
        path.push(index)
      }
      // Going around and never out of the page
      const cycle = left || (!around && repeats < MAX_REPEATS) ? [] : around ? path : path.slice(-MAX_REPEATS)
      const { unreachable, trap } = await page.evaluate(endWalk, { cycle: [...new Set(cycle)], ignore })
      const known = fromStart ? [] : looks.get('') ?? []
      looks.set(name, (await page.evaluate(listLooks)).filter(look => !known.includes(look)))
      return [
        ...unreachable.map(issue => ({ ...issue, rule: 'keyboard-unreachable' as const })),
        ...trap ? [{ ...trap, rule: 'keyboard-trap' as const }] : [],
      ]
    },

    async focus(name) {
      // The browser only shows some focus styles to who is using the keyboard
      await page.keyboard.press('Shift')
      const first = await measure(looks.get(name) ?? [])
      // Something else on the page may have moved the focus meanwhile: only what fails twice counts
      const again = new Set((await measure(first.map(({ look }) => look))).map(({ look }) => look))
      return first.filter(({ look }) => again.has(look)).map(({ finding }) => finding)
    },
  }
}
