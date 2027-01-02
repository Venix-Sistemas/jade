import type { COLOR_PROPERTIES } from '../constants'

/** Colors to put over a theme's, as `#RGB` or `#RRGGBB`. What is left out stays as the theme sets it. */
export type CustomColors = Partial<Record<typeof COLOR_PROPERTIES[number], string>>

/**
 * `useJade().theme.customize()`: the brand's colors for both modes, lightened
 * for the dark one. What is under `light` or `dark` is only for that mode, as given.
 */
export type ThemeCustomization = CustomColors & { light?: CustomColors, dark?: CustomColors }

/**
 * What `customize()` applied, per mode: the colors asked for, or the closest
 * tones that stay legible, and the `secondary` and `accent` a new `primary` brought.
 */
export type AppliedColors = Partial<Record<'light' | 'dark', CustomColors>>
