// A filmstrip of the load: what is on screen at fixed moments, plus when the page's own milestones happened.
// usage: node filmstrip.mjs <url> <outDir> [desktop|mobile] [rate=1] [times=300,600,…]
import fs from 'node:fs'
import path from 'node:path'
import { launch, sleep, CHROME } from './cdp.mjs'
const [url, outDir, form = 'desktop', rateS = '1', timesS = '300,600,900,1200,1600,2000,2500,3000,3600,4500'] = process.argv.slice(2)
const mobile = form === 'mobile'
const W = mobile ? 412 : 1350
const H = mobile ? 823 : 940
fs.mkdirSync(outDir, { recursive: true })
const b = await launch({ exe: CHROME, width: W, height: H })
const { send, evaluate } = b
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile })
await send('Emulation.setCPUThrottlingRate', { rate: +rateS })
await send('Network.emulateNetworkConditions', mobile ? { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 } : { offline: false, latency: 40, downloadThroughput: (10 * 1024 * 1024) / 8, uploadThroughput: (5 * 1024 * 1024) / 8 })
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `
  window.__m = {};
  new PerformanceObserver((l) => { for (const e of l.getEntries()) __m[e.name] = Math.round(e.startTime) }).observe({ type: 'paint', buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) __m.lcp = Math.round(e.startTime) }).observe({ type: 'largest-contentful-paint', buffered: true });
  (function watch() {
    const h1 = document.querySelector('#top h1');
    if (h1 && !__m.heroInDom) __m.heroInDom = Math.round(performance.now());
    const lead = document.querySelector('#top p.mt-7');
    if (lead && !__m.leadVisible && +getComputedStyle(lead).opacity > 0.02) __m.leadVisible = Math.round(performance.now());
    const photo = document.querySelector('#top > div > div');
    if (photo && !__m.photoVisible && +getComputedStyle(photo).opacity > 0.02) __m.photoVisible = Math.round(performance.now());
    if (!__m.leadVisible || !__m.photoVisible) requestAnimationFrame(watch);
  })();
  addEventListener('DOMContentLoaded', () => (__m.dcl = Math.round(performance.now())));
  addEventListener('load', () => (__m.load = Math.round(performance.now())));`,
})
const t0 = Date.now()
await send('Page.navigate', { url })
for (const t of timesS.split(',').map(Number)) {
  await sleep(Math.max(0, t - (Date.now() - t0)))
  const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 60 })
  fs.writeFileSync(path.join(outDir, `t${String(t).padStart(5, '0')}.jpg`), Buffer.from(r.result.data, 'base64'))
}
const m = await evaluate(`return Object.assign({}, window.__m, { res: performance.getEntriesByType('resource').filter((r) => /\\.js|\\.css|woff2|hero/.test(r.name)).map((r) => r.name.split('/').pop().split('?')[0].slice(0, 28) + ' ' + Math.round(r.startTime) + '→' + Math.round(r.responseEnd)) })`)
console.log(JSON.stringify(m))
b.close()
process.exit(0)
