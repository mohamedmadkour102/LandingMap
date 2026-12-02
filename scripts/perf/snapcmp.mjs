// Compares two snapshot sets made by snap.mjs.
// usage (from the project dir, so sharp resolves): node snapcmp.mjs <labelA> <labelB>
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(path.join(process.cwd(), 'x.js'))
const sharp = require('sharp')

const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
const [A, B] = process.argv.slice(2)
const dirA = path.join(here, 'snap-out', A)
const dirB = path.join(here, 'snap-out', B)
const report = []
for (const c of fs.readdirSync(dirA)) {
  if (!fs.existsSync(path.join(dirB, c))) {
    console.log(c, 'missing in', B)
    continue
  }
  const a = JSON.parse(fs.readFileSync(path.join(dirA, c, 'dom.json'), 'utf8'))
  const b = JSON.parse(fs.readFileSync(path.join(dirB, c, 'dom.json'), 'utf8'))
  const row = { case: c, title: a.title === b.title, lang: a.lang === b.lang && a.dir === b.dir, height: [a.height, b.height], overflowX: [a.overflowX, b.overflowX] }
  row.textSame = a.text.length === b.text.length && a.text.every((t, i) => t.id === b.text[i].id && t.text === b.text[i].text)
  if (!row.textSame) row.textDiff = a.text.filter((t, i) => !b.text[i] || t.text !== b.text[i].text).map((t) => t.id)
  row.elements = [a.layout.length, b.layout.length]
  const diffs = []
  for (let i = 0; i < Math.max(a.layout.length, b.layout.length); i++) if (a.layout[i] !== b.layout[i]) diffs.push(i)
  row.layoutDiffs = diffs.length
  if (diffs.length) row.firstLayoutDiffs = diffs.slice(0, 4).map((i) => [a.layout[i], b.layout[i]])
  row.images = [a.images.length, b.images.length]
  const strip = (s) => s.replace(/\?v=[0-9a-f]+/g, '')
  row.imageDiffs = a.images.filter((x, i) => strip(x) !== strip(b.images[i] ?? '')).length + Math.max(0, b.images.length - a.images.length)
  if (row.imageDiffs) row.firstImageDiffs = a.images.map((x, i) => [x, b.images[i]]).filter(([x, y]) => strip(x) !== strip(y ?? '')).slice(0, 3)
  row.sections = JSON.stringify(a.sections) === JSON.stringify(b.sections)
  row.fonts = JSON.stringify(a.fonts) === JSON.stringify(b.fonts) ? 'same' : [a.fonts, b.fonts]
  row.shots = {}
  for (const f of fs.readdirSync(path.join(dirA, c)).filter((x) => x.endsWith('.png'))) {
    const fb = path.join(dirB, c, f)
    if (!fs.existsSync(fb)) {
      row.shots[f] = 'missing'
      continue
    }
    const ia = await sharp(path.join(dirA, c, f)).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    const ib = await sharp(fb).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    if (ia.info.width !== ib.info.width || ia.info.height !== ib.info.height) {
      row.shots[f] = `size ${ia.info.width}x${ia.info.height} vs ${ib.info.width}x${ib.info.height}`
      continue
    }
    let sum = 0
    let over = 0
    const n = ia.data.length / 3
    for (let i = 0; i < ia.data.length; i += 3) {
      const d = Math.max(Math.abs(ia.data[i] - ib.data[i]), Math.abs(ia.data[i + 1] - ib.data[i + 1]), Math.abs(ia.data[i + 2] - ib.data[i + 2]))
      sum += d
      if (d > 16) over++
    }
    row.shots[f] = `${(sum / n).toFixed(2)} / ${((over / n) * 100).toFixed(2)}%`
  }
  report.push(row)
  const { shots, ...head } = row
  console.log(JSON.stringify(head))
  console.log('   shots (mean diff 0-255 / % pixels off by >16):', Object.entries(shots).map(([k, v]) => `${k.replace('.png', '')}=${v}`).join('  '))
}
fs.writeFileSync(path.join(here, `cmp-${A}-vs-${B}.json`), JSON.stringify(report, null, 1))
