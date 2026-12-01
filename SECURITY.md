# Security policy

## Supported versions

Fixes go into the latest published version of `@venix-sistemas/jade`.

## Reporting a vulnerability

Please don't open a public issue. Report it privately through
[GitHub's vulnerability reporting](https://github.com/Venix-Sistemas/jade/security/advisories/new)
("Security" tab → "Report a vulnerability").

Include the version, how to reproduce it and what someone could do with it. Only
the maintainers see the report; a fix is published before the details are.

## Known alerts

### `mout`: prototype pollution ([GHSA-pc58-wgmc-hfjr](https://github.com/advisories/GHSA-pc58-wgmc-hfjr))

A dependency scanner may flag `mout` below 1.2.3 in the tree of Jade. It comes
from `@adobe/leonardo-contrast-colors`, the color engine, through `ciebase` and
`ciecam02`, which ask for `mout ^0.11.1` and haven't been updated since 2022. A
package's own overrides don't reach whoever installs it, so only this
repository's tree is patched (to `mout` 1.2.4, with the whole test suite
passing).

Jade isn't exposed to it:

- The flaw is in `deepMixIn` and `deepFillIn`. Those two libraries only call
  `merge`.
- What they merge is fixed data of Jade (the viewing conditions of the color
  space), never anything a visitor sends.
- The engine runs when the site is built. It reaches the browser only with
  [`color.lab`](docs/guide/theme-lab.md), with the same fixed data.

The alert will stay until the engine is replaced or updates its dependencies. If
your tooling blocks on it, force the patched version in your project:

```yaml
# pnpm-workspace.yaml
overrides:
  mout: '>=1.2.4'
```

(npm: `"overrides": { "mout": ">=1.2.4" }` in `package.json`; yarn: `resolutions`.)
