// What does one turn of the globe cost? Scrolls to the map, lets it settle, then samples the CPU for a few seconds
// while the globe idles round: frame times, React commits per second, and where the JavaScript time goes.
// usage: node mapprof.mjs <url> [rate=4] [mobile|desktop] [flags…]
import { launch, sleep, CHROME } from './cdp.mjs'
const [url, rateS = '4', form = 'mobile', ...flags] = process.argv.slice(2)
const mobile = form === 'mobile'
const W = mobile ? 412 : 1440
const H = mobile ? 823 : 900
const b = await launch({ exe: CHROME, width: W, height: H, flags })
const { send, evaluate } = b
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: mobile ? 1.75 : 1, mobile })
await send('Page.navigate', { url })
await sleep(3500)
await evaluate(`
  document.documentElement.style.scrollBehavior = 'auto';
  for (let i = 0; i < 60 && !document.getElementById('footprint'); i++) await new Promise((r) => setTimeout(r, 100));
  const f = document.getElementById('footprint'); scrollTo(0, f.getBoundingClientRect().top + scrollY);
  for (let i = 0; i < 80 && !document.querySelector('#footprint canvas'); i++) await new Promise((r) => setTimeout(r, 100));
`)
await sleep(7000) // intro flight and reveal over; the globe is idling
await send('Emulation.setCPUThrottlingRate', { rate: +rateS })
await sleep(1500)
await send('Profiler.enable')
await send('Profiler.setSamplingInterval', { interval: 250 })
await send('Profiler.start')
const frames = await evaluate(`
  const out = []; let last = performance.now(); const t0 = last;
  // count DOM writes: how much of the map's markup changes per frame
  let muts = 0; const mo = new MutationObserver((l) => { muts += l.length }); mo.observe(document.getElementById('footprint'), { subtree: true, attributes: true, childList: true, characterData: true });
  await new Promise((done) => { const tick = (now) => { out.push(now - last); last = now; if (now - t0 < 6000) requestAnimationFrame(tick); else done() }; requestAnimationFrame(tick) });
  mo.disconnect();
  const lng = [...document.querySelectorAll('#footprint svg text')].slice(0, 3).map((t) => Math.round(t.getBoundingClientRect().x));
  return { frames: out.slice(1), muts, nodes: document.getElementById('footprint').querySelectorAll('*').length, svgNodes: document.querySelectorAll('#footprint svg *').length, lng };
`)
const { result } = await send('Profiler.stop')
const prof = result.profile
const byId = new Map(prof.nodes.map((n) => [n.id, n]))
const self = new Map()
const file = new Map()
let total = 0
prof.samples.forEach((id, i) => {
  const n = byId.get(id)
  const dt = (prof.timeDeltas[i] ?? 0) / 1000
  total += dt
  const k = `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split('/').pop().slice(0, 26)}:${n.callFrame.lineNumber}`
  self.set(k, (self.get(k) ?? 0) + dt)
  const f = n.callFrame.url.split('/').pop() || n.callFrame.functionName
  file.set(f, (file.get(f) ?? 0) + dt)
})
const fr = frames.frames.slice().sort((a, c) => a - c)
const n = fr.length
console.log(JSON.stringify({ rate: +rateS, frames: n, fps: +(n / 6).toFixed(1), medianFrameMs: +fr[Math.floor(n / 2)].toFixed(1), p95: +fr[Math.floor(n * 0.95)].toFixed(1), domWritesPerFrame: Math.round(frames.muts / n), nodes: frames.nodes, svgNodes: frames.svgNodes }))
console.log('by file (ms of', Math.round(total), '):', [...file.entries()].sort((a, c) => c[1] - a[1]).slice(0, 8).map(([k, v]) => `${k} ${Math.round(v)}`).join(' | '))
console.log([...self.entries()].sort((a, c) => c[1] - a[1]).slice(0, 22).map(([k, v]) => `${String(Math.round(v)).padStart(5)} ${k}`).join('\n'))
b.close()
process.exit(0)
