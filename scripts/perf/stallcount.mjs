// How often, and for how long, does the main thread block in a task with nothing attributable inside (the
// compositor being torn down or waited on)? Loads the page N times and lists the longest such task of each run.
// usage: node stallcount.mjs <url> [runs=8] [mobile|desktop]
import { launch, sleep, CHROME } from './cdp.mjs'
const [url, runsS = '8', form = 'mobile'] = process.argv.slice(2)
const mobile = form === 'mobile'
const worst = []
for (let i = 0; i < +runsS; i++) {
  const b = await launch({ exe: CHROME, width: mobile ? 412 : 1350, height: mobile ? 823 : 940 })
  const { send, on } = b
  await send('Emulation.setDeviceMetricsOverride', { width: mobile ? 412 : 1350, height: mobile ? 823 : 940, deviceScaleFactor: mobile ? 1.75 : 1, mobile })
  const events = []
  on('Tracing.dataCollected', (p) => events.push(...p.value))
  const done = new Promise((r) => on('Tracing.tracingComplete', r))
  await send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['toplevel', 'cc', 'devtools.timeline', 'loading'] } })
  await send('Page.navigate', { url })
  await sleep(4500)
  await send('Tracing.end')
  await done
  const stop = events.filter((e) => e.ph === 'X' && (e.name === 'ProxyMain::Stop' || e.name === 'LayerTreeHost::~LayerTreeHost'))
  const nav = events.find((e) => e.name === 'navigationStart' && e.args?.data?.documentLoaderURL?.startsWith('http'))
  const fcp = events.find((e) => e.name === 'firstContentfulPaint' && nav && e.ts >= nav.ts)
  const w = stop.sort((a, c) => c.dur - a.dur)[0]
  worst.push(w ? Math.round(w.dur / 1000) : 0)
  console.log(`run ${i + 1}: compositor stop ${w ? Math.round(w.dur / 1000) + ' ms at ' + (nav ? Math.round((w.ts - nav.ts) / 1000) : '?') + ' ms' : 'none'}   first paint ${fcp && nav ? Math.round((fcp.ts - nav.ts) / 1000) : '—'} ms`)
  b.close()
  await sleep(300)
}
console.log(`stalls over 100 ms: ${worst.filter((x) => x > 100).length} of ${worst.length}; worst ${Math.max(...worst)} ms`)
process.exit(0)
