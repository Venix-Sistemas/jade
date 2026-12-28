// src/shared/css/focus.ts
/**
 * The focus ring the browser draws on what has none of its own, in a color and
 * a width that show: it is thin and nearly black in some of them, and vanishes
 * on a dark theme.
 *
 * Never a whole `outline`, whose style is what makes it show: what a library or the site took the
 * ring from (`outline: none`, as Vuetify does in its fields) stays without one.
 * In a layer put before the others and with no specificity, so the site's own
 * `outline` wins. A library may name its layers earlier still, and then the
 * worst that happens is its ring taking this look.
 *
 * A colored area has tokens for its own background, so the ring of one that
 * takes the focus goes inside it.
 */
export function generateFocusCSS(): string {
  return '/* Focus ring: the browser\'s, in a color that shows on every theme */\n'
    + '@layer jade-base {\n'
    + '  :where(:focus-visible) {\n'
    + '    outline-color: var(--jade-border-focus, currentcolor);\n'
    + '    outline-width: 2px;\n'
    + '    outline-offset: 2px;\n'
    + '  }\n'
    + '  :where([data-jade-surface]:focus-visible) {\n'
    + '    outline-offset: -4px;\n'
    + '  }\n'
    + '}\n'
}
