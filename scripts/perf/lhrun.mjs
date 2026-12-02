// Runs Lighthouse several times per page and form factor and prints the median of each number.
// usage: node lhrun.mjs <label> <origin> <runs> [paths=/en,/ar] [forms=mobile,desktop]
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
const [label, origin, runsS, pathsS = '/en,/ar', formsS = 'mobile,desktop'] = process.argv.slice(2)
const runs = +runsS
const out = path.join(here, 'lh-out', label)
fs.mkdirSync(out, { recursive: true })
const cli = path.join(here, 'lh', 'node_modules', 'lighthouse', 'cli', 'index.js')
const CHROME = 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
const med = (a) => {
  const s = [...a].sort((x, y) => x - y)
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2
}
const summary = {}
for (const p of pathsS.split(',')) {
  for (const form of formsS.split(',')) {
    const rows = []
    for (let i = 1; i <= runs; i++) {
      const file = path.join(out, `${p.replace(/\W+/g, '_')}-${form}-${i}.json`)
      const args = [cli, origin + p, '--output=json', `--output-path=${file}`, '--quiet', '--chrome-flags=--headless=new --no-first-run', '--only-categories=performance,accessibility,best-practices,seo']
      if (form === 'desktop') args.push('--preset=desktop')
      try {
        execFileSync(process.execPath, args, { env: { ...process.env, CHROME_PATH: CHROME }, stdio: ['ignore', 'ignore', 'ignore'], timeout: 180000 })
      } catch (e) {
        console.log('run failed', p, form, i, String(e).slice(0, 120))
        continue
      }
      const j = JSON.parse(fs.readFileSync(file, 'utf8'))
      const a = j.audits
      rows.push({
        perf: Math.round(j.categories.performance.score * 100),
        a11y: Math.round(j.categories.accessibility.score * 100),
        bp: Math.round(j.categories['best-practices'].score * 100),
        seo: Math.round(j.categories.seo.score * 100),
        fcp: Math.round(a['first-contentful-paint'].numericValue),
        lcp: Math.round(a['largest-contentful-paint'].numericValue),
        tbt: Math.round(a['total-blocking-time'].numericValue),
        cls: +a['cumulative-layout-shift'].numericValue.toFixed(4),
        si: Math.round(a['speed-index'].numericValue),
        bytes: Math.round(a['total-byte-weight'].numericValue / 1024),
        reqs: a['network-requests'].details.items.length,
      })
    }
    if (!rows.length) continue
    const m = Object.fromEntries(Object.keys(rows[0]).map((k) => [k, med(rows.map((r) => r[k]))]))
    summary[`${p} ${form}`] = { median: m, runs: rows.map((r) => r.perf) }
    console.log(`${label} ${p} ${form}:`, JSON.stringify(m), 'perf runs', rows.map((r) => r.perf).join('/'))
  }
}
fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(summary, null, 2))
