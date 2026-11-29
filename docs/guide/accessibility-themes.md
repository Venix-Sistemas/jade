[← Jade documentation](../../README.md#documentation)

# Accessibility themes

Built in, each in light and dark, listed in the switcher under **Accessibility themes**:

| Theme            | Name            | What changes |
| ---------------- | --------------- | ------------ |
| `highContrast`   | High contrast   | Pure black or white page, visible outlines, and tokens at WCAG AAA (text 7:1) whatever `color.contrast` says |
| `protanopia`     | Protanopia      | Status colors on the blue–yellow axis, set apart by lightness too |
| `deuteranopia`   | Deuteranopia    | The same idea, tuned for deuteranopia |
| `tritanopia`     | Tritanopia      | Status colors on the red–teal axis, set apart by lightness too |
| `achromatopsia`  | Achromatopsia   | No hue at all: the statuses differ by lightness only |
| `photophobia`    | Photophobia     | Low glare, for light sensitivity: a dimmed page instead of white, a warm dark one instead of black, muted colors |
| `dyslexia`       | Dyslexia        | A cream page (deep blue-gray in dark) without pure white or black. The typeface helps more than color: this theme doesn't change it |

- **Automatic high contrast.** A visitor who never picked a theme and whose system asks for more contrast (`prefers-contrast: more`) gets High contrast, from the first paint. It isn't saved as their choice: turn the system setting off and the default theme returns. Once they pick a theme, it stays.
- **A chosen theme stays.** Seasonal themes only replace the base theme while the theme is Automatic, so they never replace an accessibility theme someone picked.
- **Color is never enough.** Keep an icon or text next to every status (WCAG 1.4.1), above all for achromatopsia, where four lightness steps are all that is left. Only what uses the theme's variables follows these themes: colors written into your own CSS don't change. The palettes are checked with a color vision simulation, which doesn't replace testing with people.
- **The switcher** keeps its own neutral colors, and the custom font and cursor stay as the visitor set them, in the switcher's settings.

Add your own with `accessibility: true`; `contrast: 'AAA'` places its tokens at 7:1, and `prefersContrast: true` makes it the automatic one (the first theme marked wins, so set `highContrast: { prefersContrast: false }` to replace it). `color.accessibility: false` removes all of them.
