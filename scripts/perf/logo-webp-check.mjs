/**
 * Would storing the company logos as lossless WebP change a single pixel of what the page shows?
 *
 * The grid draws each logo twice: as a CSS mask (only the alpha channel is used, painted in the page's grey) and, on
 * hover, in its own colours over the cell's background. So each PNG is compared with its lossless-WebP re-encoding
 * the way the page uses it: alpha channel against alpha channel, and colour composited over the grid's two
 * backgrounds (Mist and the white hover plate) against the same composite of the WebP.
 *
 *   node scripts/perf/logo-webp-check.mjs      (from the project folder; writes nothing)
 * Compares the original PNGs (assets-src/retired/iti/logos/grid) with the WebP files in public/ that replaced them.
 */
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

// the PNGs the WebP files were made from (kept outside public/), and the WebP files the page now loads
const DIR = 'assets-src/retired/iti/logos/grid'
const LIVE = 'public/iti/logos/grid'
const BACKGROUNDS = { mist: '#e2e7e8', white: '#ffffff', navy: '#053552' }
const raw = (buf) => sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const over = (buf, bg) => sharp(buf).flatten({ background: bg }).raw().toBuffer()
let png = 0
let webp = 0
let allSame = true
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.png'))) {
  const src = fs.readFileSync(path.join(DIR, f))
  const live = path.join(LIVE, f.replace(/\.png$/, '.webp'))
  const w = fs.existsSync(live) ? fs.readFileSync(live) : await sharp(src).webp({ lossless: true, effort: 6, exact: true }).toBuffer()
  const a = await raw(src)
  const b = await raw(w)
  let alphaDiff = 0
  let rgbDiffVisible = 0 // colour differences in pixels that are not fully transparent
  let rgbDiffHidden = 0 // …and in pixels that are (invisible however they are used)
  for (let i = 0; i < a.data.length; i += 4) {
    if (a.data[i + 3] !== b.data[i + 3]) alphaDiff++
    const d = a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2]
    if (d && a.data[i + 3] === 0) rgbDiffHidden++
    else if (d) rgbDiffVisible++
  }
  let composited = 0
  for (const bg of Object.values(BACKGROUNDS)) {
    const ca = await over(src, bg)
    const cb = await over(w, bg)
    for (let i = 0; i < ca.length; i++) if (ca[i] !== cb[i]) composited++
  }
  const meta = await sharp(src).metadata()
  const same = alphaDiff === 0 && rgbDiffVisible === 0 && composited === 0
  allSame &&= same
  png += src.length
  webp += w.length
  console.log(`${same ? 'identical' : 'DIFFERS  '} ${f.padEnd(26)} ${meta.width}×${meta.height} ${meta.paletteBitDepth ? 'palette' : meta.depth} | alpha differs ${alphaDiff} | visible colour differs ${rgbDiffVisible} | under full transparency ${rgbDiffHidden} | composited bytes differing ${composited} | ${src.length} → ${w.length} B`)
}
console.log(`${allSame ? 'ALL IDENTICAL as the page uses them' : 'NOT all identical'}; total ${(png / 1024).toFixed(0)} kB → ${(webp / 1024).toFixed(0)} kB (${((1 - webp / png) * 100).toFixed(0)}% smaller)`)
