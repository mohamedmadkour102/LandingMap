/**
 * What is the first-screen JavaScript made of? Reads an UNMINIFIED build (the bundler marks where every source file
 * begins and ends) and adds up, per package, the code that ends up in the files the main page loads at start.
 * Sizes are of unminified code, so they are larger than what ships; the shares are what matters, and each share is
 * also given as an estimate of shipped Brotli bytes (the chunk's real compressed size split in the same proportion).
 *
 *   ITI_PRERENDER=0 npx vite build --outDir <dir> --minify false
 *   node scripts/perf/bundle-parts.mjs <dir> <minified dist>
 */
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const [dir, shipped] = process.argv.slice(2)
const br = (b) => zlib.brotliCompressSync(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }).length
const entryOf = (d) => fs.readFileSync(path.join(d, 'index.html'), 'utf8').match(/src="\/assets\/([^"]+\.js)"/)[1]
const graph = (d) => {
  const seen = new Set()
  const walk = (f) => {
    if (seen.has(f)) return
    seen.add(f)
    for (const m of fs.readFileSync(path.join(d, 'assets', f), 'utf8').matchAll(/from\s*["']\.\/([^"']+\.js)["']|import\s*["']\.\/([^"']+\.js)["']/g)) walk(m[1] ?? m[2])
  }
  walk(entryOf(d))
  return [...seen]
}
const pkgOf = (file) => {
  const m = file.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/)
  if (m) return m[1]
  if (/src\/versions\/iti\/content\.ts/.test(file)) return '(site) content.ts — all copy, three languages, map data'
  if (/src\/versions\/iti\/.*\.json/.test(file)) return '(site) data files'
  if (/src\/versions\/iti\//.test(file)) return '(site) sections and components'
  return '(site) app shell and shared'
}
const parts = new Map()
let total = 0
for (const f of graph(dir)) {
  const s = fs.readFileSync(path.join(dir, 'assets', f), 'utf8')
  const re = /\/\/#region ([^\n]+)\n([\s\S]*?)\/\/#endregion/g
  let m
  let covered = 0
  while ((m = re.exec(s))) {
    const k = pkgOf(m[1].trim())
    parts.set(k, (parts.get(k) ?? 0) + m[2].length)
    covered += m[2].length
    total += m[2].length
  }
  if (covered < s.length * 0.5) console.log(`(note: only ${Math.round((covered / s.length) * 100)}% of ${f} is marked by region)`)
}
const shippedFiles = graph(shipped)
const shippedRaw = shippedFiles.reduce((n, f) => n + fs.statSync(path.join(shipped, 'assets', f)).size, 0)
const shippedBr = shippedFiles.reduce((n, f) => n + br(fs.readFileSync(path.join(shipped, 'assets', f))), 0)
console.log(`first-screen JavaScript as shipped: ${shippedFiles.length} files, ${(shippedRaw / 1024).toFixed(1)} kB minified, ${(shippedBr / 1024).toFixed(1)} kB Brotli`)
console.log('share of the code, by origin (estimated Brotli kB in brackets):')
for (const [k, v] of [...parts.entries()].sort((a, c) => c[1] - a[1])) console.log(`  ${((v / total) * 100).toFixed(1).padStart(5)}%  (${((v / total) * shippedBr / 1024).toFixed(1).padStart(5)} kB)  ${k}`)
