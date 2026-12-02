// The first 30 seconds of a visit on a slow phone (4× CPU slow-down, 1.6 Mbit/s, 150 ms latency), not just the load:
//   0 – 10 s   the page loads and is left alone
//   10 – 20 s  the visitor scrolls the whole page, top to bottom, in steps
//   20 – 30 s  the visitor rests on the map (its globe turning)
// Reports paints, every long task, total blocking time for each phase, and the frame times while the map turns.
// With "early" as the third argument a key is pressed 300 ms after the first paint instead, and the time the page
// takes to answer it is measured — the case of a visitor who starts moving before the page has finished building.
// usage: node prof30.mjs <label> <url> [walk|early] [mobile|desktop]
import fs from 'node:fs'
import path from 'node:path'
import { launch, sleep, CHROME } from './cdp.mjs'

const [label, url, mode = 'walk', form = 'mobile'] = process.argv.slice(2)
const mobile = form === 'mobile'
const W = mobile ? 412 : 1350
const H = mobile ? 823 : 940
const b = await launch({ exe: CHROME, width: W, height: H })
const { send, on, evaluate } = b
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: mobile ? 1.75 : 1, mobile })
if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true })
const errors = []
on('Runtime.consoleAPICalled', (p) => (p.type === 'error' || p.type === 'warning') && errors.push(p.type + ': ' + p.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300)))
on('Runtime.exceptionThrown', (p) => errors.push('EXC ' + (p.exceptionDetails.exception?.description ?? p.exceptionDetails.text).slice(0, 300)))
const reqs = new Map()
on('Network.requestWillBeSent', (p) => reqs.set(p.requestId, { url: p.request.url, type: p.type }))
on('Network.loadingFinished', (p) => reqs.get(p.requestId) && (reqs.get(p.requestId).bytes = p.encodedDataLength))

await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `
  window.__p = { paints: {}, lcp: null, cls: 0, long: [], events: [], frames: [], shifts: [] };
  new PerformanceObserver((l) => { for (const e of l.getEntries()) __p.paints[e.name] = Math.round(e.startTime) }).observe({ type: 'paint', buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) __p.lcp = { t: Math.round(e.startTime), el: e.element ? e.element.tagName + '.' + String(e.element.className).slice(0, 40) : null } }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { __p.cls += e.value; __p.shifts.push([Math.round(e.startTime), +e.value.toFixed(4)]) } }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) __p.long.push([Math.round(e.startTime), Math.round(e.duration)]) }).observe({ type: 'longtask', buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) __p.events.push([e.name, Math.round(e.startTime), Math.round(e.processingStart - e.startTime), Math.round(e.processingEnd - e.processingStart), Math.round(e.duration)]) }).observe({ type: 'event', durationThreshold: 16, buffered: true });
  `,
})
await send('Emulation.setCPUThrottlingRate', { rate: mobile ? 4 : 1 })
await send('Network.emulateNetworkConditions', mobile ? { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 } : { offline: false, latency: 40, downloadThroughput: (10 * 1024 * 1024) / 8, uploadThroughput: (5 * 1024 * 1024) / 8 })
await send('Page.navigate', { url })

const out = { label, url, mode, form }
if (mode === 'early') {
  // wait for the first paint, then press a key 300 ms later
  let fcp = 0
  for (let i = 0; i < 400 && !fcp; i++) {
    await sleep(50)
    fcp = await evaluate("return window.__p ? (__p.paints['first-contentful-paint'] || 0) : 0").catch(() => 0)
  }
  await sleep(300)
  const before = await evaluate("return { t: Math.round(performance.now()), sections: document.querySelectorAll('.iti-root > main > section, .iti-root > main > #footprint').length, footer: !!document.querySelector('.iti-root > footer'), y: Math.round(scrollY) }")
  const key = { key: 'PageDown', code: 'PageDown', windowsVirtualKeyCode: 34, nativeVirtualKeyCode: 34 }
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...key })
  await send('Input.dispatchKeyEvent', { type: 'keyUp', ...key })
  await sleep(6000)
  const after = await evaluate("return { p: __p, sections: document.querySelectorAll('.iti-root > main > section, .iti-root > main > #footprint').length, footer: !!document.querySelector('.iti-root > footer'), y: Math.round(scrollY) }")
  const p = after.p
  const key1 = p.events.find((e) => e[0] === 'keydown')
  const longAfter = p.long.filter(([s, d]) => s + d > before.t && s < before.t + 3000)
  Object.assign(out, {
    fcp, pressedAt: before.t, sectionsBefore: before.sections, sectionsAfter: after.sections, footerAfter: after.footer, scrolledTo: after.y,
    // from the key going down to the next frame on screen: what the visitor feels
    keydown: key1 ? { inputDelay: key1[2], processing: key1[3], untilNextPaint: key1[4] } : null,
    longestTaskAfterKey: Math.max(0, ...longAfter.map((l) => l[1])),
    blockingAfterKey: longAfter.reduce((n, [, d]) => n + Math.max(0, d - 50), 0),
    errors,
  })
} else {
  await sleep(10000)
  // scroll: twenty steps down the page, half a second apart
  await evaluate(`
    document.documentElement.style.scrollBehavior = 'auto';
    const total = document.documentElement.scrollHeight - innerHeight;
    for (let i = 1; i <= 20; i++) { scrollTo(0, Math.round(total * i / 20)); await new Promise((r) => setTimeout(r, 480)); }
  `)
  // rest on the map and time its frames
  await evaluate(`
    const f = document.getElementById('footprint'); scrollTo(0, f.getBoundingClientRect().top + scrollY);
    await new Promise((r) => setTimeout(r, 1200));
    let last = performance.now(); const t0 = last;
    await new Promise((done) => { const tick = (now) => { __p.frames.push(Math.round((now - last) * 10) / 10); last = now; if (now - t0 < 8500) requestAnimationFrame(tick); else done() }; requestAnimationFrame(tick) });
  `)
  const p = await evaluate('return window.__p')
  const heap = await send('Runtime.getHeapUsage').then((r) => Math.round((r.result?.usedSize ?? 0) / 1048576)).catch(() => null)
  const fcp = p.paints['first-contentful-paint'] ?? 0
  const tbt = (a, z) => p.long.filter(([s]) => s >= a && s < z).reduce((n, [, d]) => n + Math.max(0, d - 50), 0)
  const longest = (a, z) => Math.max(0, ...p.long.filter(([s]) => s >= a && s < z).map((l) => l[1]))
  const fr = p.frames.slice(2).sort((x, y) => x - y)
  const list = [...reqs.values()].filter((r) => !r.url.startsWith('data:'))
  Object.assign(out, {
    fcp, lcp: p.lcp, cls: +p.cls.toFixed(4),
    load: { tbt: tbt(fcp, 10000), longest: longest(0, 10000), longTasks: p.long.filter(([s]) => s < 10000).length },
    scroll: { tbt: tbt(10000, 20500), longest: longest(10000, 20500), longTasks: p.long.filter(([s]) => s >= 10000 && s < 20500).length },
    map: { tbt: tbt(20500, 40000), longest: longest(20500, 40000), frames: fr.length, medianFrame: fr[Math.floor(fr.length / 2)], p95Frame: fr[Math.floor(fr.length * 0.95)], worstFrame: fr.at(-1) },
    total: { tbt: tbt(fcp, 40000), longest: longest(0, 40000), longTasks: p.long.length },
    heapMB: heap, requests: list.length, transferKB: Math.round(list.reduce((n, r) => n + (r.bytes ?? 0), 0) / 1024),
    fontKB: Math.round(list.filter((r) => r.type === 'Font').reduce((n, r) => n + (r.bytes ?? 0), 0) / 1024),
    errors, long: p.long,
  })
}
const dir = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'prof-out')
fs.mkdirSync(dir, { recursive: true })
fs.writeFileSync(path.join(dir, `${label}.json`), JSON.stringify(out, null, 1))
// the summary goes to the console; the list of long tasks is in the file
console.log(JSON.stringify(Object.fromEntries(Object.entries(out).filter(([k]) => k !== 'long'))))
b.close()
process.exit(0)
