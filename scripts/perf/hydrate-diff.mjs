// Finds where the written page and the hydrated one differ: every text node, before any script has run and after
// the page has come to life.
// usage: node hydrate-diff.mjs <url>
import { launch, sleep, CHROME } from './cdp.mjs'
const [url] = process.argv.slice(2)
const b = await launch({ exe: CHROME, width: 1440, height: 900 })
const { send, evaluate } = b
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
const TEXTS = `(() => { const out = []; const w = document.createTreeWalker(document.getElementById('root'), NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) out.push([n.parentElement.tagName + '.' + String(n.parentElement.className).slice(0, 50), n.data]); return out })()`
await send('Page.addScriptToEvaluateOnNewDocument', { source: `document.addEventListener('readystatechange', () => { if (document.readyState === 'interactive') window.__texts = ${TEXTS} })` })
await send('Page.navigate', { url })
await sleep(5000)
const { before, after } = await evaluate(`return { before: window.__texts, after: ${TEXTS} }`)
console.log('text nodes written', before.length, 'after hydration', after.length)
const key = (t) => t[0] + '§' + t[1]
const A = new Map()
for (const t of before) A.set(key(t), (A.get(key(t)) ?? 0) + 1)
const B = new Map()
for (const t of after) B.set(key(t), (B.get(key(t)) ?? 0) + 1)
for (const [k, n] of A) if ((B.get(k) ?? 0) < n) console.log('only written :', JSON.stringify(k.slice(0, 160)))
for (const [k, n] of B) if ((A.get(k) ?? 0) < n) console.log('only live    :', JSON.stringify(k.slice(0, 160)))
b.close()
process.exit(0)
