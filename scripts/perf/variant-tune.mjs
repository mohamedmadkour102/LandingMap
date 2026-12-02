/**
 * At what quality does an in-between hero size match what a phone was shown before (the next size up, scaled down by
 * the phone) — and is the file then still smaller? Encodes each candidate in memory; writes nothing.
 *
 *   node scripts/perf/variant-tune.mjs      (from the project folder; needs the client's photo pack)
 */
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const script = fs.readFileSync('scripts/build-assets.mjs', 'utf8')
const PACK = path.resolve('Neusoft - ITI Website')
const sourceOf = (key) => {
  const m = script.match(new RegExp(`(?:'${key}'|\\b${key}): \`\\$\\{(PACK|LEGACY)\\}/([^\`]+)\``))
  return m ? path.join(m[1] === 'PACK' ? PACK : path.resolve('assets-src/photos'), m[2]) : null
}
const rgb = (img) => img.removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true })
const psnr = (a, b) => {
  let se = 0
  for (let i = 0; i < a.length; i++) se += (a[i] - b[i]) ** 2
  return 10 * Math.log10(255 ** 2 / (se / a.length))
}
const result = {}
for (const key of ['hero', 'sesco-houston', 'amreyah-aerial', 'sesco-tampa', 'cleopatra', 'bmic']) {
  const src = sourceOf(key)
  for (const [w, up] of [[720, 960], [1280, 1600]]) {
    const bigger = `public/iti/img/${key}-${up}.avif`
    if (!fs.existsSync(bigger)) continue
    const pipe = sharp(src, { limitInputPixels: false }).rotate().resize({ width: w, withoutEnlargement: true })
    const ref = await rgb(pipe.clone())
    const before = await rgb(sharp(bigger).resize({ width: ref.info.width, height: ref.info.height, fit: 'fill' }))
    const target = psnr(ref.data, before.data)
    const beforeBytes = fs.statSync(bigger).size
    let pick = null
    const tried = []
    for (const q of [52, 58, 62, 66, 70, 74, 78, 82]) {
      const buf = await pipe.clone().avif({ quality: q, effort: 5 }).toBuffer()
      const p = psnr(ref.data, (await rgb(sharp(buf))).data)
      tried.push(`q${q}: ${(buf.length / 1024).toFixed(0)}kB ${p.toFixed(1)}dB`)
      if (p >= target) {
        pick = { q, bytes: buf.length, p }
        break
      }
    }
    result[`${key}-${w}`] = pick ? { q: pick.q, saved: Math.round((1 - pick.bytes / beforeBytes) * 100) } : null
    console.log(`${key.padEnd(15)} ${w}: before ${(beforeBytes / 1024).toFixed(0)}kB ${target.toFixed(1)}dB | ${pick ? `matches at q${pick.q}: ${(pick.bytes / 1024).toFixed(0)}kB (${Math.round((1 - pick.bytes / beforeBytes) * 100)}% smaller)` : 'no quality up to 82 matches'} | ${tried.join(', ')}`)
  }
}
