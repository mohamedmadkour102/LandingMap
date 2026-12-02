/**
 * Are the hero's new in-between sizes at least as faithful as what a phone was shown before?
 *
 * For a screen that needs W pixels, the phone used to download the next size up and scale it down itself; now it
 * gets a file made at W. Both are compared with the original photograph scaled to W (the best a W-pixel screen could
 * possibly show): PSNR in dB, higher is closer. Also prints the bytes each way.
 *
 *   node scripts/perf/variant-check.mjs      (from the project folder; needs the client's photo pack)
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
  return se === 0 ? Infinity : 10 * Math.log10(255 ** 2 / (se / a.length))
}
console.log('photo            width | new file: kB, PSNR | before (next size up, scaled by the phone): kB, PSNR')
for (const key of ['hero', 'sesco-houston', 'amreyah-aerial', 'sesco-tampa', 'cleopatra', 'bmic']) {
  const src = sourceOf(key)
  if (!src || !fs.existsSync(src)) {
    console.log(key, 'source not found')
    continue
  }
  for (const [w, up] of [[720, 960], [1280, 1600]]) {
    const file = `public/iti/img/${key}-${w}.avif`
    const bigger = `public/iti/img/${key}-${up}.avif`
    if (!fs.existsSync(file) || !fs.existsSync(bigger)) continue
    const ref = await rgb(sharp(src, { limitInputPixels: false }).rotate().resize({ width: w }))
    const now = await rgb(sharp(file).resize({ width: ref.info.width, height: ref.info.height, fit: 'fill' }))
    const before = await rgb(sharp(bigger).resize({ width: ref.info.width, height: ref.info.height, fit: 'fill' }))
    console.log(`${key.padEnd(16)} ${String(w).padStart(5)} | ${(fs.statSync(file).size / 1024).toFixed(0).padStart(4)} kB ${psnr(ref.data, now.data).toFixed(1)} dB | ${(fs.statSync(bigger).size / 1024).toFixed(0).padStart(4)} kB ${psnr(ref.data, before.data).toFixed(1)} dB`)
  }
}
