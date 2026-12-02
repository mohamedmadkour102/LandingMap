// Regression snapshot of the page: the words, every element's layout box and type, every image, and screenshots of
// each section at fixed scroll positions. Run it against the baseline and the optimised build; snapcmp.mjs compares.
// usage: node snap.mjs <label> <origin> [cases=en:desktop,ar:desktop,...] [query]
import fs from 'node:fs'
import path from 'node:path'
import { launch, sleep, EDGE } from './cdp.mjs'

const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
const [label, origin, casesS = 'en:desktop,ar:desktop,es:desktop,en:tablet,ar:tablet,en:mobile,ar:mobile,es:mobile', query = ''] = process.argv.slice(2)
const VP = { desktop: [1440, 900, 1, false], tablet: [820, 1180, 1, true], mobile: [390, 844, 2, true] }

const COLLECT = `
const norm = (s) => s.replace(/\\u00a0/g, ' ').replace(/\\b\\d{1,2}:\\d{2}(:\\d{2})?\\b/g, 'HH:MM').replace(/[ \\t]+/g, ' ').replace(/\\n\\s*\\n+/g, '\\n').trim();
const root = document.querySelector('.iti-root');
const parts = [...root.querySelectorAll(':scope > nav, :scope > header, :scope > main > *, :scope > footer')];
const text = parts.map((el) => ({ id: el.id || el.tagName.toLowerCase(), text: norm(el.innerText) }));
const foot = document.getElementById('footprint');
const layout = [];
const walk = (el, depth) => {
  if (!(el instanceof HTMLElement)) return;
  const cs = getComputedStyle(el);
  if (cs.display === 'none') { layout.push(el.tagName + '|none'); return; }
  const cls = typeof el.className === 'string' ? el.className.replace(/\\bis-(on|hot|in|lit|shown|active)\\b/g, '').replace(/\\s+/g, ' ').trim().slice(0, 80) : '';
  layout.push([el.tagName, cls, el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight, cs.fontFamily.slice(0, 40), cs.fontSize, cs.fontWeight, cs.lineHeight, cs.letterSpacing, cs.color, cs.backgroundColor, cs.paddingTop + ' ' + cs.paddingRight + ' ' + cs.paddingBottom + ' ' + cs.paddingLeft, cs.marginTop + ' ' + cs.marginBottom, cs.position, cs.textAlign].join('|'));
  // the map's own inside moves with the globe: its box is recorded, its contents are not
  if (el === foot) return;
  for (const c of el.children) walk(c, depth + 1);
};
walk(root, 0);
const images = [...root.querySelectorAll('img')].filter((i) => !foot.contains(i)).map((i) => [new URL(i.currentSrc || i.src, location.href).pathname, i.naturalWidth + 'x' + i.naturalHeight, i.offsetWidth + 'x' + i.offsetHeight, getComputedStyle(i).objectFit, getComputedStyle(i).objectPosition, i.alt, i.loading].join(' | '));
const sections = parts.map((el) => [el.id || el.tagName.toLowerCase(), Math.round(el.getBoundingClientRect().top + scrollY), el.offsetHeight]);
return { title: document.title, lang: document.documentElement.lang, dir: document.documentElement.dir, height: document.documentElement.scrollHeight, overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth, text, layout, images, sections, fonts: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '') + ' ' + f.weight + ' ' + f.style).sort().filter((x, i, a) => a.indexOf(x) === i) };
`

for (const c of casesS.split(',')) {
  const [lang, vp] = c.split(':')
  const [w, h, dpr, mobile] = VP[vp]
  const dir = path.join(here, 'snap-out', label, `${lang}-${vp}${query ? '-' + query.replace(/\W+/g, '_') : ''}`)
  fs.mkdirSync(dir, { recursive: true })
  const b = await launch({ exe: EDGE, width: w, height: h })
  const { send, evaluate } = b
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile })
  if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true })
  const shot = async (name) => {
    const r = await send('Page.captureScreenshot', { format: 'png' })
    fs.writeFileSync(path.join(dir, name + '.png'), Buffer.from(r.result.data, 'base64'))
  }
  try {
    await send('Page.navigate', { url: `${origin}/${lang}${query ? '?' + query : ''}` })
    // the hero's entrance has played and the first slide is still on (it changes at 6.5 s)
    await sleep(5200)
    await shot('00-hero')
    // walk the whole page once, so every reveal has fired and the map has mounted
    await evaluate(`
      document.documentElement.style.scrollBehavior = 'auto';
      const step = Math.round(innerHeight * 0.5);
      for (let y = 0; y < document.documentElement.scrollHeight; y += step) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 260)); }
      for (let i = 0; i < 40 && !document.querySelector('#footprint canvas'); i++) await new Promise((r) => setTimeout(r, 250));
      scrollTo(0, document.documentElement.scrollHeight); await new Promise((r) => setTimeout(r, 2500));
    `)
    const data = await evaluate(COLLECT)
    fs.writeFileSync(path.join(dir, 'dom.json'), JSON.stringify(data, null, 1))
    // each section at fixed scroll positions, after its scroll-driven motion has come to rest
    let n = 1
    for (const [id, top, height] of data.sections) {
      if (id === 'top' || id === 'nav' || id === 'header') continue
      const stops = id === 'footprint' ? [0] : height > h * 1.5 ? [0, 0.5, 1] : height > h * 0.9 ? [0, 1] : [0]
      for (const f of stops) {
        const y = Math.max(0, Math.round(top + (height - h) * f * (height > h ? 1 : 0)))
        await evaluate(`scrollTo(0, ${y}); await new Promise((r) => setTimeout(r, 2600));`)
        await shot(`${String(n++).padStart(2, '0')}-${id}-${f}`)
      }
    }
    console.log(label, c, query, 'ok', data.height, data.layout.length, 'elements', data.images.length, 'images', 'fonts:', data.fonts.join(', '))
  } catch (e) {
    console.log(label, c, 'FAILED', String(e).slice(0, 300))
  }
  b.close()
  await sleep(600)
}
process.exit(0)
