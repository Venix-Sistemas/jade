export interface ExperimentalConfig {
  /**
   * Turns the semantic color tokens (`color.themes.<name>.tokens`) on for
   * every theme. Default: `false`. They are stable: the option keeps the name
   * it had while they were experimental, until 2.0.
   *
   * They are generated for every theme that doesn't set `tokens` itself, the built-in
   * ones included, so a project can try them without rewriting its themes:
   * `--jade-text-primary`, `--jade-fill-primary`, `--jade-bg-subtle`… next
   * to the usual `--color-*` variables, which stay unchanged, plus the
   * UnoCSS token classes and `useVenixTheme().tokens`. A theme with
   * `tokens: false` still opts out.
   *
   * A build-time choice: there is no switch for the visitor. It is the same
   * as writing `tokens: true` on every theme, so Vuetify gets the token
   * colors too (`on-primary`, `surface`…).
   */
  enabled: boolean
}
