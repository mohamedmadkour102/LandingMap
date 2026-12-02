// Element-by-element comparison of two snapshot sets, tolerant of the two things that differ from run to run of the
// very same build: which hero slide happens to be mounted, and the clock in the contact section.
// usage: node snapcmp2.mjs <labelA> <labelB>
import fs from 'node:fs'
import path from 'node:path'

const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
const [A, B] = process.argv.slice(2)
const dirA = path.join(here, 'snap-out', A)
const dirB = path.join(here, 'snap-out', B)
// the hero's slides come and go with the slideshow; pictures are compared separately, as a list of images
const keep = (s) => !/^(PICTURE|SOURCE|IMG)\|/.test(s) && !s.startsWith('DIV|iti-hero-slide') && !s.startsWith('P|iti-photo-caption')
// a definition list rebuilt from plain blocks is the one intended change of tag
const tagless = (s) => s.replace(/^(DL|DT|DD)\|/, 'DIV|')
const strip = (s) => s.replace(/\?v=[0-9a-f]+/g, '').replace(/ \| (lazy|eager)$/, '')
let bad = 0
for (const c of fs.readdirSync(dirA)) {
  if (!fs.existsSync(path.join(dirB, c, 'dom.json'))) continue
  const a = JSON.parse(fs.readFileSync(path.join(dirA, c, 'dom.json'), 'utf8'))
  const b = JSON.parse(fs.readFileSync(path.join(dirB, c, 'dom.json'), 'utf8'))
  const la = a.layout.filter(keep)
  const lb = b.layout.filter(keep)
  let tagOnly = 0
  const real = []
  for (let i = 0; i < Math.max(la.length, lb.length); i++) {
    if (la[i] === lb[i]) continue
    if (la[i] && lb[i] && tagless(la[i]) === tagless(lb[i])) tagOnly++
    else real.push([la[i], lb[i]])
  }
  // text: section by section; the hero's caption follows the slideshow and the map's panel follows the globe
  const textDiff = a.text
    .map((t, i) => ({ id: t.id, a: t.text, b: b.text[i]?.text ?? '' }))
    .filter((t) => t.a !== t.b)
    .map((t) => {
      const wa = t.a.split('\n')
      const wb = t.b.split('\n')
      const onlyA = wa.filter((l) => !wb.includes(l))
      const onlyB = wb.filter((l) => !wa.includes(l))
      return `${t.id}: -[${onlyA.join(' / ').slice(0, 90)}] +[${onlyB.join(' / ').slice(0, 90)}]`
    })
  const ia = [...new Set(a.images.map(strip))].sort()
  const ib = [...new Set(b.images.map(strip))].sort()
  const imgOnlyA = ia.filter((x) => !ib.includes(x))
  const imgOnlyB = ib.filter((x) => !ia.includes(x))
  const sectionsSame = JSON.stringify(a.sections) === JSON.stringify(b.sections)
  const ok = !real.length && sectionsSame && a.height === b.height && a.overflowX === b.overflowX && a.lang === b.lang && a.dir === b.dir && JSON.stringify(a.fonts) === JSON.stringify(b.fonts)
  if (!ok) bad++
  console.log(
    `${ok ? 'OK  ' : 'DIFF'} ${c.padEnd(30)} height ${a.height}/${b.height}  sections ${sectionsSame ? 'same' : 'DIFFER'}  elements compared ${la.length}/${lb.length}  layout+type differences ${real.length}  tag-only (dl→div) ${tagOnly}  fonts ${JSON.stringify(a.fonts) === JSON.stringify(b.fonts) ? 'same' : 'DIFFER'}  title ${a.title === b.title ? 'same' : `"${a.title}" → "${b.title}"`}`,
  )
  for (const r of real.slice(0, 3)) console.log('      ', (r[0] ?? '—').slice(0, 150), '\n    →  ', (r[1] ?? '—').slice(0, 150))
  if (textDiff.length) console.log('     text:', textDiff.join(' ; '))
  if (imgOnlyA.length || imgOnlyB.length) console.log('     images only in A:', imgOnlyA.map((x) => x.split(' | ')[0]).join(', ') || '—', '| only in B:', imgOnlyB.map((x) => x.split(' | ')[0]).join(', ') || '—')
}
console.log(bad ? `${bad} case(s) with differences` : 'all cases: same layout, type, fonts, section positions and page height')
