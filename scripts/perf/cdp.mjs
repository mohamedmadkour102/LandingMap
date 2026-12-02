// Minimal DevTools-protocol driver for a headless browser (no dependencies).
import { spawn, execSync } from 'node:child_process'
import path from 'node:path'
import os from 'node:os'

export const CHROME = 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
export const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export async function launch({ exe = EDGE, width = 1440, height = 900, flags = [] } = {}) {
  const port = 9800 + Math.floor(Math.random() * 900)
  const profile = path.join(os.tmpdir(), `perf-cdp-profile-${port}`)
  const proc = spawn(exe, ['--headless=new', '--no-first-run', '--hide-scrollbars', '--disable-extensions', `--user-data-dir=${profile}`, `--remote-debugging-port=${port}`, `--window-size=${width},${height}`, ...flags, 'about:blank'], { stdio: 'ignore' })
  let target
  for (let i = 0; i < 160 && !target; i++) {
    await sleep(250)
    try {
      target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page')
    } catch {}
  }
  if (!target) throw new Error('no devtools target')
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r) => ws.addEventListener('open', r))
  let seq = 0
  const pending = new Map()
  const listeners = new Map()
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data)
    if (m.id && pending.has(m.id)) {
      pending.get(m.id)(m)
      pending.delete(m.id)
    } else if (m.method) for (const fn of listeners.get(m.method) ?? []) fn(m.params)
  })
  const send = (method, params = {}) =>
    new Promise((res) => {
      const id = ++seq
      pending.set(id, res)
      ws.send(JSON.stringify({ id, method, params }))
    })
  const on = (method, fn) => listeners.set(method, [...(listeners.get(method) ?? []), fn])
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression: `(async () => { ${expression} })()`, awaitPromise: true, returnByValue: true })
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? JSON.stringify(r.result.exceptionDetails).slice(0, 300))
    return r.result?.result?.value
  }
  const close = () => {
    try { ws.close() } catch {}
    try { execSync(`taskkill /PID ${proc.pid} /T /F`, { stdio: 'ignore' }) } catch {}
    try {
      execSync(`powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*perf-cdp-profile-${port}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"`, { stdio: 'ignore' })
    } catch {}
  }
  await send('Page.enable')
  await send('Runtime.enable')
  await send('Network.enable')
  return { send, on, evaluate, close }
}
