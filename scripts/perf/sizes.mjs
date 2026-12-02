// Compares what the main page downloads at start in two builds: raw and brotli sizes of the JS and CSS it needs.
// usage: node sizes.mjs <baseDist> <optDist>
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
const br = (b) => zlib.brotliCompressSync(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }).length
const gz = (b) => zlib.gzipSync(b, { level: 9 }).length
const k = (n) => (n / 1024).toFixed(1).padStart(7) + ' kB'

function graph(dist, entryHtml, lazyRoot) {
  const html = fs.readFileSync(path.join(dist, entryHtml), 'utf8')
  const entry = html.match(/<script type="module"[^>]*src="\/assets\/([^"]+)"/)[1]
  const css = [...html.matchAll(/<link rel="stylesheet"[^>]*href="\/assets\/([^"]+)"/g)].map((m) => m[1])
  const seen = new Set()
  const walk = (f) => {
    if (seen.has(f)) return
    seen.add(f)
    const s = fs.readFileSync(path.join(dist, 'assets', f), 'utf8')
    for (const m of s.matchAll(/from"\.\/([^"]+\.js)"|import"\.\/([^"]+\.js)"/g)) walk(m[1] ?? m[2])
  }
  walk(entry)
  // the baseline fetched the page itself as a lazy route chunk: it is part of what the first screen needs
  if (lazyRoot) for (const f of fs.readdirSync(path.join(dist, 'assets')).filter((f) => f.startsWith(lazyRoot))) walk(f)
  return { js: [...seen], css }
}
const total = (dist, files) => files.reduce((a, f) => { const b = fs.readFileSync(path.join(dist, 'assets', f)); a.raw += b.length; a.gz += gz(b); a.br += br(b); return a }, { raw: 0, gz: 0, br: 0 })

const [base, opt] = process.argv.slice(2)
const A = graph(base, 'index.html', 'ItiPage-')
const B = graph(opt, 'en.html', null)
for (const [name, dist, g] of [['baseline', base, A], ['optimised', opt, B]]) {
  const js = total(dist, g.js)
  const css = total(dist, g.css)
  console.log(`${name}: first-screen JS ${g.js.length} files  raw ${k(js.raw)}  gzip ${k(js.gz)}  brotli ${k(js.br)}   |  CSS ${g.css.length} file  raw ${k(css.raw)}  gzip ${k(css.gz)}  brotli ${k(css.br)}`)
  console.log('   ' + g.js.map((f) => `${f} ${k(fs.statSync(path.join(dist, 'assets', f)).size).trim()}`).join(', '))
}
for (const [name, dist] of [['baseline', base], ['optimised', opt]]) {
  const f = fs.readdirSync(path.join(dist, 'assets')).find((x) => x.startsWith('ItiFootprint-'))
  const b = fs.readFileSync(path.join(dist, 'assets', f))
  console.log(`${name}: map chunk ${f} raw ${k(b.length)} brotli ${k(br(b))}`)
}
const du = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? du(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0)
console.log(`whole build: baseline ${(du(base) / 1048576).toFixed(1)} MB, optimised ${(du(opt) / 1048576).toFixed(1)} MB`)
