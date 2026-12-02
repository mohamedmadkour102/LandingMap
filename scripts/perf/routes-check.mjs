// Does any address of the application ask for a file that is not there? Opens every route, scrolls it to the end
// (so lazy images and the map load), and lists failed requests and console errors.
// usage: node routes-check.mjs <origin> [extra paths, comma separated]
import { launch, sleep, CHROME } from './cdp.mjs'
const [origin, extra = ''] = process.argv.slice(2)
const paths = ['/en', '/ar', '/es', '/en?review&purpose=13', '/en?review&purpose=15', '/en?review&purpose=16', '/en?review&purpose=17', '/ar?review&purpose=17', '/admin', '/concepts', '/v1', '/v2', '/v5', '/iti/en', '/', ...extra.split(',').filter(Boolean)]
let bad = 0
for (const p of paths) {
  const b = await launch({ exe: CHROME, width: 1440, height: 900 })
  const { send, on, evaluate } = b
  const failed = []
  const errors = []
  const urls = new Map()
  on('Network.requestWillBeSent', (m) => urls.set(m.requestId, m.request.url))
  on('Network.responseReceived', (m) => m.response.status >= 400 && failed.push(m.response.status + ' ' + m.response.url.replace(origin, '')))
  on('Network.loadingFailed', (m) => !m.canceled && failed.push('FAILED ' + (urls.get(m.requestId) ?? '').replace(origin, '').slice(0, 90) + ' ' + m.errorText))
  on('Runtime.consoleAPICalled', (m) => m.type === 'error' && errors.push(m.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 200)))
  on('Runtime.exceptionThrown', (m) => errors.push('EXC ' + (m.exceptionDetails.exception?.description ?? m.exceptionDetails.text).slice(0, 200)))
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
  await send('Page.navigate', { url: origin + p })
  await sleep(4000)
  const end = await evaluate(`
    document.documentElement.style.scrollBehavior = 'auto';
    const total = document.documentElement.scrollHeight - innerHeight;
    for (let i = 1; i <= 14; i++) { scrollTo(0, Math.round(total * i / 14)); await new Promise((r) => setTimeout(r, 320)); }
    await new Promise((r) => setTimeout(r, 2500));
    const imgs = [...document.images];
    return { path: location.pathname + location.search, images: imgs.length, broken: imgs.filter((i) => i.complete && i.naturalWidth === 0 && i.currentSrc).map((i) => i.currentSrc.replace(location.origin, '')), text: document.body.innerText.trim().length };
  `).catch((e) => ({ path: '?', images: 0, broken: ['evaluate failed: ' + String(e).slice(0, 80)], text: 0 }))
  // other hosts (map tiles, Google Fonts on the concept pages) are outside this check
  const own = failed.filter((f) => !/^(FAILED )?https?:\/\//.test(f) || f.includes('127.0.0.1'))
  const ok = own.length === 0 && errors.length === 0 && end.broken.length === 0 && end.text > 0
  if (!ok) bad++
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${p.padEnd(26)} → ${String(end.path).padEnd(24)} images ${String(end.images).padStart(3)}  failed requests ${own.length}  broken images ${end.broken.length}  console errors ${errors.length}`)
  for (const x of [...own, ...end.broken, ...errors].slice(0, 5)) console.log('       ', x)
  b.close()
  await sleep(300)
}
console.log(bad ? `${bad} route(s) with problems` : 'every route clean')
process.exit(0)
