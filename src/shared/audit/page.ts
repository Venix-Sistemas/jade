// src/shared/audit/page.ts
// The audit of a page on screen (`venix-jade audit --url`). The functions are
// sent to the browser as they are: nothing from outside their own body.
/* eslint-disable @typescript-eslint/no-explicit-any */

export interface PageIssue {
  /** What falls short. Icons and field outlines need 3:1. */
  rule: 'text-contrast' | 'icon-contrast' | 'placeholder-contrast' | 'outline-contrast'
  /** Where: the element and its parent, by tag and classes. */
  selector: string
  text: string
  color: string
  background: string
  ratio: number
  min: number
  /** The Jade variables with those colors, when there are. */
  colorToken?: string
  backgroundToken?: string
  fix: string
}

/** What axe-core found on an element. */
export interface AxeIssue {
  rule: string
  selector: string
  /** The start of its HTML. */
  text: string
  /** Whether WCAG A or AA asks for it, or it is a good practice. */
  wcag: boolean
  /** The rule in a sentence, and what this element misses. */
  help: string
  details: string[]
  /** The address of the rule's explanation. */
  guide: string
}

/** What the project keeps on purpose, by rule and selector (`ignore` in `jade.audit.json`). */
export type PageIgnore = Array<{ rule: string, where: string }>

/** The theme variants the page's stylesheets have rules for. */
export function listThemes(): string[] {
  const doc = (globalThis as any).document
  const ids = new Set<string>()
  const walk = (rules: any) => {
    for (const rule of Array.from<any>(rules ?? [])) {
      for (const match of String(rule.selectorText ?? '').matchAll(/\[data-jade-theme=["']?([\w-]+)["']?\]/g)) ids.add(match[1]!)
      if (rule.cssRules) walk(rule.cssRules)
    }
  }
  for (const sheet of Array.from<any>(doc.styleSheets)) {
    try {
      walk(sheet.cssRules)
    }
    catch { /* a stylesheet of another origin */ }
  }
  return [...ids].sort()
}

/** The first of `selectors` that isn't CSS, if any. */
export function findBadSelector(selectors: string[]): string | undefined {
  return selectors.find((selector) => {
    try {
      (globalThis as any).document.querySelector(selector)
      return false
    }
    catch {
      return true
    }
  })
}

/** Waits for what a key or a click opened or closed. */
export async function settle(): Promise<void> {
  const win = globalThis as any
  await new Promise(resolve => win.setTimeout(resolve, 300))
  await new Promise((resolve) => {
    win.requestAnimationFrame(() => win.requestAnimationFrame(resolve))
    win.setTimeout(resolve, 5000)
  })
}

/** Puts the page as it was before the keyboard check, so a focus style isn't measured as the usual one. */
export function leaveFocus(): void {
  const win = globalThis as any
  win.document.activeElement?.blur()
  win.scrollTo({ top: 0, left: 0, behavior: 'instant' })
}

/** Whether the page asks for a password. */
export function asksPassword(): boolean {
  return Array.from<any>((globalThis as any).document.querySelectorAll('input[type="password"]')).some(field => field.getClientRects().length > 0)
}

/**
 * Puts the page on a theme variant and returns what falls short of WCAG AA on it:
 * text and placeholders (4.5:1, 3:1 when large), icons and field outlines (3:1).
 * `ignored` has the positions in `ignore` of what was left out.
 */
export async function auditTheme({ theme, ignore }: { theme: string, ignore: PageIgnore }): Promise<{ issues: PageIssue[], ignored: number[] }> {
  const win = globalThis as any
  const doc = win.document

  if (!doc.getElementById('jade-audit-style')) {
    const style = doc.createElement('style')
    style.id = 'jade-audit-style'
    style.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; }'
    doc.head.append(style)
  }
  const root = doc.documentElement
  // Time, and then two frames: with other tabs at work a frame may take longer
  // than that, and what opens would still be at the start of its transition
  const pause = async () => {
    await new Promise(resolve => win.setTimeout(resolve, 300))
    await new Promise((resolve) => {
      win.requestAnimationFrame(() => win.requestAnimationFrame(resolve))
      win.setTimeout(resolve, 5000)
    })
  }
  // The app switches itself when it can (a development server), so what follows
  // the theme in JavaScript follows it too; otherwise only the CSS is switched
  doc.startViewTransition = undefined
  win.dispatchEvent(new win.CustomEvent('jade:audit-select', { detail: theme }))
  await pause()
  if (root.getAttribute('data-jade-theme') !== theme) {
    root.setAttribute('data-jade-theme', theme)
    if (root.hasAttribute('data-theme')) root.setAttribute('data-theme', theme)
    await pause()
  }

  // Any CSS color syntax (`oklab()`, `color()`…) read back as numbers
  const canvas = doc.createElement('canvas')
  canvas.width = canvas.height = 1
  const context = canvas.getContext('2d', { willReadFrequently: true })
  const rgba = (color: string): number[] => {
    context.clearRect(0, 0, 1, 1)
    context.fillStyle = '#000'
    context.fillStyle = color
    context.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data
    return [r, g, b, a / 255]
  }
  const over = (top: number[], bottom: number[]) => [0, 1, 2].map(i => top[i]! * top[3]! + bottom[i]! * (1 - top[3]!)).concat(1)
  const hex = (color: number[]) => `#${color.slice(0, 3).map(c => Math.round(c).toString(16).padStart(2, '0')).join('').toUpperCase()}`
  const luminance = (color: number[]) => {
    const [r, g, b] = color.slice(0, 3).map((c) => {
      const v = c / 255
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
  }

  /** The color behind an element, or `null` over an image or a gradient. */
  const backgroundOf = (element: any): { color: number[], from: any } | null => {
    const layers: number[][] = []
    let from = element
    for (let node = element; node; node = node.parentElement) {
      const style = win.getComputedStyle(node)
      if (style.backgroundImage !== 'none') return null
      // The tint of a tonal or filled component is a child of it (Vuetify)
      for (const child of Array.from<any>(node.children)) {
        if (!Array.from<string>(child.classList).some(c => /^v-[\w-]+__(?:underlay|overlay)$/.test(c))) continue
        const tint = win.getComputedStyle(child)
        const paint = rgba(tint.backgroundColor)
        const alpha = paint[3]! * Number(tint.opacity)
        if (alpha > 0) layers.push([paint[0]!, paint[1]!, paint[2]!, alpha])
      }
      const color = rgba(style.backgroundColor)
      if (color[3]! > 0) {
        if (from === element) from = node
        layers.push(color)
        if (color[3] === 1) break
      }
    }
    // The browser's own canvas, under a page that paints none
    const canvasColor = win.getComputedStyle(root).colorScheme.includes('dark') ? [18, 18, 18, 1] : [255, 255, 255, 1]
    return { color: layers.reverse().reduce((below, layer) => over(layer, below), canvasColor), from }
  }

  const ROLES = ['primary', 'secondary', 'accent', 'error', 'info', 'success', 'warning']
  const TEXTS = ['text', 'text-muted', ...ROLES.flatMap(role => [`text-${role}`, `on-${role}`])]
  const BACKGROUNDS = ['bg', 'bg-subtle', 'bg-muted', 'bg-hover', 'bg-active', ...ROLES.flatMap(role => [`fill-${role}`, `bg-${role}`])]
  const tokenOf = (element: any, color: number[], names: string[]) => {
    const style = win.getComputedStyle(element)
    const wanted = hex(color)
    return names.find((name) => {
      const value = style.getPropertyValue(`--jade-${name}`).trim()
      return value && hex(rgba(value)) === wanted
    })
  }

  // Inactive controls are exempt from the contrast minimums
  const DISABLED = ':disabled, [aria-disabled="true"], ' + ['btn', 'card', 'chip', 'field', 'input', 'list-item', 'selection-control'].map(name => `.v-${name}--disabled`).join(', ')
  const IGNORED = `script, style, noscript, template, option, #nuxt-devtools-container, nuxt-devtools-frame, #vue-inspector-container, [data-jade-audit-skip], ${DISABLED}`
  const ICONS = '.v-icon, .iconify'
  const issues: PageIssue[] = []
  const ignored = new Set<number>()
  const name = (node: any) => node ? [node.tagName.toLowerCase(), ...Array.from<string>(node.classList).slice(0, 2)].join('.') : ''

  /** The opacity an element ends up with, or 0 when it isn't on screen. */
  const shownOpacity = (element: any): number => {
    if (!element.getClientRects().length || element.getBoundingClientRect().width < 2) return 0
    if (win.getComputedStyle(element).visibility === 'hidden') return 0
    let opacity = 1
    for (let node = element; node; node = node.parentElement) opacity *= Number(win.getComputedStyle(node).opacity)
    return opacity
  }

  /** Measures `paint` at `opacity` against what is behind `behind`, and keeps it when short of `min`. */
  const measure = (rule: PageIssue['rule'], element: any, behind: any, paint: string, opacity: number, min: number, text: string) => {
    const background = opacity > 0 && behind && backgroundOf(behind)
    if (!background) return
    const ink = rgba(paint)
    // Nothing painted: not a color to judge
    if (ink[3] === 0) return
    const seen = over([ink[0]!, ink[1]!, ink[2]!, ink[3]! * opacity], background.color)
    const [light, dark] = [luminance(seen), luminance(background.color)].sort((a, b) => b - a)
    const ratio = (light! + 0.05) / (dark! + 0.05)
    if (ratio >= min) return
    const kept = ignore.findIndex(entry => entry.rule === rule && element.closest(entry.where))
    if (kept >= 0) {
      ignored.add(kept)
      return
    }

    const backgroundToken = tokenOf(background.from, background.color, BACKGROUNDS)
    const fill = backgroundToken?.startsWith('fill-') ? backgroundToken.slice(5) : undefined
    const colorToken = tokenOf(element, ink, [...TEXTS, 'border-strong', 'border', ...ROLES.flatMap(role => [`fill-${role}`, role])])
    const faded = opacity < 1 || ink[3]! < 1
    issues.push({
      rule,
      selector: [name(element.parentElement), name(element)].join(' > '),
      text: text.slice(0, 40),
      color: hex(seen),
      background: hex(background.color),
      ratio: Math.floor(ratio * 100) / 100,
      min,
      colorToken: colorToken && `--jade-${colorToken}`,
      backgroundToken: backgroundToken && `--jade-${backgroundToken}`,
      fix: rule === 'outline-contrast'
        ? 'Outline the field with var(--jade-border-strong), with no opacity.'
        : faded
          ? 'Take the opacity off and use var(--jade-text-muted).'
          : fill
            ? `Over a ${fill} fill the ${rule === 'icon-contrast' ? 'icon' : 'text'} is var(--jade-on-${fill}).`
            : rule === 'icon-contrast'
              ? 'Use var(--jade-text-muted) or var(--jade-text-<role>); mark a decorative icon with data-jade-audit-skip.'
              : 'Use var(--jade-text), var(--jade-text-muted) or var(--jade-text-<role>); on a colored area, mark it with data-jade-surface so the tokens follow.',
    })
  }

  const textMin = (style: any) => {
    const size = Number.parseFloat(style.fontSize)
    return size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700) ? 3 : 4.5
  }

  for (const element of Array.from<any>(doc.body.querySelectorAll('*'))) {
    if (element.closest(IGNORED)) continue
    const style = win.getComputedStyle(element)

    // Icons are usually `aria-hidden`, with a label elsewhere, and still have to be seen
    if (element.matches(ICONS)) {
      measure('icon-contrast', element, element.parentElement, style.color, shownOpacity(element), 3, Array.from<string>(element.classList).find(c => /^(?:mdi|i)[-:]/.test(c)) ?? 'icon')
      continue
    }
    if (element.closest('[aria-hidden="true"]') || element.closest(ICONS)) continue

    if (element.matches('input[placeholder], textarea[placeholder]') && !element.value) {
      const placeholder = win.getComputedStyle(element, '::placeholder')
      measure('placeholder-contrast', element, element, placeholder.color, shownOpacity(element) * Number(placeholder.opacity), textMin(style), element.placeholder)
    }

    const text = Array.from<any>(element.childNodes).filter(node => node.nodeType === 3).map(node => node.textContent).join('').trim()
    // Only what can be read: letters or numbers, not an emoji or a symbol alone
    if (/[\p{L}\p{N}]/u.test(text)) measure('text-contrast', element, element, style.color, shownOpacity(element), textMin(style), text)
  }

  // Field outlines: Vuetify's, which are drawn apart from the input, and native borders
  const outline = (element: any, field: any, pseudo: string | null, side: 'Top' | 'Bottom') => {
    if (!element || field.closest(IGNORED)) return
    const style = win.getComputedStyle(element, pseudo)
    if (style.borderTopStyle === 'none' && style.borderBottomStyle === 'none') return
    if (!Number.parseFloat(style[`border${side}Width`])) return
    const opacity = shownOpacity(field) && shownOpacity(element.parentElement) * Number(style.opacity)
    measure('outline-contrast', element, field.parentElement, style[`border${side}Color`], opacity, 3, field.textContent.trim() || 'field')
  }
  for (const field of Array.from<any>(doc.body.querySelectorAll('.v-field'))) {
    if (field.classList.contains('v-field--variant-outlined')) outline(field.querySelector('.v-field__outline__start'), field, null, 'Top')
    else if (field.matches('.v-field--variant-filled, .v-field--variant-underlined')) outline(field.querySelector('.v-field__outline'), field, '::before', 'Bottom')
  }
  for (const field of Array.from<any>(doc.body.querySelectorAll('input, select, textarea'))) {
    if (field.closest('.v-field, .v-selection-control, [aria-hidden="true"]') || ['button', 'submit', 'reset', 'hidden', 'range', 'color', 'checkbox', 'radio', 'file', 'image'].includes(field.type)) continue
    // A field with its own background is identified by it, border or not
    const around = field.parentElement && backgroundOf(field.parentElement)
    if (around && hex(over(rgba(win.getComputedStyle(field).backgroundColor), around.color)) !== hex(around.color)) continue
    outline(field, field, null, 'Bottom')
  }

  return { issues, ignored: [...ignored] }
}

/**
 * Runs axe-core, already in the page: every rule of WCAG A and AA and the good
 * practices but `skip`, or only the rules in `only`. `review` has the rules it
 * couldn't decide by itself.
 */
export async function auditWithAxe({ ignore, skip, only }: { ignore: PageIgnore, skip: string[], only?: string[] }): Promise<{ issues: AxeIssue[], ignored: number[], review: Array<{ rule: string, selector: string }> }> {
  const { axe, document: doc } = globalThis as any
  const tools = ['#nuxt-devtools-container', 'nuxt-devtools-frame', '#vue-inspector-container']
  const result = await axe.run({ include: [['html']], exclude: tools.map(tool => [tool]) }, {
    elementRef: true,
    iframes: false,
    resultTypes: ['violations', 'incomplete'],
    runOnly: only
      ? { type: 'rule', values: only }
      : { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] },
    // Off by default in axe-core
    ...(only ? {} : { rules: { 'target-size': { enabled: true }, ...Object.fromEntries(skip.map(rule => [rule, { enabled: false }])) } }),
  })

  const name = (node: any) => node ? [node.tagName.toLowerCase(), ...Array.from<string>(node.classList).slice(0, 2)].join('.') : ''
  const selectorOf = (element: any) => [name(element.parentElement), name(element)].filter(Boolean).join(' > ')
  const issues: AxeIssue[] = []
  const ignored = new Set<number>()
  for (const violation of result.violations) {
    for (const node of violation.nodes) {
      const element = node.element ?? doc.documentElement
      const kept = ignore.findIndex(entry => entry.rule === violation.id && element.closest(entry.where))
      if (kept >= 0) {
        ignored.add(kept)
        continue
      }
      issues.push({
        rule: violation.id,
        selector: selectorOf(element),
        text: node.html.replace(/\s+/g, ' ').slice(0, 100),
        wcag: violation.tags.some((tag: string) => /^wcag2\d?aa?$/.test(tag)),
        help: violation.help,
        details: [...node.all, ...node.none, ...node.any].map((check: any) => check.message),
        guide: violation.helpUrl.split('?')[0],
      })
    }
  }
  const review = result.incomplete.flatMap(({ id, nodes }: any) => nodes
    .map((node: any) => node.element ?? doc.documentElement)
    .filter((element: any) => !ignore.some(entry => entry.rule === id && element.closest(entry.where)))
    .map((element: any) => ({ rule: id, selector: selectorOf(element) })))
  return { issues, ignored: [...ignored], review }
}

/** The fields named by their placeholder alone, which axe-core takes for a name. */
export function findPlaceholderLabels(ignore: PageIgnore): { issues: Array<{ selector: string, text: string }>, ignored: number[] } {
  const name = (node: any) => node ? [node.tagName.toLowerCase(), ...Array.from<string>(node.classList).slice(0, 2)].join('.') : ''
  const issues: Array<{ selector: string, text: string }> = []
  const ignored = new Set<number>()
  for (const field of Array.from<any>((globalThis as any).document.querySelectorAll('input[placeholder], textarea[placeholder]'))) {
    if (!field.placeholder.trim() || !field.getClientRects().length || field.closest('[aria-hidden="true"]')) continue
    const named = ['aria-label', 'aria-labelledby', 'title'].some(attribute => field.getAttribute(attribute)?.trim())
      || Array.from<any>(field.labels ?? []).some(label => label.textContent.trim())
    if (named) continue
    const kept = ignore.findIndex(entry => entry.rule === 'placeholder-label' && field.closest(entry.where))
    if (kept >= 0) ignored.add(kept)
    else issues.push({ selector: [name(field.parentElement), name(field)].join(' > '), text: field.placeholder.slice(0, 40) })
  }
  return { issues, ignored: [...ignored] }
}
