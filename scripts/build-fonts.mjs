/**
 * Self-hosts the site's three type families.
 *
 *   node scripts/build-fonts.mjs
 *
 * Asks Google Fonts for exactly the stylesheet the page used to link (same families, weights and `display=swap`),
 * downloads every WOFF2 file it names into public/fonts, and writes src/fonts.css: the same @font-face rules, word for
 * word (family, weight, style, unicode-range), pointing at the local copies. Nothing about how the type renders
 * changes; the files simply come from the site's own host, on the connection that is already open.
 *
 * File names carry the family's version at Google (figtree-v9-latin.woff2), so a file never changes under its name
 * and can be cached for good. Run again to pick up a new version; the old files can then be deleted.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(ROOT, 'public/fonts')
const CSS = path.join(ROOT, 'src/fonts.css')
// the families and weights of the ITI page (index.html linked these until 2026-12-01)
const QUERY = 'family=Figtree:wght@400;500;600;700&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Schibsted+Grotesk:wght@600;700;800&display=swap'
// a current browser's name, so the answer is WOFF2 split by unicode-range — what every visitor's browser is sent
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'

const css = await (await fetch(`https://fonts.googleapis.com/css2?${QUERY}`, { headers: { 'user-agent': UA } })).text()
fs.mkdirSync(OUT, { recursive: true })

const names = new Map()
let out = ''
let bytes = 0
for (const m of css.matchAll(/\/\* ([a-z-]+) \*\/\s*(@font-face \{[^}]+\})/g)) {
  const [, subset, rule] = m
  const family = rule.match(/font-family: '([^']+)'/)[1]
  const weight = rule.match(/font-weight: (\d+)/)[1]
  const url = rule.match(/url\((https:\/\/fonts\.gstatic\.com\/s\/[^)]+\.woff2)\)/)[1]
  const version = url.match(/\/(v\d+)\//)[1]
  if (!names.has(url)) {
    // one file serves every weight of a variable family; a static family has a file per weight
    const shared = [...css.matchAll(new RegExp(url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'))].length > 1
    const name = `${family.toLowerCase().replace(/\s+/g, '-')}-${version}-${subset}${shared ? '' : `-${weight}`}.woff2`
    const file = path.join(OUT, name)
    if (!fs.existsSync(file)) fs.writeFileSync(file, Buffer.from(await (await fetch(url)).arrayBuffer()))
    bytes += fs.statSync(file).size
    names.set(url, name)
  }
  out += `/* ${subset} */\n${rule.replace(url, `/fonts/${names.get(url)}`)}\n`
}

fs.writeFileSync(
  CSS,
  `/* Written by scripts/build-fonts.mjs — the @font-face rules Google Fonts serves for these families, with the files\n   kept on this site's own host (public/fonts). Do not edit by hand. */\n${out}`,
)
console.log(`${names.size} files, ${(bytes / 1024).toFixed(0)} kB → public/fonts; ${[...out.matchAll(/@font-face/g)].length} rules → src/fonts.css`)
