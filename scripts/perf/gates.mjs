// When is each part of the written page taken over? Polls the page from its first moment and prints the time at
// which each part was measured (data-on) and the times of the first paint and of the hero's entrance.
// usage: node gates.mjs <url> [mobile|desktop] [rate=1]
import { launch, sleep, CHROME } from './cdp.mjs'
const [url, form = 'mobile', rateS = '1'] = process.argv.slice(2)
const mobile = form === 'mobile'
const b = await launch({ exe: CHROME, width: mobile ? 412 : 1350, height: mobile ? 823 : 940 })
const { send, evaluate } = b
await send('Emulation.setDeviceMetricsOverride', { width: mobile ? 412 : 1350, height: mobile ? 823 : 940, deviceScaleFactor: 1, mobile })
await send('Emulation.setCPUThrottlingRate', { rate: +rateS })
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `
  window.__g = { on: {}, ev: [] };
  for (const s of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'scroll', 'hashchange']) addEventListener(s, (e) => __g.ev.push([s, Math.round(performance.now()), e.isTrusted]), { capture: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) __g[e.name] = Math.round(e.startTime) }).observe({ type: 'paint', buffered: true });
  setInterval(() => {
    for (const el of document.querySelectorAll('[data-on]')) { const k = el.id || el.tagName.toLowerCase(); if (!(k in __g.on)) __g.on[k] = Math.round(performance.now()) }
    const lead = document.querySelector('#top p.mt-7');
    if (lead && !__g.leadStarts && +getComputedStyle(lead).opacity > 0.02) __g.leadStarts = Math.round(performance.now());
    if (!__g.defer && document.documentElement.hasAttribute('data-defer')) __g.defer = true;
    if (!__g.mapCode && performance.getEntriesByType('resource').some((r) => /ItiFootprint/.test(r.name))) __g.mapCode = Math.round(performance.now());
  }, 20);`,
})
await send('Page.navigate', { url })
await sleep(6500)
console.log(JSON.stringify(await evaluate('return window.__g')))
b.close()
process.exit(0)
