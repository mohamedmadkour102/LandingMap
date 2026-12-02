// A small static server that behaves like the Vercel edge for this project:
// brotli/gzip, ETag + 304, and the redirects / rewrites / headers of a vercel.json.
// usage: node serve.mjs <distDir> <port> <vercel.json>
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import crypto from 'node:crypto'

const [root, portS, cfgFile] = process.argv.slice(2)
const cfg = cfgFile && fs.existsSync(cfgFile) ? JSON.parse(fs.readFileSync(cfgFile, 'utf8')) : {}
const rx = (s) => new RegExp('^' + s + '$')
const redirects = (cfg.redirects ?? []).map((r) => ({ ...r, re: rx(r.source) }))
const rewrites = (cfg.rewrites ?? []).map((r) => ({ ...r, re: rx(r.source) }))
const headers = (cfg.headers ?? []).map((r) => ({ ...r, re: rx(r.source) }))

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json',
}
const COMPRESS = /\.(html|js|css|json|svg|xml|txt|webmanifest)$/
const cache = new Map()

function load(file) {
  const st = fs.statSync(file)
  const key = file + st.mtimeMs
  let e = cache.get(key)
  if (!e) {
    const raw = fs.readFileSync(file)
    e = { raw, etag: '"' + crypto.createHash('sha1').update(raw).digest('hex').slice(0, 16) + '"' }
    if (COMPRESS.test(file)) {
      e.br = zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } })
      e.gz = zlib.gzipSync(raw, { level: 8 })
    }
    cache.set(key, e)
  }
  return e
}

const fileFor = (p) => {
  const f = path.join(root, decodeURIComponent(p))
  if (!f.startsWith(path.resolve(root))) return null
  return fs.existsSync(f) && fs.statSync(f).isFile() ? f : null
}

http
  .createServer((req, res) => {
    const u = new URL(req.url, 'http://x')
    let p = u.pathname
    const red = redirects.find((r) => r.re.test(p))
    if (red) {
      res.writeHead(red.permanent ? 308 : 307, { location: red.destination + u.search })
      return res.end()
    }
    let file = fileFor(p)
    if (!file) {
      const rw = rewrites.find((r) => r.re.test(p))
      if (rw) file = fileFor(rw.destination)
    }
    const h = { 'cache-control': 'public, max-age=0, must-revalidate' }
    for (const r of headers) {
      if (!r.re.test(p)) continue
      if (r.has && !r.has.every((c) => c.type === 'query' && u.searchParams.has(c.key))) continue
      for (const x of r.headers) h[x.key.toLowerCase()] = x.value
    }
    if (!file) {
      res.writeHead(404, { ...h, 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' })
      return res.end('404')
    }
    const e = load(file)
    h['content-type'] = TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream'
    h.etag = e.etag
    if (req.headers['if-none-match'] === e.etag) {
      res.writeHead(304, h)
      return res.end()
    }
    const ae = req.headers['accept-encoding'] ?? ''
    let body = e.raw
    if (e.br && /\bbr\b/.test(ae)) {
      body = e.br
      h['content-encoding'] = 'br'
    } else if (e.gz && /\bgzip\b/.test(ae)) {
      body = e.gz
      h['content-encoding'] = 'gzip'
    }
    if (e.br) h.vary = 'Accept-Encoding'
    h['content-length'] = body.length
    res.writeHead(200, h)
    res.end(body)
  })
  .listen(+portS, '127.0.0.1', () => console.log('serving', root, 'on', portS))
