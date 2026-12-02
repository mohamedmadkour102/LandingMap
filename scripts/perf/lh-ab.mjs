// Lighthouse for two builds in turn (A, B, A, B, …), so both are measured under the same conditions on a machine
// that is doing other things; prints the median of every number and each run's Performance score.
// usage: node lh-ab.mjs <label> <originA> <originB> <rounds> [paths=/en,/ar] [forms=mobile,desktop]
// Expects Lighthouse in ./lh (npm install lighthouse); it is not a project dependency.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
const [label, A, B, roundsS, pathsS = '/en,/ar', formsS = 'mobile,desktop'] = process.argv.slice(2)
const lhDir = [path.join(here, 'lh'), path.join(process.env.LH_DIR ?? '', '')].find((d) => d && fs.existsSync(path.join(d, 'node_modules', 'lighthouse')))
if (!lhDir) throw new Error('Lighthouse not found: install it in scripts/perf/lh or set LH_DIR')
const cli = path.join(lhDir, 'node_modules', 'lighthouse', 'cli', 'index.js')
const out = path.join(process.env.LH_OUT ?? here, 'lh-out', label)
fs.mkdirSync(out, { recursive: true })
const CHROME = 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
const med = (a) => {
  const s = [...a].sort((x, y) => x - y)
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2
}
const summary = {}
for (const p of pathsS.split(',')) {
  for (const form of formsS.split(',')) {
    const rows = { A: [], B: [] }
    for (let i = 1; i <= +roundsS; i++) {
      for (const [k, origin] of [['A', A], ['B', B]]) {
        const file = path.join(out, `${k}${p.replace(/\W+/g, '_')}-${form}-${i}.json`)
        const args = [cli, origin + p, '--output=json', `--output-path=${file}`, '--quiet', '--chrome-flags=--headless=new --no-first-run', '--only-categories=performance,accessibility,best-practices,seo']
        if (form === 'desktop') args.push('--preset=desktop')
        try {
          execFileSync(process.execPath, args, { env: { ...process.env, CHROME_PATH: CHROME }, stdio: ['ignore', 'ignore', 'ignore'], timeout: 180000 })
          const j = JSON.parse(fs.readFileSync(file, 'utf8'))
          const a = j.audits
          rows[k].push({
            perf: Math.round(j.categories.performance.score * 100), a11y: Math.round(j.categories.accessibility.score * 100), bp: Math.round(j.categories['best-practices'].score * 100), seo: Math.round(j.categories.seo.score * 100),
            fcp: Math.round(a['first-contentful-paint'].numericValue), lcp: Math.round(a['largest-contentful-paint'].numericValue), tbt: Math.round(a['total-blocking-time'].numericValue),
            cls: +a['cumulative-layout-shift'].numericValue.toFixed(4), si: Math.round(a['speed-index'].numericValue), bytes: Math.round(a['total-byte-weight'].numericValue / 1024), reqs: a['network-requests'].details.items.length,
          })
        } catch (e) {
          console.log('run failed', k, p, form, i, String(e).slice(0, 100))
        }
      }
    }
    for (const k of ['A', 'B']) {
      if (!rows[k].length) continue
      const m = Object.fromEntries(Object.keys(rows[k][0]).map((f) => [f, med(rows[k].map((r) => r[f]))]))
      summary[`${k} ${p} ${form}`] = { median: m, runs: rows[k].map((r) => r.perf) }
      console.log(`${k} ${p} ${form}:`, JSON.stringify(m), 'perf runs', rows[k].map((r) => r.perf).join('/'))
    }
  }
}
fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(summary, null, 2))
