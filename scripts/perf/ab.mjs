// A fair comparison on a machine that is doing other things: runs prof30 for build A and build B in turn
// (A, B, A, B, …) and reports the median of every number for each.
// usage: node ab.mjs <originA> <originB> <path> <walk|early> [rounds=3]
import { execFileSync } from 'node:child_process'
import path from 'node:path'
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
const [A, B, p, mode = 'walk', roundsS = '3'] = process.argv.slice(2)
const med = (a) => {
  const s = a.filter((x) => x != null).sort((x, y) => x - y)
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : Math.round((s[s.length / 2 - 1] + s[s.length / 2]) / 2)) : null
}
const rows = { A: [], B: [] }
for (let i = 0; i < +roundsS; i++) {
  for (const [k, origin] of [['A', A], ['B', B]]) {
    try {
      const out = execFileSync(process.execPath, [path.join(here, 'prof30.mjs'), `ab-${k}-${mode}`, origin + p, mode], { encoding: 'utf8', timeout: 120000 })
      const j = JSON.parse(out.trim().split('\n').pop())
      rows[k].push(
        mode === 'early'
          ? { fcp: j.fcp, keyProcessing: j.keydown?.processing, keyToPaint: j.keydown?.untilNextPaint, longestAfterKey: j.longestTaskAfterKey, blockingAfterKey: j.blockingAfterKey }
          : { fcp: j.fcp, cls: Math.round(j.cls * 10000) / 10000, loadTBT: j.load.tbt, loadLongest: j.load.longest, scrollTBT: j.scroll.tbt, scrollLongest: j.scroll.longest, mapTBT: j.map.tbt, mapFrame: j.map.medianFrame, totalTBT: j.total.tbt, longest: j.total.longest, heapMB: j.heapMB, errors: j.errors.length },
      )
    } catch (e) {
      console.log('run failed', k, String(e).slice(0, 100))
    }
  }
}
for (const k of ['A', 'B']) {
  const r = rows[k]
  if (!r.length) continue
  console.log(`${k} ${k === 'A' ? A : B}${p} (${r.length} runs, median):`, JSON.stringify(Object.fromEntries(Object.keys(r[0]).map((f) => [f, med(r.map((x) => x[f]))]))))
  console.log('   runs:', Object.keys(r[0]).slice(0, 4).map((f) => `${f} ${r.map((x) => x[f]).join('/')}`).join('  '))
}
