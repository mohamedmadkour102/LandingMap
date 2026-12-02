// Records the hero's entrance — opacity and position of its parts, frame by frame from the moment it exists — so the
// animation's timing can be compared between two builds.
// usage: node anim.mjs <url> <out.json>
import fs from 'node:fs'
import { launch, sleep, CHROME } from './cdp.mjs'
const [url, out] = process.argv.slice(2)
const b = await launch({ exe: CHROME, width: 1440, height: 900 })
const { send, evaluate } = b
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `
  window.__a = [];
  (function watch() {
    const h1 = document.querySelector('#top h1');
    if (!h1) return requestAnimationFrame(watch);
    const t0 = performance.now();
    const hero = document.getElementById('top');
    const photo = hero.querySelector(':scope > div > div');
    const eyebrow = hero.querySelector('p.iti-eyebrow');
    const lead = hero.querySelector('p.mt-7');
    const cta = hero.querySelector('div.mt-10');
    const words = [...h1.querySelectorAll('span.inline-block:not(.overflow-hidden)')];
    const m = (el) => { const t = getComputedStyle(el).transform; return t === 'none' ? [1, 0] : [+(+t.split(',')[0].replace('matrix(', '')).toFixed(3), +(+t.split(',')[5].replace(')', '')).toFixed(1)] };
    const tick = () => {
      const t = performance.now() - t0;
      __a.push([Math.round(t), +(+getComputedStyle(photo).opacity).toFixed(3), m(photo)[0], +(+getComputedStyle(eyebrow).opacity).toFixed(3), +(+getComputedStyle(lead).opacity).toFixed(3), m(lead)[1], +(+getComputedStyle(cta).opacity).toFixed(3), m(words[0])[1], m(words[words.length - 1])[1]]);
      if (t < 3200) requestAnimationFrame(tick);
    };
    tick();
  })();`,
})
await send('Page.navigate', { url })
await sleep(5500)
const a = await evaluate('return window.__a')
fs.writeFileSync(out, JSON.stringify(a))
// the value of every track on a 100 ms grid (nearest frame)
const at = (t) => a.reduce((best, r) => (Math.abs(r[0] - t) < Math.abs(best[0] - t) ? r : best), a[0])
console.log('frames', a.length, 'in', a.at(-1)[0], 'ms')
console.log('t(ms)  photoOpacity photoScale eyebrow lead leadY cta word1Y lastWordY')
for (let t = 0; t <= 3000; t += 250) console.log(String(t).padStart(5), at(t).slice(1).map((v) => String(v).padStart(7)).join(' '))
b.close()
process.exit(0)
