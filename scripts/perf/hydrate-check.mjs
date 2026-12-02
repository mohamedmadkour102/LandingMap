// Does the written page come to life without React having to repair it? Loads each address, lets it settle, scrolls
// it top to bottom, and reports every console error or warning, whether the page was hydrated or built, and whether
// the markup React ended up with is the markup that was written.
// usage: node hydrate-check.mjs <origin> [paths=/en,/ar,/es,...]
import { launch, sleep, CHROME } from './cdp.mjs'
const [origin, pathsS = '/en,/ar,/es,/en?review,/en?review&purpose=17,/en#contact,/concepts'] = process.argv.slice(2)
let bad = 0
for (const p of pathsS.split(',')) {
  for (const reduce of p === '/en' ? [false, true] : [false]) {
    const b = await launch({ exe: CHROME, width: 1440, height: 900 })
    const { send, on, evaluate } = b
    const msgs = []
    on('Runtime.consoleAPICalled', (m) => (m.type === 'error' || m.type === 'warning') && msgs.push(m.type + ': ' + m.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 400)))
    on('Runtime.exceptionThrown', (m) => msgs.push('EXC ' + (m.exceptionDetails.exception?.description ?? m.exceptionDetails.text).slice(0, 400)))
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
    if (reduce) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    // remember the written markup before any script runs
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `document.addEventListener('readystatechange', () => { if (document.readyState === 'interactive') { const r = document.getElementById('root'); window.__written = { marked: !!(r && r.dataset.prerendered), client: document.documentElement.hasAttribute('data-client'), nodes: r ? r.querySelectorAll('*').length : 0, first: r && r.querySelector('.iti-root') } } })`,
    })
    await send('Page.navigate', { url: origin + p })
    await sleep(4500)
    const early = await evaluate(`return { y: Math.round(scrollY), sameRoot: !!window.__written && window.__written.first === document.querySelector('.iti-root') && !!window.__written.first, written: window.__written ? { marked: __written.marked, client: __written.client, nodes: __written.nodes } : null }`)
    await evaluate(`
      document.documentElement.style.scrollBehavior = 'auto';
      const total = document.documentElement.scrollHeight - innerHeight;
      for (let i = 1; i <= 16; i++) { scrollTo(0, Math.round(total * i / 16)); await new Promise((r) => setTimeout(r, 300)); }
      await new Promise((r) => setTimeout(r, 2500));
    `)
    const end = await evaluate(`return { sections: document.querySelectorAll('.iti-root > main > section, .iti-root > main > #footprint').length, footer: !!document.querySelector('.iti-root > footer'), map: !!document.querySelector('#footprint canvas'), sameRoot: !!window.__written && window.__written.first === document.querySelector('.iti-root') && !!window.__written.first, clock: (document.querySelector('#contact span[dir=ltr]') || {}).textContent || '', title: document.title, lang: document.documentElement.lang, height: document.documentElement.scrollHeight, path: location.pathname + location.search + location.hash }`)
    const mode = early.written?.marked && !early.written.client ? 'hydrated' : 'built in the browser'
    const ok = msgs.length === 0 && (mode !== 'hydrated' || end.sameRoot)
    if (!ok) bad++
    console.log(`${ok ? 'OK  ' : 'FAIL'} ${(p + (reduce ? ' (reduced motion)' : '')).padEnd(30)} ${mode.padEnd(21)} written nodes ${String(early.written?.nodes ?? 0).padStart(4)}  kept the written markup: ${end.sameRoot}  sections ${end.sections} footer ${end.footer} map ${end.map}  clock "${end.clock}"  y@load ${early.y}  messages ${msgs.length}`)
    for (const m of msgs.slice(0, 4)) console.log('       ', m)
    b.close()
    await sleep(400)
  }
}
console.log(bad ? `${bad} address(es) with problems` : 'all addresses clean')
process.exit(0)
