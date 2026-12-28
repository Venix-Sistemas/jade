// src/shared/audit/axe.ts
// The accessibility rules of the screen audit, from axe-core. It is optional
// and belongs to the project, like Playwright. Node only.
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Severity } from './code'
import type { AxeIssue } from './page'

/** What the audit needs of the project's axe-core. */
export interface Axe {
  /** Its code, to run in the page. */
  source: string
  /** The names of its rules. */
  rules: string[]
}

export function loadAxe(root = process.cwd()): Axe {
  const require = createRequire(pathToFileURL(join(root, 'package.json')))
  let axe: { source: string, getRules: () => Array<{ ruleId: string }> }
  try {
    axe = require('axe-core')
  }
  catch {
    throw new Error('The accessibility check needs axe-core: npm install -D axe-core (or pass --no-a11y to check only the contrast)')
  }
  return { source: axe.source, rules: axe.getRules().map(({ ruleId }) => ruleId).filter(rule => !AXE_OFF.includes(rule)) }
}

/** Jade measures the contrast itself, on every theme; axe-core doesn't enter the frames here. */
export const AXE_OFF = ['color-contrast', 'color-contrast-enhanced', 'frame-tested']
/** Rules that depend on the colors, so they run on every theme. */
export const AXE_COLOR_RULES = ['link-in-text-block']

/** WCAG A and AA are errors. Good practices are warnings, and so is the touch target, whose exceptions a tool can't always judge. */
export const axeSeverity = ({ rule, wcag }: AxeIssue): Severity => wcag && rule !== 'target-size' ? 'error' : 'warning'

const NAME_IT = 'Write a text inside it, or say what it does in `aria-label`'
export const LABEL_IT = 'Give it a visible `<label>` (with Vuetify, the `label` prop), or an `aria-label` when there is no room for one. A placeholder is not a label.'
const DESCRIBE_IT = 'Say what it shows in `alt`. When it is only decoration, write `alt=""`.'

/** How to fix the rules a project meets most, the way it writes; the others say what axe-core says. */
const FIXES: Record<string, string> = {
  'button-name': `${NAME_IT}, such as \`<button aria-label="Close">\` for a button with only an icon.`,
  'link-name': `${NAME_IT}, such as \`<a aria-label="Home page">\` for a link with only an image or an icon.`,
  'aria-command-name': `${NAME_IT}.`,
  'aria-toggle-field-name': LABEL_IT,
  'aria-input-field-name': LABEL_IT,
  'select-name': LABEL_IT,
  'label': LABEL_IT,
  'image-alt': DESCRIBE_IT,
  'role-img-alt': 'Say what it shows in `aria-label`. When it is only decoration, use `aria-hidden="true"` instead of the role.',
  'svg-img-alt': 'Say what it shows in `aria-label` or in a `<title>` inside it. When it is only decoration, use `aria-hidden="true"` instead of the role.',
  'html-has-lang': 'Set `lang` on `<html>`: `app.head.htmlAttrs.lang` in `nuxt.config`, or `translation.manageHtmlLang` in the Jade options when the page changes language.',
  'html-lang-valid': 'Use a language code on `<html lang>`, such as `en` or `pt-BR`.',
  'document-title': 'Set the title of the page, with `useHead({ title })` or `useSeoMeta({ title })`.',
  'heading-order': 'Use the next level (an `<h3>` under an `<h2>`) and give it the size you want with CSS.',
  'target-size': 'Give it at least 24 × 24 px, with `min-width`, `min-height` or `padding`, or leave more space around it.',
  'scrollable-region-focusable': 'Add `tabindex="0"`, with `role="region"` and an `aria-label`, so the arrow keys can scroll it.',
  'link-in-text-block': 'Underline the link: inside a text, the color alone doesn\'t tell it from the words around it.',
  'meta-viewport': 'Take `user-scalable=no` and `maximum-scale` out of the viewport tag, so people can zoom in.',
}

const sentence = (text: string) => /[.!?]$/.test(text) ? text : `${text}.`

export const axeMessage = ({ help, details }: AxeIssue): string =>
  [help, ...(details.length === 1 ? details : [])].map(sentence).join(' ')

export const axeFix = ({ rule, details, guide }: AxeIssue): string =>
  `${FIXES[rule] ?? (details.length ? `Solve ${details.length > 1 ? 'one of these' : 'this'}: ${details.join('; ')}.` : 'See the guide.')} Guide: ${guide}`
