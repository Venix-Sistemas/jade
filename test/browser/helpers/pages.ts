import { createServer } from 'node:http'
import type { IncomingMessage } from 'node:http'
import type { AddressInfo } from 'node:net'

/** Two theme variants with the tokens the audit's pages use, in the shape Jade writes them. */
const THEMES = `
  [data-jade-theme="light"] { --jade-bg: #ffffff; --jade-bg-active: #dedede; --jade-text: #1a1a1a; --jade-text-muted: #595959; --jade-border-strong: #767676; --jade-fill-primary: #0b5cad; --jade-on-primary: #ffffff; }
  [data-jade-theme="dark"] { color-scheme: dark; --jade-bg: #101010; --jade-bg-active: #333333; --jade-text: #f2f2f2; --jade-text-muted: #b0b0b0; --jade-border-strong: #8a8a8a; --jade-fill-primary: #7fb8f0; --jade-on-primary: #101010; }
  body { background: var(--jade-bg); color: var(--jade-text); }
`

/** A whole page with the test's own `css` and `body`. */
export const pageOf = (body: string, css = '') => `<!doctype html>
<html lang="en" data-jade-theme="light">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page</title><style>${THEMES}${css}</style></head>
<body><main><h1>Title</h1>${body}</main></body>
</html>`

/** The HTML, or what depends on the visitor: a page, another address (`/name`) or a status. */
export type ServedPage = string | ((request: IncomingMessage) => string | number)

/** Serves whatever is in `pages` by path (`/name`). */
export async function servePages(pages: Record<string, ServedPage>) {
  // A Map has only the pages: no name from the address reaches what every object inherits (`/constructor`)
  const byName = new Map(Object.entries(pages))
  const server = createServer((request, response) => {
    const served = byName.get(request.url!.slice(1).split('?')[0]!) ?? (() => 404)
    const page = typeof served === 'function' ? served(request) : served
    if (typeof page === 'number') response.writeHead(page, { 'content-type': 'text/html' }).end(pageOf(''))
    else if (page.startsWith('/')) response.writeHead(302, { location: page }).end()
    else response.writeHead(200, { 'content-type': 'text/html' }).end(page)
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  return {
    url: (name: string) => `http://127.0.0.1:${(server.address() as AddressInfo).port}/${name}`,
    close: () => new Promise(resolve => server.close(resolve)),
  }
}
