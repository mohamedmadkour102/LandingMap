// What is the browser doing during a long task that the timeline cannot attribute? Records a trace with every
// category switched on and prints, for the longest tasks, every nested event by name (deepest and longest first).
// usage: node stall.mjs <url> [mobile|desktop] [seconds=6] [minTaskMs=80]
import { launch, sleep, CHROME } from './cdp.mjs'
const [url, form = 'mobile', secS = '6', minS = '80'] = process.argv.slice(2)
const mobile = form === 'mobile'
const b = await launch({ exe: CHROME, width: mobile ? 412 : 1350, height: mobile ? 823 : 940 })
const { send, on } = b
await send('Emulation.setDeviceMetricsOverride', { width: mobile ? 412 : 1350, height: mobile ? 823 : 940, deviceScaleFactor: mobile ? 1.75 : 1, mobile })
const events = []
on('Tracing.dataCollected', (p) => events.push(...p.value))
const done = new Promise((r) => on('Tracing.tracingComplete', r))
await send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['*', 'disabled-by-default-devtools.timeline'], excludedCategories: ['disabled-by-default-v8.*'] } })
await send('Page.navigate', { url })
await sleep(+secS * 1000)
await send('Tracing.end')
await done
const renderers = new Set(events.filter((e) => e.name === 'thread_name' && e.args?.name === 'CrRendererMain').map((e) => `${e.pid}:${e.tid}`))
const busy = new Map()
for (const e of events) if (e.ph === 'X' && renderers.has(`${e.pid}:${e.tid}`) && (e.name === 'Layout' || e.name === 'FunctionCall')) busy.set(`${e.pid}:${e.tid}`, (busy.get(`${e.pid}:${e.tid}`) ?? 0) + e.dur)
const main = [...busy.entries()].sort((a, c) => c[1] - a[1])[0]?.[0]
const mine = events.filter((e) => `${e.pid}:${e.tid}` === main && e.ph === 'X').sort((a, c) => a.ts - c.ts)
const nav = events.find((e) => e.name === 'navigationStart' && e.args?.data?.documentLoaderURL?.startsWith('http'))
const t0 = nav?.ts ?? mine[0].ts
const tasks = mine.filter((e) => (e.name === 'RunTask' || e.name === 'ThreadControllerImpl::RunTask') && e.dur > +minS * 1000)
console.log('tasks over', minS, 'ms:', tasks.length)
for (const t of tasks.slice(0, 6)) {
  const inside = mine.filter((e) => e !== t && e.ts >= t.ts && e.ts + e.dur <= t.ts + t.dur && e.dur > 3000)
  const byName = new Map()
  for (const e of inside) byName.set(e.name, Math.max(byName.get(e.name) ?? 0, e.dur))
  console.log(`@${((t.ts - t0) / 1000).toFixed(0)} ${(t.dur / 1000).toFixed(0)}ms ::`, [...byName.entries()].sort((a, c) => c[1] - a[1]).slice(0, 14).map(([k, v]) => `${k} ${(v / 1000).toFixed(0)}`).join(' | ') || '(nothing recorded inside)')
}
b.close()
process.exit(0)
