// Behaviour that must survive however the page is delivered: the hero's slideshow advancing, switching language
// without a reload, a reload restoring the scroll position, and a click on a navigation anchor very early in the load
// landing exactly where the same click lands later. Run it against two builds and compare the lines.
// usage: node behaviour-check.mjs <origin>
import { launch, sleep, CHROME } from './cdp.mjs'
const [origin] = process.argv.slice(2)
const open = async () => {
  const b = await launch({ exe: CHROME, width: 1440, height: 900 })
  const msgs = []
  b.on('Runtime.consoleAPICalled', (m) => (m.type === 'error' || m.type === 'warning') && msgs.push(m.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 160)))
  b.on('Runtime.exceptionThrown', (m) => msgs.push('EXC ' + (m.exceptionDetails.exception?.description ?? m.exceptionDetails.text).slice(0, 160)))
  await b.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
  return { ...b, msgs }
}
const click = async (b, x, y) => {
  for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 })
}

// 1. the slideshow: the caption under the hero changes after 6.5 s
{
  const b = await open()
  await b.send('Page.navigate', { url: origin + '/en' })
  await sleep(4000)
  const first = await b.evaluate(`return document.querySelector('#top .iti-photo-caption')?.textContent`)
  await sleep(5500)
  const second = await b.evaluate(`return document.querySelector('#top .iti-photo-caption')?.textContent`)
  console.log(`slideshow      : "${first}" → "${second}"  ${first && second && first !== second ? 'advances' : 'DID NOT ADVANCE'}  messages ${b.msgs.length}`)
  b.close()
}
// 2. language switch without a reload: open the menu, choose Arabic
{
  const b = await open()
  await b.send('Page.navigate', { url: origin + '/en' })
  await sleep(4500)
  await b.evaluate(`window.__sameDoc = true; document.querySelector('button[aria-haspopup]').click(); await new Promise((r) => setTimeout(r, 500)); [...document.querySelectorAll('.iti-lang-menu a')].find((a) => a.getAttribute('lang') === 'ar').click(); await new Promise((r) => setTimeout(r, 2500));`)
  const s = await b.evaluate(`return { path: location.pathname, lang: document.documentElement.lang, dir: document.documentElement.dir, title: document.title, h1: document.querySelector('#top h1').innerText.replace(/\\s+/g, ' '), sameDocument: window.__sameDoc === true, sections: document.querySelectorAll('.iti-root > main > section, .iti-root > main > #footprint').length, unmeasured: document.querySelectorAll('.iti-root > main > :not(#top):not([data-on])').length, deferFlag: document.documentElement.hasAttribute('data-defer') }`)
  console.log(`language switch: ${JSON.stringify(s)}  messages ${b.msgs.length}`)
  b.close()
}
// 3. reload restores the scroll position, and the part on screen is alive
{
  const b = await open()
  await b.send('Page.navigate', { url: origin + '/en' })
  await sleep(4500)
  await b.evaluate(`document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, document.getElementById('businesses').getBoundingClientRect().top + scrollY); await new Promise((r) => setTimeout(r, 1500));`)
  const before = await b.evaluate(`return Math.round(scrollY)`)
  await b.send('Page.reload')
  await sleep(5000)
  const s = await b.evaluate(`return { y: Math.round(scrollY), businessesTop: Math.round(document.getElementById('businesses').getBoundingClientRect().top), navType: performance.getEntriesByType('navigation')[0].type, deferred: document.documentElement.hasAttribute('data-defer'), logosShown: [...document.querySelectorAll('#businesses .iti-biz-mono')].filter((e) => e.getBoundingClientRect().width > 0).length }`)
  console.log(`reload         : scrolled to ${before}, after reload ${JSON.stringify(s)}  messages ${b.msgs.length}`)
  b.close()
}
// 4. a navigation anchor clicked 400 ms into the page's life lands where a late click lands
for (const when of [400, 5000]) {
  const b = await open()
  await b.send('Page.navigate', { url: origin + '/en' })
  // wait until the bar's link is on screen, then the requested extra time
  for (let i = 0; i < 200; i++) {
    const ok = await b.evaluate(`const a = document.querySelector('header a[href="#contact"]'); return !!a && a.getBoundingClientRect().width > 0 && getComputedStyle(document.getElementById('root')).display !== 'none'`).catch(() => false)
    if (ok) break
    await sleep(50)
  }
  await sleep(when)
  const at = await b.evaluate(`const r = document.querySelector('header a[href="#contact"]').getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)]`)
  await click(b, at[0], at[1])
  await sleep(4500)
  const s = await b.evaluate(`return { hash: location.hash, y: Math.round(scrollY), contactTop: Math.round(document.getElementById('contact').getBoundingClientRect().top), pageHeight: document.documentElement.scrollHeight }`)
  console.log(`anchor @${String(when).padStart(4)} ms: ${JSON.stringify(s)}  messages ${b.msgs.length}`)
  b.close()
}
// 5. the language changed very early (real clicks, 400 ms into the page's life): nothing may be lost or left blank
{
  const b = await open()
  await b.send('Page.navigate', { url: origin + '/en' })
  for (let i = 0; i < 200; i++) {
    const ok = await b.evaluate(`const a = document.querySelector('button[aria-haspopup]'); return !!a && a.getBoundingClientRect().width > 0 && getComputedStyle(document.getElementById('root')).display !== 'none'`).catch(() => false)
    if (ok) break
    await sleep(50)
  }
  await sleep(400)
  // the menu only exists once the application is running: keep pressing the button until it has opened
  let link = null
  for (let i = 0; i < 40 && !link; i++) {
    const at = await b.evaluate(`const r = document.querySelector('button[aria-haspopup]').getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)]`)
    await click(b, at[0], at[1])
    await sleep(350)
    link = await b.evaluate(`const a = [...document.querySelectorAll('.iti-lang-menu a')].find((x) => x.getAttribute('lang') === 'ar'); if (!a) return null; const r = a.getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)]`)
  }
  if (link) await click(b, link[0], link[1])
  await sleep(300)
  const mid = await b.evaluate(`return { sections: document.querySelectorAll('.iti-root > main > section, .iti-root > main > #footprint').length, height: document.documentElement.scrollHeight }`)
  await sleep(3500)
  const s = await b.evaluate(`return { path: location.pathname, lang: document.documentElement.lang, h1: document.querySelector('#top h1').innerText.replace(/\\s+/g, ' '), sections: document.querySelectorAll('.iti-root > main > section, .iti-root > main > #footprint').length, footer: !!document.querySelector('.iti-root > footer'), height: document.documentElement.scrollHeight }`)
  console.log(`early language : 300 ms after the click ${JSON.stringify(mid)}; settled ${JSON.stringify(s)}  messages ${b.msgs.length}${b.msgs.length ? ' ' + b.msgs[0] : ''}`)
  b.close()
}
process.exit(0)
