// src/shared/audit/code.ts
// The audit of the source code (`venix-jade audit`): color uses that are
// legible only by luck. Pure functions over the text of the files.
import { LAYER_TOKENS, TOKEN_NAMES, TOKEN_ROLES, parseFixedToken } from '../token-names'
import type { TokenRole } from '../token-names'
import { closestOf } from '../utils/closest'

export type Severity = 'error' | 'warning'

export type CodeRule = 'brand-text' | 'on-mismatch' | 'fixed-color' | 'new-color' | 'palette-class' | 'unknown-var' | 'faded' | 'mixed-color' | 'surface-shadow' | 'system-cursor' | 'old-name'

export interface CodeFinding {
  file: string
  line: number
  severity: Severity
  rule: CodeRule
  /** The declaration that was found, as written. */
  code: string
  message: string
}

export interface SourceFile {
  path: string
  content: string
}

interface Declaration {
  property: string
  value: string
  line: number
}

interface Rule {
  selector: string
  declarations: Declaration[]
}

/** What the project paints with besides CSS, to suggest the fix the way it writes. */
export interface Stack {
  vuetify?: boolean
  /** UnoCSS with the Jade preset: the `jade-*` classes exist. */
  unocss?: boolean
  /** The module's cursor: `false` when the project turned it off, so the system's cursors are the right ones. */
  cursor?: boolean
  /**
   * The names of the project's fixed colors (`color.fixed`, flattened:
   * `rarity-rare`), when known: then a `--jade-*fixed-*` token of another
   * name is reported. Unknown (`undefined`), any name is accepted.
   */
  fixed?: readonly string[]
}

/** On a line, or the one above it, keeps the audit quiet about it. */
export const IGNORE_MARK = 'jade-audit-ignore'
/** Anywhere in a file, keeps the audit quiet about the whole of it. */
export const IGNORE_FILE_MARK = 'jade-audit-ignore-file'

/** Said with every new color: what to do instead of making one up. */
const NO_NEW_COLORS = 'Don\'t create colors: use a `--jade-*` token, and ask the project owner when none fits.'

const KNOWN = new Set<string>([
  ...TOKEN_NAMES,
  ...LAYER_TOKENS,
  'scheme',
  'inverse',
])
/** Families of variables that aren't colors of a theme, with open-ended names. */
const OPEN_FAMILIES = ['cursor-', 'scrollbar-', 'font-']

const ROLES = TOKEN_ROLES as readonly string[]

/** The surfaces and the page of the color model of 1.x, and the token that took each one's place. */
const OLD_COLORS: Record<string, string> = { background: 'bg', background2: 'bg-subtle', background3: 'bg-muted', ...Object.fromEntries(ROLES.map(role => [role, `fill-${role}`])) }
/** The variables removed in 2.0: `--jade-primary`, and the names up to 1.5 (`--color-*`, `--cursor-*`, `--font-*-base`). */
const OLD_VARIABLES = new Map<string, string>([
  ...Object.entries(OLD_COLORS).flatMap(([name, token]) => ['jade', 'color'].map(prefix => [`--${prefix}-${name}`, `--jade-${token}`] as const)),
  ...['scheme', 'inverse'].map(name => [`--color-${name}`, `--jade-${name}`] as const),
  ...['default', 'pointer', 'text', 'grab', 'grabbing'].map(name => [`--cursor-${name}`, `--jade-cursor-${name}`] as const),
  ['--font-family-base', '--jade-font-family'],
  ['--font-size-base', '--jade-font-size'],
])
/** The functions, components and classes with a new name in 2.0. */
const OLD_NAMES: Record<string, string> = {
  'useVenixTheme': 'useJade',
  'useVenixIcon': 'useJadeIcon',
  'venixUnoPreset': 'jadeUnoPreset',
  'VenixThemeSwitcher': 'JadeThemeSwitcher',
  'VenixIcon': 'JadeIcon',
  'venix-theme-switcher': 'jade-theme-switcher',
  'venix-icon': 'jade-icon',
}
const OLD_NAME = new RegExp(`(?<![\\w-])(?:${Object.keys(OLD_NAMES).join('|')})(?![A-Za-z0-9])`, 'g')
const NAMED_COLORS = /(?<![\w-])(?:white|black|red|blue|green|yellow|orange|purple|pink|gray|grey|silver|navy|teal|brown|gold|lime|cyan|magenta)(?![\w-])/i
const LITERAL_COLOR = /#[\da-f]{3,8}(?![\w-])|(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/i

/** A cursor the module replaces, written as the system's keyword: it shows the system's, not the theme's. */
const SYSTEM_CURSOR = /^(default|pointer|text|grab|grabbing)(?:\s*!important)?$/

const SHADOW_PROPERTIES = /^(?:box-shadow|text-shadow)$/
// Black that lets the page through, as shadows and backdrops use it
const SEE_THROUGH_BLACK = /(?<![\w-])(?:rgba?\(\s*0(?:\s*,\s*|\s+)0(?:\s*,\s*|\s+)0\s*[,/]\s*(?:0?\.\d+|0|\d{1,2}%)\s*\)|#000(?:0|000(?!ff)[\da-f]{2})(?![\w-]))/gi
// In a shadow, black and white of any strength
const SHADOW_NEUTRAL = /(?<![\w-])(?:rgba?\(\s*(0|255)(?:\s*,\s*|\s+)\1(?:\s*,\s*|\s+)\1(?![\d.])[^)]*\)|#(?:000(?:000)?|fff(?:fff)?)(?:[\da-f]{2})?(?![\w-])|black(?![\w-])|white(?![\w-]))/gi

/** A color with no opacity at all, as the end of a fade. */
const CLEAR = /(?<![\w-])(?:rgba|hsla)\([^()]*,\s*0(?:\.0+)?\s*\)/gi

const UTILITY = '(?:text|bg|border(?:-[trblxyse])?|ring(?:-offset)?|outline|fill|stroke|from|via|to|decoration|divide|accent|caret|placeholder|shadow)'
const PALETTE = 'slate|gray|grey|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose'
// Vuetify's own names, besides the ones above
const MATERIAL = 'deep-purple|deep-orange|light-blue|light-green|blue-grey|brown'
/** A color of a palette, with its shade: `red`, `red-500`, `red5`, `red-darken-2`. */
const SHADE = `(?:${MATERIAL}|${PALETTE})(?:-(?:lighten|darken|accent)-[1-5]|-?(?:950|[1-9]00|50|[1-9]))?`
/** `text-red-500`, `bg-white`, `bg-[#123456]`: colors of a framework, not of the theme. */
const PALETTE_CLASS = new RegExp(`(?<![\\w$.-])${UTILITY}-(?:${SHADE}(?:/\\d+)?|white(?:/\\d+)?|black(?![\\w/-])|\\[(?:#[\\da-fA-F]{3,8}|(?:rgba?|hsla?|oklab|oklch|lab|lch|hwb)\\([^\\]\\s]*\\))\\])(?![\\w-])`, 'g')
const PALETTE_VALUE = new RegExp(`^(?:${SHADE}|white|black)$`)
/** `color="red"`, `bg-color="#f00"`, `:color="ok ? 'green' : 'red'"`: component props. */
const COLOR_ATTRIBUTE = /(?<![\w-])(:?)((?:[a-z]+-)*color)="([^"]*)"/g
/** The classes of the UnoCSS preset, to tell the ones that don't exist. */
const JADE_CLASS = /(?<![\w$.-])jade-((?:bg|text|fill|on|border|shadow|fixed)(?:-[a-z0-9]+)*)(?![\w-])/g

/** `bg-background2`: the UnoCSS classes of the surfaces removed in 2.0. */
const OLD_CLASS = new RegExp(`(?<![\\w$.-])${UTILITY}-(background[23])(?![\\w-])`, 'g')

/** `color: '#f00'` in a `:style` binding or an object in a script. */
const SCRIPT_COLOR = /(?<![\w$-])['"]?(color|background|background-?[cC]olor|border-?[cC]olor|fill|stroke)['"]?\s*:\s*(['"`])((?:(?!\2).)*)\2/g
/** Where the colors of the themes are set, not used. */
const CONFIG_FILE = /(?:^|\/)[\w.-]*\.config\.[cm]?[jt]s$/

const COMMENT_LINE = /^\s*(?:\/\/|\/?\*|<!--)/

const TEXT_PROPERTIES = ['color', '-webkit-text-fill-color']
const BACKGROUND_PROPERTIES = ['background', 'background-color']
const BORDER_PROPERTIES = /^(?:border(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?(?:-color)?|outline(?:-color)?|fill|stroke)$/

/** The CSS of a file as rules, with the line of each declaration. Nested rules (SCSS) are kept apart. */
export function parseRules(css: string, firstLine = 1): Rule[] {
  const rules: Rule[] = []
  const stack: Rule[] = [{ selector: '', declarations: [] }]
  let buffer = ''
  let line = firstLine
  let startLine = firstLine
  let depth = 0
  let quote = ''

  const declare = () => {
    const match = /^\s*((?:-{0,2}|[$@])[a-z][\w-]*)\s*:([\s\S]*)$/i.exec(buffer)
    if (match) stack.at(-1)!.declarations.push({ property: /^(?:--|[$@])/.test(match[1]!) ? match[1]! : match[1]!.toLowerCase(), value: match[2]!.trim(), line: startLine })
    buffer = ''
  }

  for (let i = 0; i < css.length; i++) {
    const char = css[i]!
    if (char === '\n') line++

    if (quote) {
      buffer += char
      if (char === quote && css[i - 1] !== '\\') quote = ''
      continue
    }
    if (char === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2)
      const comment = css.slice(i, end < 0 ? css.length : end + 2)
      line += comment.split('\n').length - 1
      i += comment.length - 1
      continue
    }
    // A line comment (SCSS, Less): not the `//` of a URL
    if (char === '/' && css[i + 1] === '/' && !buffer.trim()) {
      const end = css.indexOf('\n', i)
      i = (end < 0 ? css.length : end) - 1
      continue
    }

    if (!buffer.trim()) startLine = line
    if (char === '"' || char === '\'') quote = char
    if (char === '(') depth++
    if (char === ')') depth--

    if (char === '{' && depth === 0) {
      const rule = { selector: buffer.trim(), declarations: [] }
      rules.push(rule)
      stack.push(rule)
      buffer = ''
    }
    else if (char === '}' && depth === 0) {
      declare()
      if (stack.length > 1) stack.pop()
    }
    else if (char === ';' && depth === 0) {
      declare()
    }
    else {
      buffer += char
    }
  }
  if (stack[0]!.declarations.length) rules.push(stack[0]!)
  return rules
}

/** The CSS in a file: the whole of a stylesheet; the `<style>` blocks and `style="…"` of a component. */
function cssOf(file: SourceFile): Rule[] {
  if (/\.(?:css|scss|less)$/.test(file.path)) return parseRules(file.content)
  if (!file.path.endsWith('.vue')) return []

  const rules: Rule[] = []
  const lineAt = (index: number) => file.content.slice(0, index).split('\n').length
  for (const block of file.content.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)) {
    rules.push(...parseRules(block[1]!, lineAt(block.index + block[0].indexOf('>') + 1)))
  }
  // Static `style="…"` attributes; a bound one is an expression, not CSS. The
  // rule is named after its tag (`v-progress-linear{…}`), for what depends on it
  for (const attribute of file.content.matchAll(/(?<![:\w-])style="([^"{}]*)"/g)) {
    const before = file.content.slice(0, attribute.index)
    const tag = /^<([\w-]+)/.exec(before.slice(before.lastIndexOf('<')))?.[1] ?? 'inline'
    rules.push(...parseRules(`${tag}{${attribute[1]}}`, lineAt(attribute.index)))
  }
  return rules
}

/**
 * Vuetify components that paint with `color` (`currentColor`) instead of
 * writing in it: a progress bar or a slider takes the fill, not a text color.
 * As a class (`.v-progress-linear`) or a tag (`v-progress-linear`, `VProgressLinear`).
 */
const COLOR_IS_PAINT = /(?:^|[\s>+~(,.])(?:v-(?:progress-(?:linear|circular)|slider)|VProgress(?:Linear|Circular)|VSlider)(?![\w-])/

/** Every selector of the rule ends on such a component, so its `color` is a fill. */
function paintsWithColor(selector: string): boolean {
  return selector.replace(/:(?:deep|global|slotted)\(([^()]*)\)/g, ' $1').split(',').every((part) => {
    const last = part.trim().split(/\s*[\s>+~]\s*/).at(-1)!
    return COLOR_IS_PAINT.test(last.replace(/:{1,2}[\w-]+(?:\([^)]*\))?/g, ''))
  })
}

/** The name of every `var()` a value reads first: fallbacks only apply without it. */
function readsOf(value: string): string[] {
  const names: string[] = []
  let depth = 0
  const fallbackAt: number[] = []
  for (let i = 0; i < value.length; i++) {
    if (value[i] === '(') depth++
    else if (value[i] === ')') {
      if (fallbackAt.at(-1) === depth) fallbackAt.pop()
      depth--
    }
    else if (value[i] === ',' && /var\(\s*--[\w-]+\s*$/.test(value.slice(0, i))) {
      fallbackAt.push(depth)
    }
    else if (!fallbackAt.length && value.startsWith('var(', i)) {
      const name = /^var\(\s*(--[\w-]+)/.exec(value.slice(i))?.[1]
      if (name) names.push(name)
    }
  }
  return names
}

/** The value with its `var()` calls taken out, fallbacks included. */
function withoutVars(value: string): string {
  let result = value
  let previous = ''
  while (previous !== result) {
    previous = result
    result = result.replace(/var\((?:[^()]|\([^()]*\))*\)/g, ' ')
  }
  return result
}

/** `rgb(var(--v-theme-surface))`: the channels come from a variable, as Vuetify writes its colors. */
const COLOR_OF_VAR = /(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(\s*var\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/gi

/**
 * `rgb(from var(--jade-fill-warning) r g b / 0.5)`: a color made from a token
 * (CSS relative color syntax). It follows the theme, like `color-mix()`, with
 * no contrast guaranteed: a mix, not a new color.
 */
const FROM_TOKEN = /(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(\s*from\s+var\(\s*--(?:jade|color)-[\w-]+\s*\)(?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/gi

/** Whether a value has a color made from a token. */
const madeFromToken = (value: string) => new RegExp(FROM_TOKEN.source, 'i').test(value)

/** The role a color of a palette most likely stands for, or `null` for a neutral or an unknown one. */
function roleOf(color: string): TokenRole | null {
  if (/red|rose|pink/.test(color)) return 'error'
  if (/green|emerald|lime/.test(color)) return 'success'
  if (/orange|amber|yellow/.test(color)) return 'warning'
  if (/(?<!-)blue(?!-)|light-blue|sky|cyan/.test(color)) return 'info'
  return null
}

/** What to write instead of a utility class with its own color. */
function insteadOfClass(found: string, stack: Stack): string {
  const kind = /^(?:bg|from|via|to)-/.test(found) ? 'bg' : /^(?:border|ring|outline|divide)-/.test(found) ? 'border' : 'text'
  const role = roleOf(found)
  const token = kind === 'border' ? 'border' : role ? `${kind}-${role}` : kind === 'bg' ? 'bg-subtle' : 'text'
  if (stack.unocss) return `Use the class \`jade-${token}\`.`
  if (stack.vuetify && kind === 'bg') return `Use the class \`bg-${role ?? 'surface'}\`.`
  return `Use \`var(--jade-${token})\` in the CSS.`
}

/** Whether a value writes a color of its own, outside `var()`, URLs and quotes. */
function writesColor(value: string, allowed?: RegExp): boolean {
  let literal = withoutVars(value.replace(/url\([^)]*\)|"[^"]*"|'[^']*'/g, ' ').replace(FROM_TOKEN, ' ').replace(COLOR_OF_VAR, ' '))
  if (allowed) literal = literal.replace(allowed, ' ')
  return LITERAL_COLOR.test(literal) || new RegExp(`${NAMED_COLORS.source}(?!\\s*\\()`, 'i').test(literal)
}

/**
 * The role of a variable that is a theme color as it is (a fill or a seed),
 * or `null`. A fixed color as given (`--jade-fixed-rarity-rare`) is one too,
 * as `fixed-rarity-rare`: its text is `on-fixed-rarity-rare`.
 */
function brandRole(name: string): string | null {
  const fixed = /^--jade-(fixed-[a-z0-9-]+)$/.exec(name)
  if (fixed) return fixed[1]!
  const match = /^--(?:jade|color)-(?:fill-)?([a-z]+)(?:-hover)?$/.exec(name)
  return match && ROLES.includes(match[1]!) ? match[1]! : null
}

const onRole = (name: string): string | null => /^--jade-on-([a-z]+|fixed-[a-z0-9-]+)$/.exec(name)?.[1] ?? null

/** The fill of a role, as a variable: `--jade-fill-primary`, or the fixed color itself. */
const fillOf = (role: string) => role.startsWith('fixed-') ? `--jade-${role}` : `--jade-fill-${role}`

/** What a theme color or a fixed one is called in a message. */
const colorKind = (role: string) => role.startsWith('fixed-') ? 'A fixed color' : 'A theme color'

/**
 * Whether a token name exists: one every theme has, or one of a fixed color
 * (`text-fixed-rarity-rare`), of the project's names when they are known.
 */
function isKnown(name: string, stack: Stack): boolean {
  if (KNOWN.has(name)) return true
  const fixed = parseFixedToken(name)
  return !!fixed && (!stack.fixed || stack.fixed.includes(fixed.name))
}

/** `closest`, among the project's fixed color tokens too when the name looks like one of them. */
function closestName(name: string, stack: Stack): string {
  if (!name.includes('fixed-') || !stack.fixed?.length) return closest(name)
  const prefix = /^(?:on-|bg-|text-|border-)?/.exec(name)![0]
  return closestOf(name, stack.fixed.map(fixedName => `${prefix}fixed-${fixedName}`))
}

/** The closest known name, for a variable that doesn't exist. */
function closest(name: string): string {
  return closestOf(name, [...KNOWN])
}

export function auditCode(sources: SourceFile[], stack: Stack = {}): CodeFinding[] {
  const files = sources.filter(file => !file.content.includes(IGNORE_FILE_MARK))
  const parsed = files.map(file => ({ file, rules: cssOf(file) }))

  // The project's own variables, to follow `color: var(--my-title)` to what it reads
  const definitions = new Map<string, string[]>()
  for (const { rules } of parsed) {
    for (const rule of rules) {
      for (const { property, value } of rule.declarations) {
        if (property.startsWith('--') && !property.startsWith('--jade-')) definitions.set(property, [...definitions.get(property) ?? [], value])
      }
    }
  }
  const resolve = (value: string, seen = new Set<string>()): string[] => readsOf(value).flatMap((name) => {
    if (/^--(?:jade|color)-/.test(name) || seen.has(name)) return [name]
    seen.add(name)
    return (definitions.get(name) ?? []).flatMap(own => resolve(own, seen))
  })

  const findings: CodeFinding[] = []
  for (const { file, rules } of parsed) {
    const lines = file.content.split('\n')
    const ignored = (line: number) => [line - 1, line - 2].some(i => lines[i]?.includes(IGNORE_MARK))
    const report = (declaration: Declaration, severity: Severity, rule: CodeRule, message: string) => {
      if (!ignored(declaration.line)) findings.push({ file: file.path, line: declaration.line, severity, rule, code: `${declaration.property}: ${declaration.value}`, message })
    }

    // Variables that don't exist, wherever they are read: markup and scripts too
    lines.forEach((text, index) => {
      // A comment names things that nothing reads
      if (COMMENT_LINE.test(text)) return
      for (const [, name] of text.matchAll(/var\(\s*--jade-([a-z][a-z0-9-]*)(?=\s*[,)])/g)) {
        if (isKnown(name!, stack) || OLD_VARIABLES.has(`--jade-${name}`) || OPEN_FAMILIES.some(family => name!.startsWith(family))) continue
        report({ property: 'var', value: `--jade-${name}`, line: index + 1 }, 'error', 'unknown-var', `\`--jade-${name}\` doesn't exist. Did you mean \`--jade-${closestName(name!, stack)}\`?`)
      }
      // Utility classes with an arbitrary value: `text-[var(--jade-fill-primary)]`
      for (const [found, name] of text.matchAll(/(?<![\w-])text-\[var\((--(?:jade|color)-[\w-]+)\)\]/g)) {
        const role = brandRole(name!)
        if (role) report({ property: 'class', value: found, line: index + 1 }, 'error', 'brand-text', `${colorKind(role)} as text is legible only when the color helps. Use \`--jade-text-${role}\`.`)
      }
    })

    // Markup and scripts: utility classes and colors written in JavaScript
    if (!/\.(?:css|scss|less)$/.test(file.path) && !CONFIG_FILE.test(file.path)) {
      // The `<style>` blocks are read as CSS below
      const code = file.content.replace(/<style\b[^>]*>[\s\S]*?<\/style>/g, block => block.replace(/[^\n]/g, ' '))
      code.split('\n').forEach((text, index) => {
        if (COMMENT_LINE.test(text)) return
        const line = index + 1
        for (const [found] of text.matchAll(PALETTE_CLASS)) {
          report({ property: 'class', value: found, line }, 'error', 'palette-class', `This color doesn't follow the theme or the mode. ${insteadOfClass(found, stack)} ${NO_NEW_COLORS}`)
        }
        for (const [found, name] of text.matchAll(JADE_CLASS)) {
          if (!isKnown(name!, stack)) report({ property: 'class', value: found, line }, 'error', 'unknown-var', `\`${found}\` doesn't exist. Did you mean \`jade-${closestName(name!, stack)}\`?`)
        }
        if (/\.(?:vue|[jt]sx)$/.test(file.path)) {
          for (const [, bound, property, value] of text.matchAll(COLOR_ATTRIBUTE)) {
            // A bound one is an expression: only the strings in it are colors
            const colors = bound ? [...value!.matchAll(/'([^']*)'/g)].map(match => match[1]!) : [value!]
            for (const color of colors) {
              if (!PALETTE_VALUE.test(color) && !(/^(?:#[\da-f]{3,8}|(?:rgba?|hsla?)\(.*\)|[a-z]+)$/i.test(color) && writesColor(color))) continue
              const instead = stack.vuetify ? `\`color="${roleOf(color) ?? 'primary'}"\`` : 'a `--jade-*` token'
              report({ property: property!, value: color, line }, 'error', 'fixed-color', `A fixed color doesn't follow the theme or the mode. Use ${instead}. ${NO_NEW_COLORS}`)
            }
          }
        }
        for (const match of text.matchAll(SCRIPT_COLOR)) {
          const [, property, , value] = match
          // Inside a bound color attribute: reported above
          if (/(?<![\w-]):(?:[a-z]+-)*color="[^"]*$/.test(text.slice(0, match.index))) continue
          // A static `style="…"` is read as CSS
          if (/(?<![:\w-])style="[^"]*$/.test(text.slice(0, text.indexOf(value!)))) continue
          // A whole value that is a color: not a sentence with a color word in it
          const whole = /^(?:#[\da-f]{3,8}|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(.*\)|[a-z]+)$/i.test(value!)
          if (!(whole && writesColor(value!, SEE_THROUGH_BLACK)) && !(value!.includes('-') && PALETTE_VALUE.test(value!))) continue
          report({ property: property!, value: value!, line }, /\.(?:vue|[jt]sx)$/.test(file.path) ? 'error' : 'warning', 'fixed-color', `A fixed color doesn't follow the theme or the mode. ${NO_NEW_COLORS}`)
        }
      })
    }

    for (const rule of rules) {
      const last = (properties: string[]) => rule.declarations.filter(({ property }) => properties.includes(property)).at(-1)
      const text = last(TEXT_PROPERTIES)
      const background = last(BACKGROUND_PROPERTIES)
      const textReads = text ? resolve(text.value) : []
      const backgroundReads = background ? resolve(background.value) : []
      // A tint mixed from a theme color is not that color's fill
      const fill = background && !background.value.includes('color-mix(') ? backgroundReads.map(brandRole).find(Boolean) : undefined

      if (text && fill) {
        // A theme color behind text takes only its own `on-` color
        if (!textReads.includes(`--jade-on-${fill}`) && !/^(?:inherit|transparent)$/.test(text.value)) {
          report(text, 'error', 'on-mismatch', `Over a \`${fill}\` fill the text is \`var(--jade-on-${fill})\`.`)
        }
      }
      else if (text && !paintsWithColor(rule.selector)) {
        const role = textReads.map(brandRole).find(Boolean)
        const inverted = backgroundReads.some(name => onRole(name) === role)
        if (role && !inverted) report(text, 'error', 'brand-text', `${colorKind(role)} as text is legible only when the color helps. Use \`var(--jade-text-${role})\`, or \`var(--jade-text)\` for plain text.`)
      }
      const vuetifyRole = text && !background && !paintsWithColor(rule.selector) && /var\(\s*--v-theme-([a-z]+)\s*[,)]/.exec(text.value)?.[1]
      if (text && vuetifyRole && ROLES.includes(vuetifyRole)) report(text, 'warning', 'brand-text', `A theme color as text isn't legible on every theme. Use \`var(--jade-text-${vuetifyRole})\`.`)
      const on = textReads.map(onRole).find(Boolean)
      if (text && on && background && !fill) report(text, 'error', 'on-mismatch', `\`on-${on}\` goes only over \`var(${fillOf(on)})\`.`)

      for (const declaration of rule.declarations) {
        const { property, value } = declaration
        // A variable of the project holding a color of its own
        if (/^(?:--|[$@])/.test(property)) {
          if (writesColor(value, SEE_THROUGH_BLACK)) report(declaration, 'error', 'new-color', `\`${property}\` is a new color, which doesn't follow the theme or the mode. ${NO_NEW_COLORS}`)
          else if (madeFromToken(value)) report(declaration, 'warning', 'mixed-color', `\`${property}\` is made from a token: it follows the theme, with no contrast guaranteed. Keep it for decoration (a glow, a shadow), never for text or a background with text.`)
          continue
        }
        if (SHADOW_PROPERTIES.test(property) && writesColor(value, SHADOW_NEUTRAL)) {
          report(declaration, 'warning', 'fixed-color', `A colored shadow doesn't follow the theme. ${NO_NEW_COLORS}`)
        }
        // A shadow in the page's color: white on a light theme, where it vanishes
        if (SHADOW_PROPERTIES.test(property) && resolve(value).some(name => /^--(?:jade|color)-(?:bg(?:-[a-z]+)?|background\d?)$/.test(name))) {
          report(declaration, 'warning', 'surface-shadow', 'A shadow in a background color is white on a light theme, where nobody sees it. Use `var(--jade-shadow-raised)`, `var(--jade-shadow-overlay)` or `var(--jade-shadow-color)`.')
        }
        const isText = TEXT_PROPERTIES.includes(property)
        const isBackground = BACKGROUND_PROPERTIES.includes(property)
        const painted = isText || isBackground || BORDER_PROPERTIES.test(property)
        // A backdrop or a fade: black or nothing that lets the page through
        const painting = isBackground ? value.replace(SEE_THROUGH_BLACK, ' ').replace(CLEAR, ' ') : value
        const literal = painted && withoutVars(painting.replace(/url\([^)]*\)/g, ' ').replace(FROM_TOKEN, ' ').replace(COLOR_OF_VAR, ' '))

        if (literal && (LITERAL_COLOR.test(literal) || NAMED_COLORS.test(literal))) {
          const use = isText ? '--jade-text' : isBackground ? '--jade-bg-subtle' : '--jade-border'
          report(declaration, isText || isBackground ? 'error' : 'warning', 'fixed-color', `A fixed color doesn't follow the theme or the mode. Use a token, such as \`var(${use})\`. ${NO_NEW_COLORS}`)
        }
        if ((isText || isBackground) && (value.includes('color-mix(') || madeFromToken(value))) {
          report(declaration, 'warning', 'mixed-color', 'A mixed color has no guaranteed contrast. Use a token: `bg-<role>` is the soft tone of a color.')
        }
        // `cursor: grab` beats the module's cursor, inherited from `html`
        const cursor = property === 'cursor' && stack.cursor !== false && SYSTEM_CURSOR.exec(value)
        if (cursor) {
          report(declaration, 'warning', 'system-cursor', `\`cursor: ${cursor[1]}\` shows the system's cursor, not the theme's. Use \`var(--jade-cursor-${cursor[1]}, ${cursor[1]})\`.`)
        }
        // Under 0.4 nobody could read it: it is a decoration, not faded text
        if (property === 'opacity' && /^(?:0?\.[4-9]\d*|[4-9]\d%)$/.test(value) && !/:disabled|\[disabled|aria-disabled|^(?:from|to|\d+%)/.test(rule.selector)) {
          report(declaration, 'warning', 'faded', 'Faded text loses contrast. Use `var(--jade-text-muted)`.')
        }
      }
    }
  }

  // The names of 1.x that nothing sets anymore. A line reported for how it uses the color already says what to write
  const reported = new Set(findings.map(({ file, line }) => `${file}:${line}`))
  for (const { path, content } of files) {
    const lines = content.split('\n')
    lines.forEach((text, index) => {
      if (COMMENT_LINE.test(text) || reported.has(`${path}:${index + 1}`) || [index, index - 1].some(i => lines[i]?.includes(IGNORE_MARK))) return
      const old = [
        ...[...text.matchAll(/--(?:jade|color|cursor|font)-[a-z0-9-]+/g)]
          // `--color-primary` may be the project's own, or Tailwind's
          .filter(([name]) => OLD_VARIABLES.has(name) && !definitions.has(name))
          .map(([name]) => [name, OLD_VARIABLES.get(name)!] as const),
        ...[...text.matchAll(OLD_NAME)].map(([name]) => [name, OLD_NAMES[name]!] as const),
        ...[...text.matchAll(OLD_CLASS)].map(([name, surface]) => [name, `jade-${OLD_COLORS[surface!]}`] as const),
      ]
      for (const [name, now] of new Map(old)) {
        findings.push({ file: path, line: index + 1, severity: 'error', rule: 'old-name', code: name, message: `\`${name}\` was removed in Jade 2.0. Use \`${now}\`.` })
      }
    })
  }

  return findings.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line)
}
