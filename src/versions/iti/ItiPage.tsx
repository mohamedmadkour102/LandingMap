import { lazy, startTransition, Suspense, use, useEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Navigate, useParams } from 'react-router-dom'
import ItiNav from './ItiNav'
import { ItiAbout, ItiBusinesses, ItiContact, ItiFooter, ItiHero, ItiValues, ItiVision } from './ItiSections'
import { COPY, LANGS, type Lang } from './content'
import { VersionSwitcher } from './variants'
import { earthUrl } from './media'
import { usePrerendered } from '../../prerender'

/** The globe (d3 + geo data) ships in its own chunk, fetched while the visitor reads the upper sections */
const loadFootprint = () => import('./ItiFootprint')
const ItiFootprint = lazy(loadFootprint)

/** Mounts the globe once it is within a screen or two of the viewport; prefetches it when the browser is idle */
function DeferredFootprint({ lang }: { lang: Lang }) {
  const ref = useRef<HTMLDivElement | null>(null)
  const [mount, setMount] = useState(false)

  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1200))
    const cancel = window.cancelIdleCallback ?? window.clearTimeout
    // the code, and the Earth it draws: by the time the visitor reaches the map both are already in the browser's cache
    let warm: HTMLImageElement | null = null
    // (the code first, then the picture: on a slow line the two must not share the bandwidth)
    let live = true
    const id = idle(() => {
      void loadFootprint().then(() => {
        if (!live) return
        warm = new Image()
        warm.decoding = 'async'
        warm.src = earthUrl(2048)
      })
    })
    return () => {
      live = false
      cancel(id as number)
      warm = null
    }
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setMount(true)
          io.disconnect()
        }
      },
      { rootMargin: '120% 0px' },
    )
    io.observe(el)
    // a jump straight to #footprint (nav, hero CTA, Our Businesses) mounts it at once
    const onHash = () => location.hash === '#footprint' && setMount(true)
    onHash()
    window.addEventListener('hashchange', onHash)
    return () => {
      io.disconnect()
      window.removeEventListener('hashchange', onHash)
    }
  }, [])

  return (
    <div id="footprint" ref={ref} className="min-h-[100svh] scroll-mt-0 bg-[#021a2b]">
      {mount && (
        <Suspense fallback={<div className="min-h-[100svh]" />}>
          <ItiFootprint key={lang} lang={lang} />
        </Suspense>
      )}
    </div>
  )
}

/** The parts of the page under the hero, in order: About, Vision & Mission, Values, Businesses, Map + Contact, Footer */
const BLOCKS = 6
/** how many of them are attended to straight after the hero's first frame (the one a small first scroll can reach) */
const EARLY = 1
/** the hero's entrance: its headline, lead and buttons have all arrived this long after its first frame (ItiSections:
 *  the last of them starts at 1.0 s and takes 0.7 s; the headline's last word settles a little after) */
const ENTRANCE_MS = 1900
/** what tells us the visitor has started to move */
const SIGNS = ['wheel', 'touchstart', 'pointerdown', 'keydown', 'scroll', 'hashchange', 'popstate'] as const

/** the pause the next part waits for: a moment the browser has nothing better to do */
function inPause(fn: () => void) {
  if (window.requestIdleCallback) {
    const id = window.requestIdleCallback(fn, { timeout: 200 })
    return () => window.cancelIdleCallback(id)
  }
  const id = window.setTimeout(fn, 32)
  return () => window.clearTimeout(id)
}

/* ------------------------------------------------------------------ */
/* A page that arrived already written (prerendered)                   */
/* ------------------------------------------------------------------ */

/**
 * One gate per part of the page under the hero. The page's HTML is complete from the first byte; what waits behind a
 * gate is only React taking that part over (attaching its events and starting its animations). Until its gate opens a
 * part stays exactly as it was written, fully laid out and scrollable. Module-level on purpose: the gates belong to
 * the document, not to one render of the component.
 */
const GATES = Array.from({ length: BLOCKS }, () => {
  let open = () => {}
  const promise = new Promise<void>((r) => (open = r))
  return { promise, open, opened: false }
})
/** which parts of the written page stand behind each gate */
const PARTS = ['#about', '#vision', '#values', '#businesses', '#footprint, #contact', '.iti-root > footer']
/**
 * A part that is not yet near the screen is left unmeasured by the browser (content-visibility, see vite.config.ts).
 * This ends that for one part: from here on it is laid out in full, like any other part of the page. It is always
 * done from the top down, so nothing above a measured part can still change height under it.
 */
function measure(i: number) {
  for (let k = 0; k <= i; k++) document.querySelectorAll(PARTS[k]).forEach((el) => el.setAttribute('data-on', ''))
  // once every part is measured the document goes back to being an ordinary one: nothing is left that a later
  // change to the page (a language switch, say) could leave unmeasured by accident
  if (i >= BLOCKS - 1) window.setTimeout(() => document.documentElement.removeAttribute('data-defer'), 0)
}
/** the lower sections' pictures are held back until this moment (see vite.config.ts): from here they load as usual */
const releasePictures = () => document.documentElement.removeAttribute('data-hold')
const openGate = (i: number) => {
  const g = GATES[i]
  if (!g || g.opened) return
  g.opened = true
  releasePictures()
  measure(i)
  g.open()
}
/** runs once the browser has shown a frame (or shortly, in a tab that is drawing none) */
function afterFrame(fn: () => void) {
  let done = false
  const run = () => {
    if (done) return
    done = true
    fn()
  }
  requestAnimationFrame(() => window.setTimeout(run, 0))
  window.setTimeout(run, 300)
}
/**
 * Every gate still shut, one after another — one per frame. Each part costs the browser a layout when its gate opens;
 * opened in the same breath they would all land in a single frame, and that frame is exactly the one the visitor is
 * waiting for after their first scroll or key. Nothing is lost by pacing them: a part that is not yet taken over is
 * still drawn by the browser the moment it comes near the screen.
 */
/**
 * Every gate, this instant. Needed whenever React is about to re-render the page while parts of it are still waiting:
 * a part that receives new props or context before it has been taken over cannot keep its written markup — React
 * throws that markup away and builds the part again, and for a moment the part is simply gone (the page collapses
 * under an anchor jump that was heading for it). Anything that leads to such a re-render — a click on a link or a
 * button, a key that activates one, Back / Forward — therefore opens every gate first, so each part is taken over
 * in place as the re-render reaches it.
 */
function openEveryGate() {
  for (let i = 0; i < BLOCKS; i++) openGate(i)
}
const CONTROLS = 'a, button, [role="button"], input, select, textarea, summary, label'

let chaining = false
function openAllGates() {
  if (chaining) return
  chaining = true
  const step = () => {
    const i = GATES.findIndex((g) => !g.opened)
    if (i < 0) return
    openGate(i)
    afterFrame(step)
  }
  afterFrame(step)
}

function Gate({ n, children }: { n: number; children: ReactNode }) {
  // In the browser this waits (the written markup stays as it is) until the gate has opened. On the build machine
  // nothing waits: the part is simply written out.
  if (typeof window !== 'undefined') use(GATES[n].promise)
  return children
}

/** A part of the written page that React takes over later, in its own time */
function Later({ n, children }: { n: number; children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <Gate n={n}>{children}</Gate>
    </Suspense>
  )
}

/**
 * Decides when each gate opens.
 *
 * Left alone, the page is taken over once the hero's entrance has played: one part after another, top to bottom, each
 * in a pause. Nothing has to be rushed, because the whole page is already in the document: a visitor who scrolls,
 * taps or presses a key early is answered by the browser at once, and the gates are then opened one after another
 * without ever holding the page. A part that has come on screen some other way is taken over first, and someone
 * returning to a scrolled position gets all of them straight away.
 */
function useGates() {
  useEffect(() => {
    if (GATES.every((g) => g.opened)) return
    const stops: (() => void)[] = []
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    if (window.scrollY > 0 || (nav && nav.type !== 'navigate')) openAllGates()

    const onSign = (e: Event) => {
      releasePictures()
      // A press on a control, a key that activates or reaches one, a jump (End / Home), Back / Forward: the page is
      // about to move to a position or to re-render, so every part gets its real height and is taken over at once.
      // Plain scrolling — wheel, touch on the page itself, arrow keys — needs none of that: the gates open one per frame.
      const t = e.target instanceof Element ? e.target : null
      const key = e.type === 'keydown' ? (e as KeyboardEvent).key : ''
      const onControl = !!document.activeElement?.closest(CONTROLS)
      const now =
        e.type === 'hashchange' ||
        e.type === 'popstate' ||
        (e.type === 'pointerdown' && !!t?.closest(CONTROLS)) ||
        key === 'End' ||
        key === 'Home' ||
        key === 'Tab' ||
        ((key === 'Enter' || key === ' ') && onControl)
      if (now) openEveryGate()
      else openAllGates()
    }
    // should React ever have to rebuild a part after all (src/main.tsx reports it), no part is left waiting
    window.addEventListener('iti:take-over', openEveryGate)
    stops.push(() => window.removeEventListener('iti:take-over', openEveryGate))
    for (const s of SIGNS) window.addEventListener(s, onSign, { capture: true, passive: true })
    stops.push(() => SIGNS.forEach((s) => window.removeEventListener(s, onSign, { capture: true })))

    // a part that is actually on screen (a script scrolled the page, say) is taken over now, whatever the schedule says
    const parts = PARTS.map((sel) => [...document.querySelectorAll<HTMLElement>(sel)])
    const blockOf = (el: Element) => parts.findIndex((els) => els.includes(el as HTMLElement))
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        // (a part that merely touches the edge of the screen — as the first one always does — is not on it)
        if (!e.isIntersecting || e.intersectionRect.height < 1) continue
        for (let i = 0; i <= blockOf(e.target); i++) openGate(i)
        io.unobserve(e.target)
      }
    })
    parts.flat().forEach((p) => io.observe(p))
    stops.push(() => io.disconnect())

    // the schedule for a visitor who has not moved: nothing until the hero's entrance has played, then part by part
    let painted = 0
    let cancel = () => {}
    const next = () => {
      if (GATES.every((g) => g.opened)) return
      const wait = (painted || performance.now()) + ENTRANCE_MS - performance.now()
      if (wait > 0) {
        const id = window.setTimeout(() => (cancel = inPause(next)), wait)
        cancel = () => window.clearTimeout(id)
        return
      }
      openGate(GATES.findIndex((g) => !g.opened))
      cancel = inPause(next)
    }
    // The entrance is counted from a frame that has really been shown: the first callback runs before the browser
    // has drawn anything (and that first frame can take a while — it decodes the hero's photograph), the second one
    // only after it is on screen.
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => {
        painted = performance.now()
        next()
      })
    })
    // a tab opened in the background draws no frames: do not wait for one there
    const bg = window.setTimeout(() => {
      if (!painted) {
        painted = performance.now() - ENTRANCE_MS
        next()
      }
    }, 2500)
    stops.push(() => cancelAnimationFrame(raf), () => window.clearTimeout(bg), () => cancel())
    return () => stops.forEach((s) => s())
  }, [])
}

function WrittenPage({ lang }: { lang: Lang }) {
  useGates()
  return (
    <div className="iti-root min-h-screen" dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang}>
      <ItiNav lang={lang} built={BLOCKS} />
      <main>
        <ItiHero lang={lang} />
        <Later n={0}>
          <ItiAbout lang={lang} />
        </Later>
        <Later n={1}>
          <ItiVision lang={lang} />
        </Later>
        <Later n={2}>
          <ItiValues lang={lang} />
        </Later>
        <Later n={3}>
          <ItiBusinesses lang={lang} />
        </Later>
        <Later n={4}>
          <DeferredFootprint lang={lang} />
          <ItiContact lang={lang} />
        </Later>
      </main>
      <Later n={5}>
        <ItiFooter lang={lang} />
      </Later>
      <VersionSwitcher />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* A page built in the browser from nothing                            */
/* (the dev server, review addresses, anchors, reduced motion)         */
/* ------------------------------------------------------------------ */

/** True when the whole page has to exist before anything else happens: the visitor arrived at an anchor, or the browser
 *  is about to put them back where they were (a reload, Back / Forward). */
function wholePageAtOnce() {
  if (typeof window === 'undefined') return true
  if (location.hash || window.scrollY > 0) return true
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  return !!nav && nav.type !== 'navigate'
}

/**
 * Builds the page under the hero one part at a time.
 *
 * Put on screen in a single step, the whole page was one uninterrupted job for the browser: every section built,
 * styled and laid out before the first screen could be painted (about a third of a second on a laptop, well over a
 * second on a phone) — for sections the visitor cannot see yet. Here the hero and the bar are drawn first; the rest
 * follows in the pauses between frames, top to bottom, each part its own short job, and a tall spacer stands in for
 * the parts to come so the page is scrollable, and as wide as it will stay, from its first frame.
 *
 * A visitor who starts to move before that is done is not made to wait for all of it at once (on a slow phone that
 * was a freeze of a second or two under their finger): the next part is built there and then, and the others follow
 * immediately, one per turn of the main thread, so the page keeps answering in between. Only when exact positions are
 * needed at once — a jump to an anchor, the End key, the spacer itself about to come into view, an arrival at an
 * anchor or at a remembered scroll position — is everything built in one go, as it always was.
 */
function useBlocks(total: number) {
  const [count, setCount] = useState(() => (wholePageAtOnce() ? total : 0))
  const done = count >= total
  const rushing = useRef(false)
  const spacer = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (done) return
    const everything = () => flushSync(() => setCount(total))
    const onSign = (e: Event) => {
      const t = e.target instanceof Element ? e.target : null
      const key = e.type === 'keydown' ? (e as KeyboardEvent).key : ''
      const jump =
        e.type === 'hashchange' ||
        (e.type === 'pointerdown' && !!t?.closest('a[href*="#"]')) ||
        key === 'End' ||
        ((key === 'Enter' || key === ' ') && document.activeElement instanceof HTMLAnchorElement)
      if (jump) return everything()
      if (rushing.current) return
      rushing.current = true
      flushSync(() => setCount((c) => Math.min(total, c + 1)))
    }
    for (const s of SIGNS) window.addEventListener(s, onSign, { capture: true, passive: true })
    // the spacer must never be seen: if it is about to be, build what it stands for
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && everything(), { rootMargin: '150% 0px' })
    if (spacer.current) io.observe(spacer.current)
    return () => {
      for (const s of SIGNS) window.removeEventListener(s, onSign, { capture: true })
      io.disconnect()
    }
  }, [done, total])

  // Otherwise the next part, in the next pause. The section right under the hero follows the hero's first frame; the
  // ones further down wait until the hero's own entrance has played. That entrance is animated frame by frame on the
  // same thread that builds the sections, so building them underneath it made its lines rise in jerks on a slower
  // phone; now the first screen has the browser to itself while it arrives.
  const painted = useRef(0)
  useEffect(() => {
    if (done) return
    let raf = 0
    let timer = 0
    let wait = 0
    let stop = () => {}
    let fired = false
    const next = () => {
      if (fired) return
      fired = true
      startTransition(() => setCount((c) => Math.min(total, c + 1)))
    }
    if (rushing.current) {
      // the visitor is moving: no waiting for a pause, but still one part per turn
      timer = window.setTimeout(() => setCount((c) => Math.min(total, c + 1)), 0)
    } else if (count < EARLY) {
      raf = requestAnimationFrame(() => {
        painted.current ||= performance.now()
        stop = inPause(next)
      })
      // a tab opened in the background draws no frames: do not wait for one there
      timer = window.setTimeout(next, 600)
    } else if (count === EARLY) {
      wait = window.setTimeout(() => (stop = inPause(next)), Math.max(0, (painted.current || performance.now()) + ENTRANCE_MS - performance.now()))
    } else stop = inPause(next)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(timer)
      window.clearTimeout(wait)
      stop()
    }
  }, [count, done, total])

  return { count, spacer }
}

function BuiltPage({ lang }: { lang: Lang }) {
  const { count: built, spacer } = useBlocks(BLOCKS)
  return (
    <div className="iti-root min-h-screen" dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang}>
      <ItiNav lang={lang} built={built} />
      <main>
        <ItiHero lang={lang} />
        {built >= 1 && <ItiAbout lang={lang} />}
        {built >= 2 && <ItiVision lang={lang} />}
        {built >= 3 && <ItiValues lang={lang} />}
        {built >= 4 && <ItiBusinesses lang={lang} />}
        {built >= 5 && <DeferredFootprint lang={lang} />}
        {built >= 5 && <ItiContact lang={lang} />}
        {built < BLOCKS && <div ref={spacer} className="h-[600vh]" aria-hidden />}
      </main>
      {built >= BLOCKS && <ItiFooter lang={lang} />}
      <VersionSwitcher />
    </div>
  )
}

export default function ItiPage() {
  const { lang: param } = useParams()
  const lang: Lang | null = LANGS.find((l) => l === param) ?? null
  const written = usePrerendered()

  useEffect(() => {
    if (!lang) return
    const html = document.documentElement
    const prev = { lang: html.lang, dir: html.dir, title: document.title }
    const dir = lang === 'ar' ? 'rtl' : 'ltr'
    // each language's own document already says all three (vite.config.ts): writing the same value again would still
    // make the browser restyle the whole page, so only a real change is written
    if (html.lang !== lang) html.lang = lang
    if (html.dir !== dir) html.dir = dir
    if (document.title !== COPY.meta.title[lang]) document.title = COPY.meta.title[lang]
    return () => {
      if (html.lang !== prev.lang) html.lang = prev.lang
      if (html.dir !== prev.dir) html.dir = prev.dir
      if (document.title !== prev.title) document.title = prev.title
    }
  }, [lang])

  if (!lang) return <Navigate to="/en" replace />
  return written ? <WrittenPage lang={lang} /> : <BuiltPage lang={lang} />
}
