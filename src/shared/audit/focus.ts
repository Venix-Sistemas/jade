// src/shared/audit/focus.ts
// What the keyboard check (`keyboard.ts`) does in the page. Each function is
// sent to the browser as it is, and they share `window.__jadeKeyboard`.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { PageIgnore } from './page'

export interface Clip { x: number, y: number, width: number, height: number }

export interface KeyboardIssue {
  selector: string
  text: string
  /** The positions in `ignore` whose selector takes the element in, whatever the rule. */
  within: number[]
}

/** Runs before the page's own code: remembers what gets a click listener, which nothing in the DOM tells. */
export function rememberClicks(): void {
  const win = globalThis as any
  const clicks = new WeakSet()
  const add = win.EventTarget.prototype.addEventListener
  win.EventTarget.prototype.addEventListener = function (type: string, ...rest: unknown[]) {
    if (type === 'click' && this instanceof win.Element) clicks.add(this)
    return add.call(this, type, ...rest)
  }
  win.__jadeKeyboard = { clicks, stops: [], candidates: [] }
}

/**
 * Before the first Tab: keeps what a mouse can click now, and with `fromStart`
 * puts the next Tab at the top of the page.
 */
export function startWalk(fromStart: boolean): void {
  const win = globalThis as any
  const doc = win.document
  const state = win.__jadeKeyboard
  const TOOLS = '#nuxt-devtools-container, nuxt-devtools-frame, #vue-inspector-container, vite-error-overlay'
  const ROLES = ['button', 'link', 'checkbox', 'radio', 'switch', 'tab', 'menuitem', 'menuitemradio', 'menuitemcheckbox', 'option', 'slider', 'spinbutton', 'combobox', 'textbox', 'searchbox', 'treeitem']
  const CONTROLS = `a[href], button, input:not([type="hidden"]), select, textarea, summary, [contenteditable="true"], ${ROLES.map(role => `[role="${role}"]`).join(', ')}`

  const shown = (element: any) => {
    const rect = element.getBoundingClientRect()
    if (rect.width < 2 || rect.height < 2) return false
    // Parked outside the page, as a closed drawer
    if (rect.right + win.scrollX <= 0 || rect.bottom + win.scrollY <= 0 || rect.left + win.scrollX >= doc.documentElement.scrollWidth) return false
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false
    // In sight, but under something else: a click wouldn't reach it either
    const [x, y] = [rect.left + rect.width / 2, rect.top + rect.height / 2]
    const top = x >= 0 && y >= 0 && x < win.innerWidth && y < win.innerHeight && doc.elementFromPoint(x, y)
    return !top || element.contains(top) || top.contains(element)
  }
  const clickable = (element: any) => element.matches(CONTROLS)
    // A listener alone may be there for what is inside: the pointer says it is a control
    || ((state.clicks.has(element) || element.onclick) && /pointer\s*$/.test(win.getComputedStyle(element).cursor))

  // A dialog that blocks the page leaves only itself to reach
  const modals = Array.from<any>(doc.querySelectorAll('[aria-modal="true"], dialog:modal, .v-overlay--active:has(> .v-overlay__scrim) > .v-overlay__content')).filter(shown)
  const scope = modals.at(-1) ?? doc.body
  state.stops = []
  state.candidates = Array.from<any>(scope.querySelectorAll('*')).filter(element =>
    clickable(element)
    && !element.closest(`${TOOLS}, [inert], [aria-hidden="true"], :disabled, [aria-disabled="true"], label`)
    && shown(element))

  if (!fromStart) return
  const start = doc.createElement('span')
  start.tabIndex = -1
  doc.body.prepend(start)
  start.focus({ preventScroll: true })
  // The next Tab goes on from where a removed element was
  start.remove()
}

/** Where the last Tab went: the position of the stop, whether it is a new one and whether it is a frame; -1 outside the page. */
export function readStop(): { index: number, isNew: boolean, frame: boolean } {
  const { document: doc, __jadeKeyboard: state } = globalThis as any
  const active = doc.activeElement
  if (!active || active === doc.body || active === doc.documentElement) return { index: -1, isNew: false, frame: false }
  const frame = active.matches('iframe, frame, object, embed')
  const known = state.stops.indexOf(active)
  if (known >= 0) return { index: known, isNew: false, frame }
  state.stops.push(active)
  return { index: state.stops.length - 1, isNew: true, frame }
}

/**
 * After the walk. `unreachable`: what a mouse clicks and Tab never got to.
 * `trap`: where Tab goes around with no way out, when `cycle` (the positions it
 * repeats) leaves something else out and isn't a dialog, which keeps the focus on purpose.
 */
export function endWalk({ cycle, ignore }: { cycle: number[], ignore: PageIgnore }): { unreachable: KeyboardIssue[], trap?: KeyboardIssue } {
  const { __jadeKeyboard: state } = globalThis as any
  const { stops, candidates } = state
  const name = (node: any) => node ? [node.tagName.toLowerCase(), ...Array.from<string>(node.classList).slice(0, 2)].join('.') : ''
  const issue = (element: any): KeyboardIssue => ({
    selector: [name(element.parentElement), name(element)].join(' > '),
    text: (element.getAttribute('aria-label') || element.textContent.trim().replace(/\s+/g, ' ') || element.outerHTML).slice(0, 60),
    within: ignore.flatMap(({ where }, i) => element.closest(where) ? [i] : []),
  })
  const COMPOSITE = '[role="menu"], [role="menubar"], [role="tablist"], [role="radiogroup"], [role="listbox"], [role="tree"], [role="grid"], [role="toolbar"], [role="combobox"]'

  const reached = (element: any) => stops.some((stop: any) => stop === element || stop.contains(element) || element.contains(stop))
    // One stop for the whole widget, and the arrow keys inside it
    || (element.closest(COMPOSITE) && stops.some((stop: any) => element.closest(COMPOSITE).contains(stop)))
    || (element.matches('input[type="radio"]') && stops.some((stop: any) => stop.type === 'radio' && stop.name === element.name && stop.form === element.form))
    // A shortcut to what the field next to it does with the keyboard (open the list, clear, add one)
    || (element.tabIndex === -1 && element.hasAttribute('tabindex') && [element.parentElement, element.parentElement?.parentElement, element.parentElement?.parentElement?.parentElement]
      .some(near => near && stops.some((stop: any) => near.contains(stop) && stop.matches('input, textarea, select, [role="combobox"], [role="spinbutton"]'))))

  const missed = candidates.filter((element: any) => !reached(element))
  // The outermost: what is inside is reached with it
  const unreachable = missed.filter((element: any) => !missed.some((other: any) => other !== element && other.contains(element)))
  const held = cycle.map(index => stops[index])
  const trapped = held.length > 0
    && !held[0].closest('dialog, [role="dialog"], [role="alertdialog"], [aria-modal="true"], .v-overlay__content')
    && missed.some((element: any) => element.isConnected && !held.includes(element))
  // What comes after the trap is out of reach because of it: one finding, the trap
  return trapped ? { unreachable: [], trap: issue(held[0]) } : { unreachable: unreachable.map(issue) }
}

/** One stop of each look, by tag, classes and colored area: what the focus is measured on. */
export function listLooks(): string[] {
  const { __jadeKeyboard: state } = globalThis as any
  const looks = new Map<string, any>()
  const own = (node: any) => node ? [node.tagName, ...Array.from<string>(node.classList).filter(name => !/^(?:v-theme--|jade-theme-(?!switcher|lab))/.test(name)).sort()].join('.') : ''
  state.lookOf = (element: any) => [own(element.parentElement), own(element), element.type ?? '', element.closest('[data-jade-surface]')?.getAttribute('data-jade-surface') ?? ''].join(' | ')
  for (const stop of state.stops) {
    if (!stop.isConnected || stop.closest('#nuxt-devtools-container, nuxt-devtools-frame, #vue-inspector-container, vite-error-overlay')) continue
    const look = state.lookOf(stop)
    if (!looks.has(look)) looks.set(look, stop)
  }
  return [...looks.keys()]
}

/**
 * Brings the element with a look into sight, with the focus somewhere else, and
 * returns the part of the page where its focus may show. `null` when it isn't there now.
 */
export async function beforeFocus(look: string): Promise<Clip | null> {
  const win = globalThis as any
  const { document: doc, __jadeKeyboard: state } = win
  const [, own] = look.split(' | ')
  const usable = (element: any) => element.isConnected && element.getClientRects().length > 0
  const target = state.stops.find((stop: any) => usable(stop) && state.lookOf(stop) === look)
    // Drawn again since the walk, as a menu opened once more
    ?? Array.from<any>(doc.querySelectorAll(own!.split('.')[0]!)).find((element: any) => usable(element) && state.lookOf(element) === look)
  if (!target) return null
  // Only when it has to: a new part of the page takes longer to draw. The edges are where a fixed header covers things
  const place = target.getBoundingClientRect()
  if (place.top < 140 || place.bottom > win.innerHeight - 80 || place.left < 8 || place.right > win.innerWidth - 8) {
    target.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' })
  }

  const at = target.getBoundingClientRect()
  // A hidden checkbox or radio shows its focus on what stands for it
  const hidden = at.width < 4 || at.height < 4 || Number(win.getComputedStyle(target).opacity) < 0.1
  let area = hidden ? (target.closest('label') ?? target.parentElement) : target
  // The border of a field is often drawn by the box around the input
  for (let node = area.parentElement, i = 0; node && i < 4; node = node.parentElement, i++) {
    const box = node.getBoundingClientRect()
    // Around it for real: a menu floats out of the box it belongs to
    const around = box.left <= at.left && box.top <= at.top && box.right >= at.right && box.bottom >= at.bottom
    if (around && box.width <= at.width + 120 && box.height <= at.height + 48) area = node
  }
  const rect = area.getBoundingClientRect()

  // Not `blur()`, which closes a menu: another stop, the farthest one
  const distance = (stop: any) => {
    const box = stop.getBoundingClientRect()
    return Math.abs(box.top - at.top) + Math.abs(box.left - at.left)
  }
  const menu = target.closest('[role="menu"], [role="dialog"], [role="listbox"]')
  const stops = menu ? Array.from<any>(menu.querySelectorAll('button, a[href], input, select, textarea, [tabindex]')) : state.stops
  const other = stops.filter((stop: any) => stop !== target && usable(stop) && !stop.contains(target) && !target.contains(stop)).sort((a: any, b: any) => distance(b) - distance(a))[0]
  if (other) other.focus({ preventScroll: true })
  else doc.activeElement?.blur()
  state.target = target
  // For what a framework draws after the event; the image itself waits for the next frame
  await new Promise(resolve => win.setTimeout(resolve, 0))
  // Given back to it, as a menu that closes does
  if (doc.activeElement === target) target.blur()

  const MARGIN = 8
  const [left, top] = [Math.max(0, rect.left - MARGIN), Math.max(0, rect.top - MARGIN)]
  const [right, bottom] = [Math.min(win.innerWidth, rect.right + MARGIN), Math.min(win.innerHeight, rect.bottom + MARGIN)]
  if (right - left < 1 || bottom - top < 1) return null
  return { x: left + win.scrollX, y: top + win.scrollY, width: right - left, height: bottom - top }
}

/** Focuses the element of `beforeFocus`. `null` when it doesn't take the focus. */
export async function takeFocus(ignore: PageIgnore): Promise<(KeyboardIssue & { size: number, field: boolean }) | null> {
  const win = globalThis as any
  const { document: doc, __jadeKeyboard: { target } } = win
  target.focus({ preventScroll: true })
  // For what a framework draws after the event; the image itself waits for the next frame
  await new Promise(resolve => win.setTimeout(resolve, 0))
  if (doc.activeElement !== target) return null
  const name = (node: any) => node ? [node.tagName.toLowerCase(), ...Array.from<string>(node.classList).slice(0, 2)].join('.') : ''
  const { width, height } = target.getBoundingClientRect()
  return {
    selector: [name(target.parentElement), name(target)].join(' > '),
    text: (target.getAttribute('aria-label') || target.textContent.trim().replace(/\s+/g, ' ') || target.placeholder || target.outerHTML).slice(0, 60),
    within: ignore.flatMap(({ where }, i) => target.closest(where) ? [i] : []),
    size: width + height,
    // The text cursor shows where the focus is
    field: target.matches('textarea, [contenteditable="true"], input:not([type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="file"], [type="button"], [type="submit"], [type="reset"], [type="image"])'),
  }
}

/**
 * How many pixels change between each pair of images (PNG in base64):
 * `seen`, enough to notice; `strong`, with a contrast of 3:1 between before and after.
 */
export async function comparePairs(pairs: Array<[string, string]>): Promise<Array<{ seen: number, strong: number }>> {
  const win = globalThis as any
  const pixels = async (png: string) => {
    const bytes = Uint8Array.from(win.atob(png), (char: any) => char.charCodeAt(0))
    const image = await win.createImageBitmap(new win.Blob([bytes], { type: 'image/png' }))
    const context = new win.OffscreenCanvas(image.width, image.height).getContext('2d')
    context.drawImage(image, 0, 0)
    return context.getImageData(0, 0, image.width, image.height).data
  }
  const light = Array.from({ length: 256 }, (_, i) => i / 255 <= 0.03928 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4)
  const luminance = (data: any, i: number) => 0.2126 * light[data[i]]! + 0.7152 * light[data[i + 1]]! + 0.0722 * light[data[i + 2]]!
  return Promise.all(pairs.map(async ([before, after]) => {
    const [a, b] = await Promise.all([pixels(before), pixels(after)])
    let seen = 0
    let strong = 0
    for (let i = 0; i < Math.min(a.length, b.length); i += 4) {
      if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) < 16) continue
      seen++
      const [x, y] = [luminance(a, i), luminance(b, i)]
      if ((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) >= 3) strong++
    }
    return { seen, strong }
  }))
}
