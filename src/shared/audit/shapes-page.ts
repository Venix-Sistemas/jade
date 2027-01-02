// src/shared/audit/shapes-page.ts
// One function, one shape: warns when the links of a navigation are drawn as
// the buttons beside them. Sent to the browser as it is: nothing from outside
// its own body.
/* eslint-disable @typescript-eslint/no-explicit-any */

export const SAME_SHAPE = 'same-shape'

/** A navigation link and the action beside it that has its shape. */
export interface SameShape {
  selector: string
  text: string
  /** The action. */
  otherSelector: string
  otherText: string
  /** Whether the two have different colors, and nothing else. */
  onlyColor: boolean
}

/**
 * The navigations with a link drawn as an action of the same bar: both filled,
 * or both only outlined, with about the same height and corners. One for each
 * navigation. A link that the navigation paints apart from the others is an
 * action too. The current page's link doesn't count, and neither does what has
 * only an icon. `ignored` has the positions in `ignore` of what was left out.
 */
export function findSameShapes(ignore: Array<{ rule: string, where: string }>): { issues: SameShape[], ignored: number[] } {
  const win = globalThis as any
  const doc = win.document

  const canvas = doc.createElement('canvas')
  canvas.width = canvas.height = 1
  const context = canvas.getContext('2d', { willReadFrequently: true })
  // Any CSS color syntax read back as numbers
  const rgba = (color: string): number[] => {
    context.clearRect(0, 0, 1, 1)
    context.fillStyle = '#000'
    context.fillStyle = color
    context.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data
    return [r, g, b, a / 255]
  }
  const over = (top: number[], alpha: number, bottom: number[]) => [0, 1, 2].map(i => top[i]! * alpha + bottom[i]! * (1 - alpha))
  const apart = (first: number[], second: number[]) => Math.max(...[0, 1, 2].map(i => Math.abs(first[i]! - second[i]!)))
  /** The least difference, out of 255, for a fill to be seen on what is behind it. */
  const SEEN = 6

  /** An element's own paint over `below`, or `null` for an image or a gradient. */
  const paintOn = (element: any, below: number[]): number[] | null => {
    const style = win.getComputedStyle(element)
    if (style.backgroundImage !== 'none') return null
    const color = rgba(style.backgroundColor)
    let result = over(color, color[3]!, below)
    // The tint of a tonal component is a child of it (Vuetify)
    for (const child of Array.from<any>(element.children)) {
      if (!Array.from<string>(child.classList).some(name => /^v-[\w-]+__(?:underlay|overlay)$/.test(name))) continue
      const tint = win.getComputedStyle(child)
      const paint = rgba(tint.backgroundColor)
      result = over(paint, paint[3]! * Number(tint.opacity), result)
    }
    return result
  }
  const behind = (element: any): number[] => {
    const layers: any[] = []
    for (let node = element.parentElement; node; node = node.parentElement) layers.unshift(node)
    const page = win.getComputedStyle(doc.documentElement).colorScheme.includes('dark') ? [18, 18, 18] : [255, 255, 255]
    return layers.reduce((below, node) => paintOn(node, below) ?? below, page)
  }

  const isShown = (element: any) => {
    const { width, height, right, bottom } = element.getBoundingClientRect()
    if (width < 2 || height < 2 || win.getComputedStyle(element).visibility === 'hidden') return false
    // A link to skip to the content waits outside the page
    if (right + win.scrollX <= 0 || bottom + win.scrollY <= 0) return false
    for (let node = element; node; node = node.parentElement) if (Number(win.getComputedStyle(node).opacity) < 0.1) return false
    return true
  }
  /** The text that is seen: a name only for screen readers is 1px wide. */
  const textOf = (element: any): string => [element, ...Array.from<any>(element.querySelectorAll('*'))]
    .filter(isShown)
    .flatMap(node => Array.from<any>(node.childNodes).filter(child => child.nodeType === 3).map(child => child.textContent))
    .join(' ').trim().replace(/\s+/g, ' ')

  /** The box an element is drawn as, or nothing when it is only text. */
  const shapeOf = (element: any) => {
    const style = win.getComputedStyle(element)
    const { height } = element.getBoundingClientRect()
    const back = behind(element)
    const fill = paintOn(element, back)
    const filled = !fill || apart(fill, back) >= SEEN
    const outlined = ['Top', 'Right', 'Bottom', 'Left'].every((side) => {
      const color = rgba(style[`border${side}Color`])
      return style[`border${side}Style`] !== 'none' && Number.parseFloat(style[`border${side}Width`]) > 0 && apart(over(color, color[3]!, back), back) >= SEEN
    })
    if (!filled && !outlined) return
    const radius = Number.parseFloat(style.borderTopLeftRadius) || 0
    return {
      filled,
      height,
      // Past half the height the corners are as round as they get
      radius: Math.min(style.borderTopLeftRadius.endsWith('%') ? height * radius / 100 : radius, height / 2),
      paint: [fill ?? style.backgroundImage, style.color, outlined && style.borderTopColor].join(' '),
    }
  }

  const SKIPPED = ':disabled, [aria-disabled="true"], [class*="v-"][class*="--disabled"], [aria-hidden="true"], #nuxt-devtools-container, nuxt-devtools-frame, #vue-inspector-container, [data-jade-audit-skip]'
  const NAV = 'nav, [role="navigation"]'
  // Only text has a shape to take for another: a round icon is known by its icon
  const counts = (element: any) => !element.closest(SKIPPED) && isShown(element) && /[\p{L}\p{N}]/u.test(textOf(element))
  const name = (node: any) => node ? [node.tagName.toLowerCase(), ...Array.from<string>(node.classList).slice(0, 2)].join('.') : ''
  const selectorOf = (element: any) => [name(element.parentElement), name(element)].filter(Boolean).join(' > ')

  const issues: SameShape[] = []
  const ignored = new Set<number>()
  for (const nav of Array.from<any>(doc.querySelectorAll(NAV))) {
    const around = nav.parentElement?.closest('header, footer, aside, [role="banner"], [role="contentinfo"], [role="complementary"], [role="toolbar"]')
    const bar = around ?? (nav.parentElement === doc.body ? nav : nav.parentElement)
    const all = Array.from<any>(nav.querySelectorAll('a[href]'))
      .filter(link => link.closest(NAV) === nav && !link.matches('[aria-current]:not([aria-current="false"])') && counts(link))
      .map(element => ({ element, shape: shapeOf(element) }))
    // How most of its links are painted: as plain text, on a tie
    const looks = new Map<string, typeof all>()
    for (const link of all) {
      const look = link.shape?.paint ?? ''
      looks.set(look, [...looks.get(look) ?? [], link])
    }
    const most = [...looks].sort(([a, first], [b, second]) => second.length - first.length || Number(a !== '') - Number(b !== ''))[0]
    if (!most) continue
    const uneven = most[0] === '' || most[1].length > 1
    const links = (uneven ? most[1] : all).filter(({ shape }) => shape)
    if (!links.length) continue
    const painted = all.filter(link => link.shape && !links.includes(link))

    // A button that opens more of the menu is part of the navigation, and so is a link of another one
    const beside = Array.from<any>(bar.querySelectorAll('button, [role="button"], input[type="submit"], a[href]'))
      .filter(action => !action.matches('[aria-expanded], [aria-haspopup], [role="tab"]')
        && !(action.matches('a:not([role="button"])') && action.closest(NAV)) && counts(action))
      .map(element => ({ element, shape: shapeOf(element) }))
      .filter(({ shape }) => shape)

    const actions = [...painted, ...beside]
    find: for (const { element: link, shape } of links) {
      for (const { element: action, shape: other } of actions) {
        if (shape!.filled !== other!.filled || Math.abs(shape!.radius - other!.radius) > 2) continue
        if (Math.abs(shape!.height - other!.height) > Math.max(shape!.height, other!.height) * 0.15) continue
        const kept = ignore.findIndex(entry => entry.rule === 'same-shape' && (link.closest(entry.where) || action.closest(entry.where)))
        if (kept >= 0) {
          ignored.add(kept)
          continue
        }
        issues.push({
          selector: selectorOf(link),
          text: textOf(link).slice(0, 40),
          otherSelector: selectorOf(action),
          otherText: textOf(action).slice(0, 40),
          onlyColor: shape!.paint !== other!.paint,
        })
        break find
      }
    }
  }
  return { issues, ignored: [...ignored] }
}
