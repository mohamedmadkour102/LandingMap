// Records a DevTools timeline trace of a page load and sums main-thread time by kind of work.
// usage: node trace.mjs <url> [mobile|desktop] [rate] [seconds]
import fs from 'node:fs'
import { launch, sleep, CHROME } from './cdp.mjs'
const [url, form = 'mobile', rateS = '4', secS = '12'] = process.argv.slice(2)
const mobile = form === 'mobile'
const b = await launch({ exe: CHROME, width: mobile ? 412 : 1350, height: mobile ? 823 : 940 })
const { send, on } = b
await send('Emulation.setDeviceMetricsOverride', { width: mobile ? 412 : 1350, height: mobile ? 823 : 940, deviceScaleFactor: mobile ? 1.75 : 1, mobile })
await send('Emulation.setCPUThrottlingRate', { rate: +rateS })
const events = []
on('Tracing.dataCollected', (p) => events.push(...p.value))
const done = new Promise((r) => on('Tracing.tracingComplete', r))
await send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'loading', 'blink.user_timing', 'v8.execute'] } })
await send('Page.navigate', { url })
await sleep(+secS * 1000)
await send('Tracing.end')
await done
// the renderer's main thread: the one that ran the most "RunTask"
const byThread = new Map()
for (const e of events) if (e.name === 'RunTask' && e.ph === 'X') byThread.set(`${e.pid}:${e.tid}`, (byThread.get(`${e.pid}:${e.tid}`) ?? 0) + e.dur)
const renderers = new Set(events.filter((e) => e.name === 'thread_name' && e.args?.name === 'CrRendererMain').map((e) => `${e.pid}:${e.tid}`))
const busy = new Map()
for (const e of events) if (e.ph === 'X' && renderers.has(`${e.pid}:${e.tid}`) && (e.name === 'Layout' || e.name === 'FunctionCall' || e.name === 'EvaluateScript')) busy.set(`${e.pid}:${e.tid}`, (busy.get(`${e.pid}:${e.tid}`) ?? 0) + e.dur)
const main = [...busy.entries()].sort((a, c) => c[1] - a[1])[0][0]
const mine = events.filter((e) => `${e.pid}:${e.tid}` === main && e.ph === 'X').sort((a, c) => a.ts - c.ts)
const t0 = mine[0].ts
const KINDS = ['Layout', 'UpdateLayoutTree', 'Paint', 'PrePaint', 'Layerize', 'Commit', 'ParseHTML', 'ParseAuthorStyleSheet', 'EvaluateScript', 'v8.compile', 'FunctionCall', 'MinorGC', 'MajorGC', 'HitTest', 'Decode Image', 'IntersectionObserverController::computeIntersections', 'FireAnimationFrame', 'TimerFire', 'RunMicrotasks', 'EventDispatch', 'Animation', 'UpdateLayer', 'CompositeLayers']
const sum = Object.fromEntries(KINDS.map((k) => [k, { n: 0, ms: 0, max: 0 }]))
for (const e of mine) if (sum[e.name]) { sum[e.name].n++; sum[e.name].ms += e.dur / 1000; sum[e.name].max = Math.max(sum[e.name].max, e.dur / 1000) }
console.log('main-thread work by kind (inclusive ms):')
console.log(Object.entries(sum).filter(([, v]) => v.n).sort((a, c) => c[1].ms - a[1].ms).map(([k, v]) => `  ${k.padEnd(28)} n=${String(v.n).padStart(5)} total=${v.ms.toFixed(0).padStart(6)} max=${v.max.toFixed(0)}`).join('\n'))
const tasks = mine.filter((e) => e.name === 'RunTask' && e.dur > 50000)
console.log('long tasks (start ms, duration ms) and what ran inside:')
for (const t of tasks) {
  const inside = mine.filter((e) => e !== t && e.ts >= t.ts && e.ts + e.dur <= t.ts + t.dur && e.dur > 20000 && e.name !== 'RunTask')
  const top = inside.sort((a, c) => c.dur - a.dur).slice(0, 7).map((e) => `${e.name}${e.args?.data?.url ? '(' + String(e.args.data.url).split('/').pop().slice(0, 28) + ')' : ''}${e.args?.beginData?.dirtyObjects != null ? `[dirty ${e.args.beginData.dirtyObjects}/${e.args.beginData.totalObjects}]` : ''}${e.args?.elementCount != null ? `[${e.args.elementCount} el]` : ''} ${(e.dur / 1000).toFixed(0)}`)
  console.log(`  @${((t.ts - t0) / 1000).toFixed(0)} ${(t.dur / 1000).toFixed(0)}ms :: ${top.join(' | ')}`)
}
// milestones, from the navigation's start
const navStart = events.find((e) => e.name === 'navigationStart' && e.args?.data?.documentLoaderURL?.startsWith('http'))
if (navStart) {
  const at = (e) => ((e.ts - navStart.ts) / 1000).toFixed(0)
  const marks = events.filter((e) => ['firstPaint', 'firstContentfulPaint', 'largestContentfulPaint::Candidate', 'MarkDOMContent', 'MarkLoad'].includes(e.name) && e.ts >= navStart.ts)
  console.log('milestones (ms):', marks.sort((a, c) => a.ts - c.ts).map((e) => `${e.name.replace('largestContentfulPaint::Candidate', 'LCPcandidate')}@${at(e)}`).join('  '))
  const evals = mine.filter((e) => e.name === 'v8.evaluateModule' || e.name === 'EvaluateScript' || e.name === 'ParseHTML' || (e.name === 'Layout' && e.dur > 8000) || (e.name === 'Paint' && e.dur > 8000)).filter((e) => e.ts >= navStart.ts).slice(0, 26)
  console.log('sequence:', evals.map((e) => `${e.name.replace('v8.evaluateModule', 'evalModule')}${e.args?.data?.url ? '(' + String(e.args.data.url).split('/').pop().slice(0, 14) + ')' : ''}@${at(e)}+${(e.dur / 1000).toFixed(0)}`).join('  '))
}
fs.writeFileSync(new URL('./last-trace.json', import.meta.url), JSON.stringify(mine.filter((e) => e.dur > 3000).map((e) => [e.name, Math.round((e.ts - t0) / 1000), Math.round(e.dur / 1000), e.args?.data?.url?.split('/').pop(), e.args?.data?.functionName])))
b.close()
process.exit(0)
