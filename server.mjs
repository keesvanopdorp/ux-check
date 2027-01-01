// Shows ~/ux-checks in the browser and saves what is decided on the board. Only for this computer, and only for its
// own pages: other websites cannot read or change anything. Stops by itself when no page has been open for a while.
// Two optional settings in ~/ux-checks/.env open it for another device, each with commas between several:
//   UX_CHECK_BIND: IPv4 addresses of this computer to listen on too, for example that of a private network like a VPN.
//     Never a name (it can point at every network) and never 0.0.0.0; those are skipped.
//   UX_CHECK_ORIGINS: the addresses you type in the browser there, for example "http://my-computer:4739".
// Whoever reaches such an address can read everything and decide: there is no login.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { isIPv4 } from 'node:net'
import { extname, resolve, sep } from 'node:path'

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }

const list = (name) => (process.env[name] ?? '').split(',').map((entry) => entry.trim())
// Entries that are no web address are left out.
const readOrigins = () => list('UX_CHECK_ORIGINS').filter((entry) => /^https?:/i.test(entry) && URL.canParse(entry)).map((entry) => new URL(entry).origin)

export function serve({ root, port, version, items, decide, share, idleMinutes = 15 }) {
  let last = Date.now()
  const origins = [`http://127.0.0.1:${port}`, ...readOrigins()]
  const handle = (request, response) => {
    const own = origins.filter((origin) => new URL(origin).host === request.headers.host)
    const send = (code, body, type = 'application/json') => {
      response.writeHead(code, {
        'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'same-origin', 'Content-Security-Policy': "frame-ancestors 'none'",
      })
      response.end(type === 'application/json' ? JSON.stringify(body) : body)
    }
    const site = request.headers['sec-fetch-site']
    // The Host check stops a website that points its own name at this computer.
    if (!own.length) return send(403, { error: 'Unknown address.' })
    const path = new URL(request.url, own[0]).pathname
    // Following a link to a page is fine; loading its parts from another website is not.
    const isVisit = request.headers['sec-fetch-mode'] === 'navigate' && request.method === 'GET'
    if (site && !['same-origin', 'none'].includes(site) && !isVisit) return send(403, { error: 'Only for its own pages.' })
    last = Date.now()

    if (request.method === 'POST') {
      if (!own.includes(request.headers.origin) || request.headers['content-type'] !== 'application/json') return send(403, { error: 'Only for its own pages.' })
      let text = ''
      request.setEncoding('utf8')
      request.on('data', (part) => {
        text += part
        if (text.length > 100_000) request.destroy()
      })
      request.on('end', () => {
        if (path === '/stop') {
          send(200, {})
          return server.close()
        }
        if (path !== '/board' && !path.startsWith('/share/')) return send(404, { error: 'Not found.' })
        try {
          if (path !== '/board') return send(200, share(decodeURIComponent(path.slice(7)), JSON.parse(text)))
          decide(JSON.parse(text))
          send(200, { items: items() })
        } catch (error) {
          send(400, { error: error.message, items: items() })
        }
      })
      return
    }
    if (request.method !== 'GET') return send(405, { error: 'Not possible.' })
    if (path === '/version') return send(200, { root, version })
    if (path === '/items') return send(200, { items: items() })
    try {
      if (path.startsWith('/share/')) return send(200, share(decodeURIComponent(path.slice(7))))
    } catch (error) {
      return send(400, { error: error.message })
    }
    try {
      const file = resolve(root, `.${decodeURIComponent(path === '/' ? '/index.html' : path)}`)
      const type = types[extname(file).toLowerCase()]
      if (!file.startsWith(resolve(root) + sep) || !type) return send(404, { error: 'Not found.' })
      send(200, readFileSync(file), type)
    } catch {
      send(404, { error: 'Not found.' })
    }
  }
  const server = createServer(handle)
  setInterval(() => {
    if (Date.now() - last > idleMinutes * 60_000) process.exit()
  }, 30_000).unref()
  server.on('close', () => process.exit())
  server.on('error', (error) => {
    console.error(error.message)
    process.exit(1)
  })
  server.listen(port, '127.0.0.1')
  for (const host of list('UX_CHECK_BIND').filter((entry) => isIPv4(entry) && !/^(0|127)\./.test(entry))) {
    // Not there now, for example because the VPN is off: the board still works on this computer.
    createServer(handle).on('error', (error) => console.error(error.message)).listen(port, host)
  }
}
