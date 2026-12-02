/**
 * Our Businesses grid — one-colour marks.
 *
 * The grid shows every company logo in one dark grey (the page's text colour) and brings the logo's own colours
 * back for the one in hand. For that each logo needs two files of exactly the same size:
 *   public/iti/logos/grid/<name>.webp        the logo in its own colours, trimmed to its artwork
 *   public/iti/logos/grid/<name>-mono.webp   the same artwork as a mask (white, with alpha), painted by CSS
 * Both are lossless WebP: pixel for pixel what the PNGs were (scripts/perf/logo-webp-check.mjs compares them the
 * way the page uses them — alpha against alpha, colour composited over the grid's backgrounds), a third smaller.
 *
 * The mask is not a flat silhouette. White parts of a logo are knocked out, and lighter
 * colours come out a little lighter than darker ones, so a two-colour mark keeps its drawing in one colour.
 * These are derived from the PNGs we were given; proper one-colour artwork from each company would be better still.
 *
 * Also writes src/versions/iti/logoMarks.json: { name: width / height }, so the grid can size every logo
 * to the same optical weight.
 *
 *   node scripts/build-logo-marks.mjs [--preview=out.jpg]
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SRC = path.join(ROOT, 'public/iti/logos')
const OUT = path.join(SRC, 'grid')
/** grid name → source file (the "-clear" files already have their white background keyed out) */
const LOGOS = {
  amreyah: 'amreyah.png',
  bmic: 'bmic.png',
  'royal-elminya': 'royal-elminya.png',
  cleopatra: 'cleopatra.png',
  cyprometal: 'cyprometal.png',
  ventura: 'ventura.png',
  european: 'european-clear.png',
  sesco: 'sesco-clear.png',
}
const preview = process.argv.find((a) => a.startsWith('--preview='))?.slice(10)

fs.mkdirSync(OUT, { recursive: true })
const aspects = {}
const tiles = []
for (const [name, file] of Object.entries(LOGOS)) {
  // trim to the artwork, so a logo's size in the grid is the size of what is drawn
  const trimmed = await sharp(path.join(SRC, file)).ensureAlpha().trim({ threshold: 8 }).png().toBuffer()
  const { data, info } = await sharp(trimmed).raw().toBuffer({ resolveWithObject: true })
  const n = info.width * info.height
  const lum = new Float32Array(n)
  const keep = new Float32Array(n)
  const lums = []
  for (let i = 0; i < n; i++) {
    const r = data[i * 4]
    const g = data[i * 4 + 1]
    const b = data[i * 4 + 2]
    const a = data[i * 4 + 3] / 255
    // near-white is paper, not ink: it is knocked out
    const ink = Math.max(0, Math.min(1, (245 - Math.min(r, g, b)) / 50))
    lum[i] = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
    keep[i] = a * ink
    if (keep[i] > 0.9) lums.push(lum[i])
  }
  lums.sort((x, y) => x - y)
  const darkest = lums[Math.floor(lums.length * 0.05)] ?? 0
  const mask = Buffer.alloc(n * 4)
  for (let i = 0; i < n; i++) {
    // the logo's darkest colour is full strength; lighter colours step back by up to two fifths
    const tone = 1 - 0.4 * Math.max(0, Math.min(1, (lum[i] - darkest) / Math.max(0.2, 1 - darkest)))
    mask[i * 4] = mask[i * 4 + 1] = mask[i * 4 + 2] = 255
    mask[i * 4 + 3] = Math.round(255 * keep[i] * tone)
  }
  await sharp(trimmed).webp({ lossless: true, effort: 6, exact: true }).toFile(path.join(OUT, `${name}.webp`))
  await sharp(mask, { raw: { width: info.width, height: info.height, channels: 4 } })
    .webp({ lossless: true, effort: 6, exact: true })
    .toFile(path.join(OUT, `${name}-mono.webp`))
  aspects[name] = +(info.width / info.height).toFixed(3)
  console.log(`${name.padEnd(14)} ${info.width}×${info.height}  aspect ${aspects[name]}`)

  if (preview) {
    // the mask painted in the text grey on Mist, as the grid shows it
    const ink = await sharp({ create: { width: info.width, height: info.height, channels: 3, background: '#4a6474' } })
      .joinChannel(await sharp(mask, { raw: { width: info.width, height: info.height, channels: 4 } }).extractChannel(3).raw().toBuffer(), {
        raw: { width: info.width, height: info.height, channels: 1 },
      })
      .png()
      .toBuffer()
    tiles.push(await sharp(ink).resize(280, 130, { fit: 'contain', background: { r: 226, g: 231, b: 232, alpha: 0 } }).png().toBuffer())
  }
}
fs.writeFileSync(path.join(ROOT, 'src/versions/iti/logoMarks.json'), JSON.stringify(aspects, null, 1) + '\n')
console.log('wrote src/versions/iti/logoMarks.json')

if (preview) {
  await sharp({ create: { width: 1200, height: 300, channels: 3, background: '#e2e7e8' } })
    .composite(tiles.map((input, i) => ({ input, left: (i % 4) * 300 + 10, top: Math.floor(i / 4) * 150 + 10 })))
    .jpeg({ quality: 88 })
    .toFile(preview)
  console.log('preview', preview)
}
