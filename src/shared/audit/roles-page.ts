// src/shared/audit/roles-page.ts
// What the repeated color check (`roles.ts`) does in the page. Sent to the
// browser as it is by the command, and called by `nuxt dev`'s plugin: nothing
// from outside its own body.
/* eslint-disable @typescript-eslint/no-explicit-any */

/** A function the project gives a color (`colorRoles` in `jade.audit.json`). */
export interface ColorRole {
  name: string
  /** The color it is meant to have: a role of the theme, or `fixed-<name>`. */
  color?: string
  /** CSS selectors. `data-jade-role="<name>"` in the HTML does the same. */
  where: string[]
}

/** Something on screen with a function, and the color that stands out in it. */
export interface RolePiece {
  role: string
  selector: string
  text: string
  /** As seen, over what is behind it. */
  color: string
  /** The Jade variable with that color, when there is one. */
  token?: string
  /** Whether it is the color the function is meant to have, when it says one. */
  asDeclared?: boolean
  /** The entries of `ignore` whose selector takes it in. */
  within: number[]
}

/**
 * The pieces on screen that have a function, one for each function and color.
 * The color of a piece is its background when it stands out from what is
 * behind; else the one that covers most of it, among backgrounds, borders,
 * icons and text. Grays don't count, and neither does what has a function of
 * its own, or is a button or link, inside a piece.
 */
export function measureRoles({ roles, ignore }: { roles: ColorRole[], ignore: Array<{ where: string }> }): RolePiece[] {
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
  const hex = (color: number[]) => `#${color.slice(0, 3).map(c => Math.round(c).toString(16).padStart(2, '0')).join('').toUpperCase()}`
  const linear = (color: number[]) => color.slice(0, 3).map((c) => {
    const v = c / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  const luminance = (color: number[]) => {
    const [r, g, b] = linear(color)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const contrast = (first: number[], second: number[]) => {
    const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a)
    return (light! + 0.05) / (dark! + 0.05)
  }
  /** Too little tint to be told from a gray: CIELAB chroma under 10. */
  const isGray = (color: number[]) => {
    const [r, g, b] = linear(color)
    const [x, y, z] = [(0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505, 0.2126 * r + 0.7152 * g + 0.0722 * b, (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089]
      .map(t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116) as [number, number, number]
    return Math.hypot(500 * (x - y), 200 * (y - z)) < 10
  }

  const opacityOf = (element: any) => {
    let opacity = 1
    for (let node = element; node; node = node.parentElement) opacity *= Number(win.getComputedStyle(node).opacity)
    return opacity
  }
  /** The color behind an element, or `null` over an image or a gradient. */
  const behind = (element: any): number[] | null => {
    const layers: number[][] = []
    for (let node = element?.parentElement; node; node = node.parentElement) {
      const style = win.getComputedStyle(node)
      if (style.backgroundImage !== 'none') return null
      const color = rgba(style.backgroundColor)
      if (color[3]! > 0) layers.push(color)
      if (color[3] === 1) break
    }
    const page = win.getComputedStyle(doc.documentElement).colorScheme.includes('dark') ? [18, 18, 18] : [255, 255, 255]
    return layers.reverse().reduce((below, layer) => over(layer, layer[3]!, below), page)
  }

  const DISABLED = ':disabled, [aria-disabled="true"], [class*="v-"][class*="--disabled"]'
  const TOOLS = '#nuxt-devtools-container, nuxt-devtools-frame, #vue-inspector-container, [data-jade-audit-skip]'
  const isShown = (element: any) => {
    const { width, height } = element.getBoundingClientRect()
    return element.getClientRects().length > 0 && width > 1 && height > 1 && win.getComputedStyle(element).visibility !== 'hidden' && opacityOf(element) > 0.1
  }

  const owner = new Map<any, string>()
  for (const element of Array.from<any>(doc.querySelectorAll('[data-jade-role]'))) {
    const role = element.getAttribute('data-jade-role').trim()
    if (role) owner.set(element, role)
  }
  // The attribute says it for that very element, and the first function that names one keeps it
  for (const { name, where } of roles) {
    for (const selector of where) {
      for (const element of Array.from<any>(doc.querySelectorAll(selector))) if (!owner.has(element)) owner.set(element, name)
    }
  }

  /** The color that stands out in a piece, if any. */
  const colorOf = (piece: any): number[] | undefined => {
    // `rank` 0 is plain to see; 1 is faded or a soft tint, which only counts when there is nothing else
    const seen = new Map<string, { color: number[], area: number, rank: number }>()
    const add = (paint: string, area: number, opacity: number, back: number[] | null) => {
      const color = rgba(paint)
      const alpha = color[3]! * opacity
      if (!back || alpha < 0.1 || area <= 0) return
      const result = over(color, alpha, back)
      if (isGray(result)) return
      const rank = alpha < 0.9 || contrast(result, back) < 1.5 ? 1 : 0
      const key = `${rank}${hex(result)}`
      const known = seen.get(key)
      if (known) known.area += area
      else seen.set(key, { color: result, area, rank })
    }

    const parts = [piece, ...Array.from<any>(piece.querySelectorAll('*'))]
    for (const element of parts) {
      if (element !== piece) {
        const other = element.closest('button, a[href], [role="button"]')
        if (other !== piece && other && piece.contains(other)) continue
        let node = element
        while (node !== piece && !owner.has(node)) node = node.parentElement
        if (node !== piece) continue
      }
      if (!isShown(element)) continue
      const style = win.getComputedStyle(element)
      const { width, height } = element.getBoundingClientRect()
      const opacity = opacityOf(element)
      const back = behind(element)

      // An image or a gradient isn't one color: nothing to say about what is painted with it
      if (style.backgroundImage !== 'none') {
        if (element === piece) return undefined
        continue
      }
      const background = rgba(style.backgroundColor)
      if (element === piece && back && background[3]! * opacity >= 0.9) {
        const own = over(background, background[3]! * opacity, back)
        if (!isGray(own) && contrast(own, back) >= 1.5) return own
      }
      add(style.backgroundColor, width * height, opacity, back)
      for (const pseudo of ['::before', '::after']) {
        const drawn = win.getComputedStyle(element, pseudo)
        if (drawn.content === 'none' || drawn.backgroundImage !== 'none') continue
        add(drawn.backgroundColor, (Number.parseFloat(drawn.width) || 0) * (Number.parseFloat(drawn.height) || 0), opacity * Number(drawn.opacity), back)
      }

      const inside = back && background[3]! > 0 ? over(background, background[3]!, back) : back
      for (const [side, length] of [['Top', width], ['Bottom', width], ['Left', height], ['Right', height]] as const) {
        if (style[`border${side}Style`] !== 'none') add(style[`border${side}Color`], Number.parseFloat(style[`border${side}Width`]) * length, opacity, back)
      }
      if (element.matches('svg *')) {
        if (style.fill !== 'none' && !style.fill.startsWith('url')) add(style.fill, width * height / 2, opacity, inside)
        if (style.stroke !== 'none' && !style.stroke.startsWith('url')) add(style.stroke, width + height, opacity, inside)
        continue
      }
      if (element.matches('input[type="range"], input[type="checkbox"], input[type="radio"], progress')) {
        if (style.accentColor !== 'auto') add(style.accentColor, width * height / 2, opacity, inside)
        continue
      }
      const text = Array.from<any>(element.childNodes).filter(node => node.nodeType === 3).map(node => node.textContent).join('').trim()
      if (text) add(style.color, text.length * Number.parseFloat(style.fontSize) ** 2 / 10, opacity, inside)
      // Icons drawn with a mask or a font have no text of their own
      else if (element.matches('.v-icon, .iconify')) add(style.color, width * height / 3, opacity, inside)
    }
    return [...seen.values()].sort((a, b) => a.rank - b.rank || b.area - a.area)[0]?.color
  }

  const THEME = ['primary', 'secondary', 'accent', 'error', 'info', 'success', 'warning']
  const names = (color: string) => color.startsWith('fixed-')
    ? [color, `text-${color}`, `border-${color}`, `bg-${color}`]
    : [`fill-${color}`, `fill-${color}-hover`, `text-${color}`, `text-${color}-strong`, `border-${color}`, `bg-${color}`, `bg-${color}-hover`, `bg-${color}-active`]
  const tokenOf = (element: any, color: string, candidates: string[]) => {
    const style = win.getComputedStyle(element)
    const token = candidates.find((name) => {
      const value = style.getPropertyValue(`--jade-${name}`).trim()
      return value && hex(rgba(value)) === color
    })
    return token && `--jade-${token}`
  }
  const label = (node: any) => node ? [node.tagName.toLowerCase(), ...Array.from<string>(node.classList).slice(0, 2)].join('.') : ''

  const pieces = new Map<string, RolePiece>()
  for (const [element, role] of owner) {
    if (element.closest(TOOLS) || element.closest(DISABLED) || !isShown(element)) continue
    const paint = colorOf(element)
    if (!paint) continue
    const color = hex(paint)
    const within = ignore.flatMap(({ where }, index) => element.closest(where) ? [index] : [])
    const key = [role, color, within].join(' ')
    if (pieces.has(key)) continue
    const declared = roles.find(({ name }) => name === role)?.color
    const meant = declared ? tokenOf(element, color, names(declared)) : undefined
    pieces.set(key, {
      role,
      selector: [label(element.parentElement), label(element)].filter(Boolean).join(' > '),
      text: (element.textContent.trim() || element.getAttribute('aria-label') || '').replace(/\s+/g, ' ').slice(0, 40),
      color,
      token: meant ?? tokenOf(element, color, THEME.flatMap(names)),
      ...(declared ? { asDeclared: !!meant } : {}),
      within,
    })
  }
  return [...pieces.values()]
}
