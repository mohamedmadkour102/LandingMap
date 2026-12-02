// Lab profile of one page load: paints, LCP element, layout shifts, long tasks, requests, and where the CPU went.
// usage: node prof.mjs <label> <url> [mobile|desktop] [cold|warm] [cpuprofile]
import fs from 'node:fs'
import path from 'node:path'
import { launch, sleep, CHROME } from './cdp.mjs'

const [label, url, form = 'mobile', cacheMode = 'cold', wantProfile] = process.argv.slice(2)
const mobile = form === 'mobile'
const b = await launch({ exe: CHROME, width: mobile ? 412 : 1350, height: mobile ? 823 : 940 })
const { send, on, evaluate } = b
await send('Emulation.setDeviceMetricsOverride', { width: mobile ? 412 : 1350, height: mobile ? 823 : 940, deviceScaleFactor: mobile ? 1.75 : 1, mobile })
if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true })

const reqs = new Map()
on('Network.requestWillBeSent', (p) => reqs.set(p.requestId, { url: p.request.url, t0: p.timestamp, type: p.type, prio: p.request.initialPriority }))
on('Network.responseReceived', (p) => {
  const r = reqs.get(p.requestId)
  if (r) Object.assign(r, { status: p.response.status, cached: p.response.fromDiskCache || p.response.fromPrefetchCache, cc: p.response.headers['cache-control'] ?? p.response.headers['Cache-Control'] })
})
on('Network.loadingFinished', (p) => {
  const r = reqs.get(p.requestId)
  if (r) Object.assign(r, { t1: p.timestamp, bytes: p.encodedDataLength })
})
const consoleMsgs = []
on('Runtime.consoleAPICalled', (p) => p.type === 'error' && consoleMsgs.push(p.args.map((a) => a.value ?? a.description).join(' ').slice(0, 200)))
on('Runtime.exceptionThrown', (p) => consoleMsgs.push('EXC ' + (p.exceptionDetails.exception?.description ?? p.exceptionDetails.text).slice(0, 200)))
on('Log.entryAdded', (p) => p.entry.level === 'error' && consoleMsgs.push('LOG ' + p.entry.text.slice(0, 200) + ' ' + (p.entry.url ?? '')))
await send('Log.enable')

const OBS = `
window.__p = { paints: {}, lcp: null, cls: 0, long: [], shifts: [] };
new PerformanceObserver((l) => { for (const e of l.getEntries()) __p.paints[e.name] = Math.round(e.startTime) }).observe({ type: 'paint', buffered: true });
new PerformanceObserver((l) => { for (const e of l.getEntries()) __p.lcp = { t: Math.round(e.startTime), size: e.size, el: e.element ? e.element.tagName + '.' + String(e.element.className).slice(0, 60) : null, url: (e.url || '').split('/').pop() } }).observe({ type: 'largest-contentful-paint', buffered: true });
new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { __p.cls += e.value; __p.shifts.push([Math.round(e.startTime), +e.value.toFixed(4), (e.sources || []).map((s) => s.node && s.node.nodeType === 1 ? s.node.tagName + '.' + String(s.node.className).slice(0, 40) : '?').join('|')]) } }).observe({ type: 'layout-shift', buffered: true });
new PerformanceObserver((l) => { for (const e of l.getEntries()) __p.long.push([Math.round(e.startTime), Math.round(e.duration)]) }).observe({ type: 'longtask', buffered: true });
`
await send('Page.addScriptToEvaluateOnNewDocument', { source: OBS })

const throttle = async () => {
  await send('Emulation.setCPUThrottlingRate', { rate: mobile ? 4 : 1 })
  // "slow 4G" as Lighthouse applies it for mobile; a fast cable line for desktop
  await send('Network.emulateNetworkConditions', mobile ? { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 } : { offline: false, latency: 40, downloadThroughput: (10 * 1024 * 1024) / 8, uploadThroughput: (5 * 1024 * 1024) / 8 })
}

if (cacheMode === 'warm') {
  // a first, unmeasured visit fills the HTTP cache
  await send('Page.navigate', { url })
  await sleep(9000)
  await send('Page.navigate', { url: 'about:blank' })
  await sleep(500)
  reqs.clear()
}
await throttle()
if (wantProfile) {
  await send('Profiler.enable')
  await send('Profiler.setSamplingInterval', { interval: 500 })
  await send('Profiler.start')
}
const started = Date.now()
await send('Page.navigate', { url })
await sleep(mobile ? 16000 : 9000)
const p = await evaluate('return window.__p')
let hot = null
if (wantProfile) {
  const { result } = await send('Profiler.stop')
  const prof = result.profile
  const self = new Map()
  const dt = prof.timeDeltas
  const byId = new Map(prof.nodes.map((n) => [n.id, n]))
  prof.samples.forEach((id, i) => {
    const n = byId.get(id)
    const k = `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber}`
    self.set(k, (self.get(k) ?? 0) + (dt[i] ?? 0) / 1000)
  })
  const byFile = new Map()
  prof.samples.forEach((id, i) => {
    const n = byId.get(id)
    const k = n.callFrame.url.split('/').pop() || n.callFrame.functionName
    byFile.set(k, (byFile.get(k) ?? 0) + (dt[i] ?? 0) / 1000)
  })
  hot = {
    functions: [...self.entries()].sort((a, c) => c[1] - a[1]).slice(0, 28).map(([k, v]) => `${Math.round(v)}ms ${k}`),
    files: [...byFile.entries()].sort((a, c) => c[1] - a[1]).slice(0, 12).map(([k, v]) => `${Math.round(v)}ms ${k}`),
  }
}
const list = [...reqs.values()].filter((r) => !r.url.startsWith('data:'))
const t0 = Math.min(...list.map((r) => r.t0))
const fcp = p.paints['first-contentful-paint'] ?? 0
// total blocking time: the part of every long task beyond 50 ms, from first contentful paint on
const tbt = p.long.filter(([s]) => s >= fcp).reduce((n, [, d]) => n + Math.max(0, d - 50), 0)
const origin = new URL(url).origin
const out = {
  label, url, form, cacheMode,
  fcp, lcp: p.lcp, cls: +p.cls.toFixed(4), tbt, longTasks: p.long.length, longest: Math.max(0, ...p.long.map((l) => l[1])),
  requests: list.length,
  transferKB: Math.round(list.reduce((n, r) => n + (r.bytes ?? 0), 0) / 1024),
  fromCache: list.filter((r) => r.cached).length,
  thirdParty: list.filter((r) => !r.url.startsWith(origin)).length,
  byType: Object.fromEntries(['Document', 'Script', 'Stylesheet', 'Font', 'Image', 'Fetch', 'Other'].map((t) => [t, [list.filter((r) => r.type === t).length, Math.round(list.filter((r) => r.type === t).reduce((n, r) => n + (r.bytes ?? 0), 0) / 1024)]])),
  errors: consoleMsgs,
  failed: list.filter((r) => r.status >= 400).map((r) => r.url),
  shifts: p.shifts.slice(0, 8),
  long: p.long,
  waterfall: list.map((r) => `${String(Math.round((r.t0 - t0) * 1000)).padStart(6)} ${String(Math.round(((r.t1 ?? r.t0) - t0) * 1000)).padStart(6)} ${String(Math.round((r.bytes ?? 0) / 1024)).padStart(5)}k ${(r.prio ?? '').padEnd(8)} ${r.cached ? 'CACHE ' : ''}${r.url.replace(origin, '').slice(0, 90)}`),
  hot,
}
const dir = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'prof-out')
fs.mkdirSync(dir, { recursive: true })
fs.writeFileSync(path.join(dir, `${label}.json`), JSON.stringify(out, null, 2))
// the summary goes to the console; the waterfall, the long tasks and the hot functions are in the file
const head = Object.fromEntries(Object.entries(out).filter(([k]) => k !== 'waterfall' && k !== 'long' && k !== 'hot'))
console.log(JSON.stringify(head))
void started
b.close()
process.exit(0)
