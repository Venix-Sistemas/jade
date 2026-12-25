// src/shared/types/theme-names.ts

/**
 * The names of the project's own themes, filled in by the module's generated
 * `types/jade-theme.d.ts` (see `setup/register-types.ts`): `themes` are the
 * theme names a visitor can pick (`'venix'`, `'christmas'`…) and `variants` the
 * variant ids (`'dark'`, `'light'`, `'christmas-dark'`…). Empty until that file
 * exists, which is when the names below fall back to plain strings.
 */
declare global {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface JadeThemeRegistry {}
}

type Registered<K extends string> = JadeThemeRegistry extends Record<K, infer Names extends string> ? Names : never

/**
 * A string that still offers its known values to autocomplete: a name built
 * at runtime (from a route, a setting) compiles, and a typo of a known one
 * is caught by the dev-time warning instead.
 */
type Suggest<Known extends string> = Known | (string & Record<never, never>)

/** A theme to pick: one of the project's themes or `'system'` (by date). */
export type ThemeName = Suggest<Registered<'themes'> | 'system'>

/** What `toggle()` takes: a theme, `'system'`, or a variant id (`'dark'`, `'christmas-light'`). */
export type ThemeOrVariantName = Suggest<Registered<'themes'> | Registered<'variants'> | 'system'>

/** A fixed color of the project (`color.fixed`), flattened: `'rarity-rare'`, `'gold'`. */
export type FixedColorName = Registered<'fixed'>

/** The tokens of the project's fixed colors: `'fixed-rarity-rare'`, `'text-fixed-rarity-rare'`… */
export type FixedTokenName = `${'' | 'on-' | 'bg-' | 'text-' | 'border-'}fixed-${FixedColorName}`

/**
 * `useJade().fixed`: each fixed color as given, by name. Typed with the
 * project's names once the generated types exist; plain strings before.
 */
export type FixedColors = [FixedColorName] extends [never] ? Readonly<Record<string, string | undefined>> : Readonly<Record<FixedColorName, string>>
