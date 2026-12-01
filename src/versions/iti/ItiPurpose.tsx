import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react'
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform, type MotionStyle, type MotionValue } from 'framer-motion'
import { COPY, type Lang } from './content'
import { useVariant } from './variants'
import embedAspect from './embedAspect.json'
import { Reveal } from '../../components/Reveal'
import { Picture } from './media'
import { EASE_OUT } from './fx'

/* ------------------------------------------------------------------ */
/* Vision & Mission. The client settled on version 14 (2026-11-30);    */
/* 13, 15, 16 and 17 are kept beside it for review (?purpose=N).       */
/* Versions 1–12 are retired; their code is in the repository history. */
/* What follows first is what the versions share: a statement that     */
/* fills word by word with the scroll, and the pinned-section helpers. */
/* ------------------------------------------------------------------ */

type Range = number[]

function Word({ word, p, from, to, className }: { word: string; p: MotionValue<number>; from: number; to: number; className?: string }) {
  const opacity = useTransform(p, [from, to], [0.16, 1])
  return (
    <motion.span className={className} style={{ opacity }}>
      {word}
    </motion.span>
  )
}

/** which words of `text` belong to the `accent` phrase */
function accentMask(text: string, accent?: string) {
  const start = accent ? text.indexOf(accent) : -1
  const end = start + (accent?.length ?? 0)
  let pos = 0
  return text.split(' ').map((w) => {
    const a = pos
    pos += w.length + 1
    return start >= 0 && a < end && a + w.length > start
  })
}

/** the statement lights up word by word as the reader scrolls through `range`; an accent phrase reads in copper */
function Statement({
  text,
  p,
  range,
  still,
  accent,
  className = 'iti-purpose-statement',
}: {
  text: string
  p: MotionValue<number>
  range: Range
  still: boolean
  accent?: string
  className?: string
}) {
  const words = text.split(' ')
  const hot = accentMask(text, accent)
  const n = words.length
  const step = (range[1] - range[0]) / n
  return (
    <p className={className}>
      {words.map((w, i) => (
        <Fragment key={i}>
          {still ? (
            <span className={hot[i] ? 'iti-purpose-accent' : undefined}>{w}</span>
          ) : (
            <Word word={w} p={p} from={range[0] + i * step} to={range[0] + (i + 1.8) * step} className={hot[i] ? 'iti-purpose-accent' : undefined} />
          )}
          {i < n - 1 ? ' ' : ''}
        </Fragment>
      ))}
    </p>
  )
}

/** scroll progress through a pinned section, kept in JS so every part of the stage reads the same number */
function usePinned() {
  const ref = useRef<HTMLElement | null>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const p = useTransform(scrollYProgress, (v) => v)
  return { ref, p }
}

/** the copper thread that carries on into the principles, on the same line as their eyebrow */
function Thread({ from = '86%' }: { from?: string }) {
  return (
    <div className="pointer-events-none absolute inset-0 mx-auto max-w-[1400px] px-5 sm:px-8" aria-hidden>
      <div className="relative h-full">
        <span className="iti-purpose-thread absolute start-[7px] bottom-0 w-px" style={{ top: from }} />
      </div>
    </div>
  )
}

const PAIR = ['mission', 'vision'] as const

/* ---------- Version 13 — Light: the two statements wait in the half-dark, each beside its photographs; the light is carried by the scroll ---------- */
/* Whatever reaches the middle of the screen is in full light; what is still arriving, or leaving, is in the half-dark.  */
/* The pointer no longer has to find anything. It has one small pleasure left: resting on a photograph turns the plate. */

/** three plates beside each statement — stock industrial photographs chosen to sit in the navy-and-copper palette */
const LIGHT_PLATES = {
  mission: ['purpose-mission', 'purpose-mission-2', 'purpose-mission-3'],
  vision: ['purpose-vision', 'purpose-vision-2', 'purpose-vision-3'],
} as const
type Plates = Record<'mission' | 'vision', number>

function LightCopy({
  lang,
  lit,
  p,
  plates,
  onTurn,
  onRest,
}: {
  lang: Lang
  lit: boolean
  p: MotionValue<number>
  plates: Plates
  onTurn?: (which: 'mission' | 'vision') => void
  onRest?: () => void
}) {
  return (
    <div className={`iti-light-copy ${lit ? 'is-lit' : ''}`} aria-hidden={lit || undefined}>
      <div className="mx-auto flex max-w-[1400px] flex-col gap-[clamp(3.5rem,9svh,6.5rem)] px-5 py-28 sm:px-8 lg:py-32">
        {PAIR.map((which, i) => {
          const s = COPY[which]
          const Tag = lit ? 'p' : 'h2'
          return (
            // the Mission reads first with its plate after it; the Vision sits below with its plate before it
            <div key={which} className="grid items-center gap-x-14 gap-y-9 lg:grid-cols-12">
              <div className={`iti-light-block lg:col-span-6 ${i ? 'lg:order-2 lg:col-start-7' : ''}`}>
                <Tag className="iti-light-label">
                  <span dir="ltr">{i === 0 ? '01' : '02'}</span>
                  <span aria-hidden className="h-px w-6 bg-current opacity-50" />
                  {s.eyebrow[lang]}
                </Tag>
                <Statement text={s.headline[lang]} p={p} range={[0, 1]} still accent={lit ? s.accent[lang] : undefined} className="iti-light-statement" />
                <p className="iti-light-body">{s.body[lang]}</p>
              </div>
              <div
                className={`iti-light-photo lg:col-span-5 ${i ? 'lg:order-1 lg:col-start-1' : 'lg:col-start-8'}`}
                onPointerEnter={onTurn ? () => onTurn(which) : undefined}
                onPointerLeave={onRest}
              >
                {LIGHT_PLATES[which].map((k, n) => (
                  <div key={k} className={`iti-light-plate ${n === plates[which] ? 'is-on' : ''}`}>
                    <Picture k={k} sizes="(min-width: 1024px) 40vw, 100vw" className="h-full w-full object-cover" />
                  </div>
                ))}
                {/* which of the three plates is up */}
                <span className="iti-light-ticks">
                  {LIGHT_PLATES[which].map((k, n) => (
                    <i key={k} className={n === plates[which] ? 'is-on' : undefined} />
                  ))}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function PurposeLight({ lang }: { lang: Lang }) {
  const reduce = !!useReducedMotion()
  const stage = useRef<HTMLElement | null>(null)
  const full = useMotionValue(1)
  // how far down the stage the light is (in its own pixels), and how far it has opened (0 → 1)
  const y = useMotionValue(0)
  const sy = useSpring(y, { stiffness: 210, damping: 30, mass: 0.7 })
  const open = useMotionValue(0)
  useMotionValueEvent(sy, 'change', (v) => stage.current?.style.setProperty('--ly', `${v}px`))
  useMotionValueEvent(open, 'change', (v) => stage.current?.style.setProperty('--lr', String(v)))

  // The light stays on the middle of the screen, so scrolling carries it down the section:
  // each statement comes out of the half-dark as it arrives, and goes back into it as it leaves.
  useEffect(() => {
    const el = stage.current
    if (!el || reduce) return
    let raf = 0
    let started = false
    const place = (jump = false) => {
      const at = window.innerHeight * 0.52 - el.getBoundingClientRect().top
      if (jump) {
        y.jump(at)
        sy.jump(at)
      } else y.set(at)
    }
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => place())
    }
    const io = new IntersectionObserver(([e]) => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (!e.isIntersecting) return
      place(!started)
      if (!started) {
        started = true
        animate(open, 1, { duration: 1.4, ease: EASE_OUT })
      }
      window.addEventListener('scroll', onScroll, { passive: true })
      window.addEventListener('resize', onScroll)
    })
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [reduce, y, sy, open])

  // resting the pointer on a photograph turns to the next plate, and keeps turning while it stays there
  const [plates, setPlates] = useState<Plates>({ mission: 0, vision: 0 })
  const turning = useRef(0)
  const rest = () => window.clearInterval(turning.current)
  const turn = (which: 'mission' | 'vision') => {
    const next = () => setPlates((at) => ({ ...at, [which]: (at[which] + 1) % LIGHT_PLATES[which].length }))
    rest()
    next()
    turning.current = window.setInterval(next, 1900)
  }
  useEffect(() => () => window.clearInterval(turning.current), [])

  return (
    <section
      id="vision"
      ref={stage}
      className={`iti-light iti-on-night relative isolate overflow-hidden text-white ${reduce ? 'is-still' : ''}`}
      aria-label={`${COPY.mission.eyebrow[lang]} · ${COPY.vision.eyebrow[lang]}`}
    >
      <div className="iti-purpose-seam absolute inset-x-0 top-0 -z-10 h-28" />
      <div className="iti-light-glow absolute inset-0 -z-10" aria-hidden />
      <LightCopy lang={lang} lit={false} p={full} plates={plates} onTurn={turn} onRest={rest} />
      <LightCopy lang={lang} lit p={full} plates={plates} />
      <Thread from="calc(100% - 6rem)" />
    </section>
  )
}

/* ---------- Version 14 — Plant & port: the Vision beside the port, the Mission beside the plant, one continuous night ---------- */
/* Two photographs supplied by the client, in their own colours. Neither is framed: each runs off its own edge of the      */
/* screen and dissolves into the section's navy towards the text, and the two overlap where one statement hands over       */
/* to the other, so the section reads as one place rather than two rows.                                                   */
/* Chosen by the client on 2026-11-30 with the Vision first. Revised on 2026-12-01: the photographs are the ship at its     */
/* berth (Vision) and the cement plant at dusk (Mission); each takes half of the stage and ends before the words begin;    */
/* the statements carry no numbers; and each band is about two thirds of a screen tall instead of nearly a whole one.      */
/* 2026-12-02: the photograph's share was raised again, to a little under three fifths of the stage.                       */
/* 2026-12-03: three fifths for the photograph, two for the words, measured on the screen rather than on the page grid;   */
/* and the ship is the client's own re-framing of it: bow up beside its pier, open sea on the near side.                  */
/* Nothing is pinned. The page scrolls normally; what the scroll drives is small and in step: each photograph comes in     */
/* from its own edge and settles, drifting a little slower than the page, while its statement fills word by word.          */
/* A single copper line leaves the Vision, crosses the stage and arrives at the Mission.                                   */

/** how far a band has come into the screen (0 as it arrives at the foot, 1 once it is well up), and its slow drift */
function useBand() {
  const ref = useRef<HTMLDivElement | null>(null)
  const { scrollYProgress: enter } = useScroll({ target: ref, offset: ['start 0.92', 'start 0.18'] })
  const { scrollYProgress: pass } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  return { ref, enter, pass }
}

function ReachPlate({
  k,
  side,
  sizes,
  enter,
  pass,
  still,
}: {
  k: string
  /** how wide the photograph is drawn (it covers its half of the stage by height, so it is wider than that half) */
  sizes: string
  /** which edge of the screen the photograph runs off, in reading terms: the far edge (end) or the near one (start) */
  side: 'start' | 'end'
  enter: MotionValue<number>
  pass: MotionValue<number>
  still: boolean
}) {
  const el = useRef<HTMLDivElement | null>(null)
  // the reveal is a mask, so it is handed to CSS as one number; a spring keeps it from following the wheel tick for tick
  const open = useSpring(useTransform(enter, [0, 0.85], [0.08, 1]), { stiffness: 90, damping: 24, mass: 0.6 })
  useMotionValueEvent(open, 'change', (v) => el.current?.style.setProperty('--rv', v.toFixed(4)))
  useEffect(() => {
    el.current?.style.setProperty('--rv', still ? '1' : open.get().toFixed(4))
  }, [still, open])
  const y = useTransform(pass, [0, 1], ['5%', '-5%'])
  const scale = useTransform(enter, [0, 1], [1.09, 1])
  return (
    <div ref={el} className={`iti-reach-plate is-${side}`} aria-hidden>
      <motion.div className="iti-reach-art" style={still ? undefined : { y, scale }}>
        <Picture k={k} sizes={sizes} className="h-full w-full object-cover" />
      </motion.div>
    </div>
  )
}

function ReachCopy({ lang, which, enter, still }: { lang: Lang; which: 'mission' | 'vision'; enter: MotionValue<number>; still: boolean }) {
  const s = COPY[which]
  const labelOpacity = useTransform(enter, [0.05, 0.3], [0, 1])
  const labelY = useTransform(enter, [0.05, 0.3], [16, 0])
  const bodyOpacity = useTransform(enter, [0.62, 0.88], [0, 1])
  const bodyY = useTransform(enter, [0.62, 0.88], [16, 0])
  return (
    <>
      <motion.h2 className="iti-eyebrow iti-eyebrow-light" style={still ? undefined : { opacity: labelOpacity, y: labelY }}>
        {s.eyebrow[lang]}
      </motion.h2>
      <div className="mt-6">
        <Statement text={s.headline[lang]} p={enter} range={[0.2, 0.72]} still={still} accent={s.accent[lang]} className="iti-reach-statement" />
      </div>
      <motion.p className="iti-reach-body mt-6" style={still ? undefined : { opacity: bodyOpacity, y: bodyY }}>
        {s.body[lang]}
      </motion.p>
    </>
  )
}

function PurposeReach({ lang }: { lang: Lang }) {
  const still = !!useReducedMotion()
  const vision = useBand()
  const mission = useBand()
  // the line between the two: down from the Vision, back across the stage, down to the Mission
  const down = useTransform(vision.pass, [0.42, 0.62], [0, 1])
  const across = useTransform(mission.enter, [0, 0.4], [0, 1])
  const arrive = useTransform(mission.enter, [0.4, 0.7], [0, 1])
  const line = (v: MotionValue<number>, axis: 'scaleX' | 'scaleY') => (still ? undefined : { [axis]: v })

  return (
    <section id="vision" className="iti-reach relative isolate overflow-hidden text-white" aria-label={`${COPY.vision.eyebrow[lang]} · ${COPY.mission.eyebrow[lang]}`}>
      <div className="iti-purpose-seam absolute inset-x-0 top-0 z-10 h-28" />

      {/* ---- Vision: the ship at its berth running off the near edge, the statement on the far side ---- */}
      <div ref={vision.ref} className="iti-reach-band">
        <ReachPlate k="purpose-ship" side="start" sizes="(min-width: 1024px) 84vw, 136vw" enter={vision.enter} pass={vision.pass} still={still} />
        <div className="iti-reach-grid">
          <div className="iti-reach-copy is-far">
            <div className="max-lg:hidden flex-1" />
            <ReachCopy lang={lang} which="vision" enter={vision.enter} still={still} />
            <div className="relative flex-1 max-lg:hidden" aria-hidden>
              <motion.span className="iti-reach-line absolute start-[7px] top-10 bottom-0 w-px origin-top" style={line(down, 'scaleY')} />
            </div>
          </div>
        </div>
      </div>

      {/* ---- Mission: the statement at the reading edge, the plant at dusk running off the far edge ---- */}
      <div ref={mission.ref} className="iti-reach-band is-second">
        <ReachPlate k="purpose-works" side="end" sizes="(min-width: 1024px) 96vw, 112vw" enter={mission.enter} pass={mission.pass} still={still} />
        <div className="iti-reach-grid">
          {/* the line comes back across the stage along the seam between the two, from the Vision's column to the Mission's */}
          <motion.span className="iti-reach-line iti-reach-across max-lg:hidden origin-right rtl:origin-left" style={line(across, 'scaleX')} aria-hidden />
          <div className="iti-reach-copy is-near">
            <div className="relative flex-1 max-lg:hidden" aria-hidden>
              <motion.span className="iti-reach-line absolute start-[7px] top-0 bottom-10 w-px origin-top" style={line(arrive, 'scaleY')} />
            </div>
            <ReachCopy lang={lang} which="mission" enter={mission.enter} still={still} />
            <div className="max-lg:hidden flex-1" />
          </div>
        </div>
      </div>
      <Thread from="calc(100% - 5rem)" />
    </section>
  )
}

/* ---------- Version 15 — From Production to Global Reach ---------- */
/* One stage, one story told in two shapes. The Mission stands beside the silos: a vertical, architectural mass cut out  */
/* of its sky and built up out of the navy. The Vision opens beside the port: the same stage widening into a horizon.     */
/* The change between them is a single mask. The port first appears in the tall slot the silos stood in, and that slot    */
/* opens sideways and settles into a wide band — vertical becoming horizontal, production becoming reach.                 */
/* The stage is held while this plays (the scroll is the timeline), and three depths drift at three speeds.              */

/** a statement that arrives word by word, each word rising a little into place; driven by the scroll, not a clock */
function ScrollRise({ text, accent, p, range, still, className }: { text: string; accent?: string; p: MotionValue<number>; range: Range; still: boolean; className: string }) {
  const words = text.split(' ')
  const hot = accentMask(text, accent)
  const step = (range[1] - range[0]) / (words.length + 2)
  return (
    <p className={className}>
      {words.map((w, i) => (
        <Fragment key={i}>
          {still ? (
            <span className={hot[i] ? 'iti-purpose-accent' : undefined}>{w}</span>
          ) : (
            <RiseWord word={w} p={p} from={range[0] + i * step} to={range[0] + (i + 3) * step} className={hot[i] ? 'iti-purpose-accent' : undefined} />
          )}
          {i < words.length - 1 ? ' ' : ''}
        </Fragment>
      ))}
    </p>
  )
}

function RiseWord({ word, p, from, to, className }: { word: string; p: MotionValue<number>; from: number; to: number; className?: string }) {
  const opacity = useTransform(p, [from, to], [0, 1])
  const y = useTransform(p, [from, to], ['0.42em', '0em'])
  return (
    <motion.span className={`inline-block ${className ?? ''}`} style={{ opacity, y }}>
      {word}
    </motion.span>
  )
}

function SpanCopy({
  lang,
  which,
  p,
  beats,
  still,
  numbered = true,
}: {
  lang: Lang
  which: 'mission' | 'vision'
  p: MotionValue<number>
  /** when the label, the statement and the supporting line arrive, as shares of the held scroll */
  beats: { label: Range; words: Range; body: Range }
  still: boolean
  /** 01 / 02 before the label; without it the label carries the section's usual copper rule */
  numbered?: boolean
}) {
  const s = COPY[which]
  const labelOpacity = useTransform(p, beats.label, [0, 1])
  const labelY = useTransform(p, beats.label, [14, 0])
  const bodyOpacity = useTransform(p, beats.body, [0, 1])
  const bodyY = useTransform(p, beats.body, [14, 0])
  return (
    <>
      <motion.h2 className={`iti-eyebrow iti-eyebrow-light ${numbered ? 'iti-purpose-eyebrow' : ''}`} style={still ? undefined : { opacity: labelOpacity, y: labelY }}>
        {numbered && (
          <>
            <span dir="ltr">{which === 'mission' ? '01' : '02'}</span>
            <span aria-hidden className="h-px w-6 bg-white/30" />
          </>
        )}
        {s.eyebrow[lang]}
      </motion.h2>
      <div className="mt-7">
        <ScrollRise text={s.headline[lang]} accent={s.accent[lang]} p={p} range={beats.words} still={still} className="iti-span-statement" />
      </div>
      <motion.p className="iti-span-body mt-7" style={still ? undefined : { opacity: bodyOpacity, y: bodyY }}>
        {s.body[lang]}
      </motion.p>
    </>
  )
}

/** the silos' own proportions, so their box hugs the cut-out (see scripts/build-embeds.mjs) */
const SILOS_ASPECT = (embedAspect as Record<string, number>)['embed-silos'] ?? 1.17

function PurposeSpan({ lang }: { lang: Lang }) {
  const still = !!useReducedMotion()
  const { ref, p } = usePinned()
  // the silos are already going up as the stage scrolls into place, so it never arrives empty
  const { scrollYProgress: arrive } = useScroll({ target: ref, offset: ['start 0.9', 'start 0.05'] })
  const art = useRef<HTMLDivElement | null>(null)
  const rise = useSpring(useTransform(arrive, [0, 1], [0, 1]), { stiffness: 80, damping: 24, mass: 0.7 })
  const open = useSpring(useTransform(p, [0.42, 0.68], [0, 1]), { stiffness: 110, damping: 28, mass: 0.6 })
  useMotionValueEvent(rise, 'change', (v) => art.current?.style.setProperty('--rv', v.toFixed(4)))
  useMotionValueEvent(open, 'change', (v) => art.current?.style.setProperty('--op', v.toFixed(4)))

  // three depths, three speeds: the ground light, the silos, the port
  const glowY = useTransform(p, [0, 1], ['0%', '-10%'])
  const silosY = useTransform(p, [0, 0.62], ['1.5%', '-3.5%'])
  const silosOut = useTransform(p, [0.46, 0.6], [1, 0])
  const silosScale = useTransform(p, [0.42, 0.62], [1, 1.05])
  const portX = useTransform(p, [0.42, 1], ['3%', '-2%'])
  const portScale = useTransform(p, [0.42, 0.74], [1.1, 1])
  // the Mission leaves as the slot opens
  const missionOut = useTransform(p, [0.4, 0.5], [1, 0])
  const missionY = useTransform(p, [0.4, 0.5], [0, -28])

  if (still) {
    // reduced motion: nothing is held and nothing moves — the two statements one under the other, each beside its picture
    return (
      <section id="vision" className="iti-span is-still relative isolate overflow-hidden text-white" aria-label={`${COPY.mission.eyebrow[lang]} · ${COPY.vision.eyebrow[lang]}`}>
        <div className="iti-purpose-seam absolute inset-x-0 top-0 z-10 h-28" />
        <div className="iti-span-art" style={{ '--rv': 1, '--op': 0 } as unknown as CSSProperties} aria-hidden>
          <div className="iti-span-silos" style={{ aspectRatio: SILOS_ASPECT }}>
            <Picture k="embed-silos" sizes="60vw" className="h-full w-full object-contain object-[right_bottom]" />
          </div>
        </div>
        <div className="iti-span-grid py-32">
          <div className="lg:col-span-5">
            <SpanCopy lang={lang} which="mission" p={p} beats={{ label: [0, 1], words: [0, 1], body: [0, 1] }} still />
          </div>
          <div className="mt-24 lg:col-span-5 lg:col-start-8 lg:mt-40">
            <SpanCopy lang={lang} which="vision" p={p} beats={{ label: [0, 1], words: [0, 1], body: [0, 1] }} still />
          </div>
        </div>
      </section>
    )
  }

  return (
    <section id="vision" ref={ref} className="iti-span-track relative h-[290svh] text-white" aria-label={`${COPY.mission.eyebrow[lang]} · ${COPY.vision.eyebrow[lang]}`}>
      <div className="iti-span sticky top-0 isolate h-[100svh] overflow-hidden">
        <div className="iti-purpose-seam absolute inset-x-0 top-0 z-10 h-28" />

        {/* ---- the picture plane: drawn for a left-to-right page and mirrored whole for Arabic ---- */}
        <div ref={art} className="iti-span-art" aria-hidden>
          <motion.div className="iti-span-glow" style={{ y: glowY }} />
          {/* the port: first seen through the slot the silos stood in, then opened into a horizon */}
          <div className="iti-span-port">
            <motion.div className="iti-span-port-art" style={{ x: portX, scale: portScale }}>
              <Picture k="purpose-harbour" sizes="130vw" className="h-full w-full object-cover" />
            </motion.div>
          </div>
          {/* the silos: cut from their sky, built up from the ground */}
          <motion.div className="iti-span-silos" style={{ aspectRatio: SILOS_ASPECT, y: silosY, opacity: silosOut, scale: silosScale }}>
            <Picture k="embed-silos" sizes="(min-width: 1024px) 60vw, 90vw" className="h-full w-full object-contain object-[right_bottom]" />
          </motion.div>
        </div>

        {/* ---- the words: the Mission at the reading edge, the Vision on the far side ---- */}
        <div className="iti-span-grid h-full">
          <motion.div className="iti-span-copy lg:col-span-5" style={{ opacity: missionOut, y: missionY }}>
            <SpanCopy lang={lang} which="mission" p={p} beats={{ label: [0, 0.06], words: [0.03, 0.24], body: [0.2, 0.3] }} still={false} />
          </motion.div>
          <div className="iti-span-copy is-second lg:col-span-5 lg:col-start-8">
            <SpanCopy lang={lang} which="vision" p={p} beats={{ label: [0.6, 0.68], words: [0.64, 0.84], body: [0.8, 0.9] }} still={false} />
          </div>
        </div>
        <Thread from="90%" />
      </div>
    </section>
  )
}

/* ---------- Version 16 — Industrial Precision & Connectivity ---------- */
/* Two aerial photographs, seen through three apertures. For the Mission the apertures are three upright bars, their     */
/* tops cut along one line that climbs across them: silos, production, vertical. For the Vision the same three turn      */
/* onto their sides and become three long strips, their ends cut along one line that runs away to the far edge: a berth, */
/* a ship, reach. The cut is always the same angle — the slope of the roof in the Group's mark (ITI_SLOPE in the CSS) —  */
/* so the shapes belong to the identity without drawing the mark itself.                                                 */
/* Nothing here is decoration: there are no frames, lines or patterns, only the photograph, the navy between the         */
/* apertures, and the type in the open ground they leave. The stage is held while the three apertures turn, one after    */
/* the other, and each photograph eases back in scale as it settles.                                                     */

/** one aperture's share of a 0 → 1 movement: each starts a little after the one before it */
const stagger = (v: number, i: number, lag: number) => Math.max(0, Math.min(1, (v - i * lag) / (1 - 2 * lag)))

function PrecisionPlane({ still, grow, turn, zoom }: { still?: { turn: 0 | 1 }; grow?: MotionValue<number>; turn?: MotionValue<number>; zoom?: MotionValue<number> }) {
  const el = useRef<HTMLDivElement | null>(null)
  const set = (name: string, v: number) => el.current?.style.setProperty(name, v.toFixed(4))
  const write = (g: number, t: number, z: number) => {
    for (let i = 0; i < 3; i++) {
      set(`--g${i + 1}`, stagger(g, i, 0.16))
      set(`--t${i + 1}`, stagger(t, i, 0.14))
    }
    set('--z', z)
  }
  useEffect(() => {
    if (still) write(1, still.turn, 1)
    else write(grow?.get() ?? 0, turn?.get() ?? 0, zoom?.get() ?? 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const noop = useMotionValue(0)
  useMotionValueEvent(grow ?? noop, 'change', (g) => !still && write(g, turn?.get() ?? 0, zoom?.get() ?? 0))
  useMotionValueEvent(turn ?? noop, 'change', (t) => !still && write(grow?.get() ?? 1, t, zoom?.get() ?? 0))
  useMotionValueEvent(zoom ?? noop, 'change', (z) => !still && write(grow?.get() ?? 1, turn?.get() ?? 0, z))
  return (
    <div ref={el} className="iti-prec-plane" aria-hidden>
      {[1, 2, 3].map((n) => (
        <div key={n} className={`iti-prec-aperture is-${n}`}>
          {/* the berth lies under the silos in every aperture; the silos clear as that aperture turns */}
          <div className="iti-prec-photo is-berth">
            <Picture k="purpose-berth" sizes="(min-width: 1024px) 82vw, 130vw" className="h-full w-full object-cover" />
          </div>
          <div className="iti-prec-photo is-ring">
            <Picture k="purpose-ring" sizes="(min-width: 1024px) 60vw, 110vw" className="h-full w-full object-cover" />
          </div>
        </div>
      ))}
    </div>
  )
}

function PurposePrecision({ lang }: { lang: Lang }) {
  const still = !!useReducedMotion()
  const { ref, p } = usePinned()
  // the bars are already rising as the stage scrolls into place
  const { scrollYProgress: arrive } = useScroll({ target: ref, offset: ['start 0.85', 'start 0'] })
  const grow = useSpring(arrive, { stiffness: 90, damping: 26, mass: 0.6 })
  const turn = useSpring(useTransform(p, [0.4, 0.72], [0, 1]), { stiffness: 120, damping: 30, mass: 0.6 })
  const zoom = useTransform(p, [0, 0.4, 0.42, 1], [0, 1, 0, 1])
  const missionOut = useTransform(p, [0.38, 0.47], [1, 0])
  const missionY = useTransform(p, [0.38, 0.47], [0, -24])
  const label = `${COPY.mission.eyebrow[lang]} · ${COPY.vision.eyebrow[lang]}`

  if (still) {
    // reduced motion: nothing is held and nothing turns — each statement with its own three apertures, one under the other
    return (
      <section id="vision" className="iti-prec-track relative text-white" aria-label={label}>
        <div className="iti-prec relative isolate h-[100svh] overflow-hidden">
          <div className="iti-purpose-seam absolute inset-x-0 top-0 z-10 h-28" />
          <PrecisionPlane still={{ turn: 0 }} />
          <div className="iti-prec-grid h-full">
            <div className="iti-prec-copy lg:col-span-5">
              <SpanCopy lang={lang} which="mission" p={p} beats={{ label: [0, 1], words: [0, 1], body: [0, 1] }} still />
            </div>
          </div>
        </div>
        <div className="iti-prec relative isolate h-[100svh] overflow-hidden">
          <PrecisionPlane still={{ turn: 1 }} />
          <div className="iti-prec-grid h-full">
            <div className="iti-prec-copy is-second lg:col-span-5 lg:col-start-8">
              <SpanCopy lang={lang} which="vision" p={p} beats={{ label: [0, 1], words: [0, 1], body: [0, 1] }} still />
            </div>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section id="vision" ref={ref} className="iti-prec-track relative h-[290svh] text-white" aria-label={label}>
      <div className="iti-prec sticky top-0 isolate h-[100svh] overflow-hidden">
        <div className="iti-purpose-seam absolute inset-x-0 top-0 z-10 h-28" />
        <PrecisionPlane grow={grow} turn={turn} zoom={zoom} />
        <div className="iti-prec-grid h-full">
          <motion.div className="iti-prec-copy lg:col-span-5" style={{ opacity: missionOut, y: missionY }}>
            <SpanCopy lang={lang} which="mission" p={p} beats={{ label: [0, 0.06], words: [0.03, 0.24], body: [0.2, 0.3] }} still={false} />
          </motion.div>
          <div className="iti-prec-copy is-second lg:col-span-5 lg:col-start-8">
            <SpanCopy lang={lang} which="vision" p={p} beats={{ label: [0.64, 0.72], words: [0.68, 0.87], body: [0.84, 0.93] }} still={false} />
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---------- Version 17 — One Continuous Industrial Story ---------- */
/* One held frame, two shots, cut like a film. It opens on the ship at its berth, standing in the far side of the        */
/* frame, with the Vision set against the navy beside it. As the page is scrolled the camera keeps pushing in and        */
/* begins to travel; a soft-edged wipe crosses the frame in the same direction and the plant at dusk comes through it,   */
/* standing in the far two thirds of the frame. The Mission is set where the Vision stood.                               */
/* The scroll is the only clock: nothing plays on its own, and the frame is held for little more than one screen.        */
/* Below desktop width, and for anyone who asks for reduced motion, nothing is held: the two statements are set one      */
/* under the other, each with its photograph.                                                                            */
/* 2026-12-02, at the client's request: the photographs are the two chosen for version 14 (the ship in place of the port */
/* at night), the statements carry no numbers, and the Vision comes first — the film used to run plant, then port.       */
/* 2026-12-03: the ship is the client's re-framing of it (bow up, open sea on the near side) and fills the frame as the   */
/* plant does: the Vision is set on the open water, the ship stands in the far third.                                    */

const STORY_SHOTS = {
  works: { k: 'purpose-works', sizes: '(min-width: 1024px) 82vw, 190vw' },
  terminal: { k: 'purpose-ship', sizes: '(min-width: 1024px) 114vw, 150vw' },
} as const

function useMatch(query: string) {
  const [on, setOn] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches)
  useEffect(() => {
    const m = window.matchMedia(query)
    const sync = () => setOn(m.matches)
    sync()
    m.addEventListener('change', sync)
    return () => m.removeEventListener('change', sync)
  }, [query])
  return on
}

/** one shot: the frame it is seen through (which blends its edges into the navy) and the camera inside it */
function StoryShot({ which, style, cam }: { which: keyof typeof STORY_SHOTS; style?: MotionStyle; cam?: MotionStyle }) {
  const shot = STORY_SHOTS[which]
  return (
    <motion.div className={`iti-story-shot is-${which}`} style={style}>
      <motion.div className="iti-story-cam" style={cam}>
        <Picture k={shot.k} sizes={shot.sizes} className="h-full w-full object-cover" />
      </motion.div>
    </motion.div>
  )
}

const STORY_SET = { label: [0, 1], words: [0, 1], body: [0, 1] }

/** the film: desktop, motion allowed */
function StoryFilm({ lang }: { lang: Lang }) {
  const { ref, p } = usePinned()
  // the opening shot and the Vision come up while the frame is still scrolling into place, so it never arrives empty
  const { scrollYProgress: arrive } = useScroll({ target: ref, offset: ['start 0.85', 'start 0.1'] })
  // one eased reading of the scroll drives picture and type alike, so they cannot drift apart
  const film = useSpring(p, { stiffness: 140, damping: 32, mass: 0.5 })
  const plane = useRef<HTMLDivElement | null>(null)
  const wipe = useTransform(film, [0.28, 0.62], [0, 1])
  useMotionValueEvent(wipe, 'change', (v) => plane.current?.style.setProperty('--wipe', v.toFixed(4)))
  useEffect(() => {
    plane.current?.style.setProperty('--wipe', wipe.get().toFixed(4))
  }, [wipe])

  // the ship: a slow push-in from the moment it appears, then the camera starts to travel
  const shipIn = useTransform(arrive, [0.05, 0.7], [0, 1])
  const shipOut = useTransform(film, [0.46, 0.62], [1, 0])
  const shipOpacity = useTransform([shipIn, shipOut], ([a, b]: number[]) => Math.min(a, b))
  const shipScale = useTransform([arrive, film], ([a, f]: number[]) => 1 + 0.03 * a + 0.07 * Math.min(1, f / 0.62))
  const shipX = useTransform(film, [0.28, 0.62], ['0%', '-4%'])
  const shipY = useTransform(arrive, [0, 1], ['3%', '0%'])
  // the plant: arrives still travelling the same way, and keeps pulling back to the end
  const plantX = useTransform(film, [0.28, 0.72], ['5%', '0%'])
  const plantScale = useTransform(film, [0.28, 1], [1.13, 1.02])
  // the words sit nearer than the picture: they drift a little on their own, and the Vision leaves ahead of the wipe
  const visionOpacity = useTransform(film, [0.34, 0.44], [1, 0])
  const visionY = useTransform(film, [0, 0.34, 0.44], [0, -10, -34])
  const reelA = useTransform(film, [0, 0.45], [0, 1])
  const reelB = useTransform(film, [0.45, 0.96], [0, 1])

  return (
    <section id="vision" ref={ref} className="iti-story-track relative h-[240svh] text-white" aria-label={`${COPY.vision.eyebrow[lang]} · ${COPY.mission.eyebrow[lang]}`}>
      <div className="iti-story sticky top-0 isolate h-[100svh] overflow-hidden">
        <div className="iti-purpose-seam absolute inset-x-0 top-0 z-10 h-28" />

        {/* ---- the picture plane: laid out for a left-to-right page and mirrored whole for Arabic ---- */}
        <div ref={plane} className="iti-story-plane" aria-hidden>
          <StoryShot which="terminal" style={{ opacity: shipOpacity }} cam={{ scale: shipScale, x: shipX, y: shipY }} />
          <div className="iti-story-wipe">
            <StoryShot which="works" cam={{ scale: plantScale, x: plantX }} />
          </div>
          <div className="iti-story-veil" />
        </div>

        {/* ---- the words: one place in the frame, the Mission taking over where the Vision stood ---- */}
        <div className="iti-story-grid h-full">
          <motion.div className="iti-story-copy" style={{ opacity: visionOpacity, y: visionY }}>
            <SpanCopy numbered={false} lang={lang} which="vision" p={arrive} beats={{ label: [0.36, 0.56], words: [0.46, 0.94], body: [0.84, 1] }} still={false} />
          </motion.div>
          <div className="iti-story-copy">
            <SpanCopy numbered={false} lang={lang} which="mission" p={film} beats={{ label: [0.52, 0.6], words: [0.56, 0.78], body: [0.74, 0.84] }} still={false} />
          </div>
          {/* where we are in the film: two short hairlines, the copper filling as it plays */}
          <div className="iti-story-reel" aria-hidden>
            <span>
              <motion.i style={{ scaleX: reelA }} />
            </span>
            <span>
              <motion.i style={{ scaleX: reelB }} />
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}

/** the order the two statements are told in, in this version: the Vision first */
const STORY_ORDER = ['vision', 'mission'] as const

/** the same story with nothing held: phones, tablets, short windows and reduced motion */
function StoryFlat({ lang, still }: { lang: Lang; still: boolean }) {
  const p = useMotionValue(1)
  return (
    <section id="vision" className="iti-story is-flat relative isolate overflow-hidden text-white" aria-label={`${COPY.vision.eyebrow[lang]} · ${COPY.mission.eyebrow[lang]}`}>
      <div className="iti-purpose-seam absolute inset-x-0 top-0 z-10 h-28" />
      {STORY_ORDER.map((which) => {
        const copy = <SpanCopy numbered={false} lang={lang} which={which} p={p} beats={STORY_SET} still />
        return (
          <div key={which} className={`iti-story-scene is-${which}`}>
            <div className="iti-story-grid">{still ? <div className="iti-story-copy">{copy}</div> : <Reveal className="iti-story-copy">{copy}</Reveal>}</div>
            <div className="iti-story-plane" aria-hidden>
              <StoryShot which={which === 'mission' ? 'works' : 'terminal'} />
              <div className="iti-story-veil" />
            </div>
          </div>
        )
      })}
    </section>
  )
}

function PurposeStory({ lang }: { lang: Lang }) {
  const still = !!useReducedMotion()
  // the frame is only held where there is room for it: a desktop-width window that is not too short
  const roomy = useMatch('(min-width: 1024px) and (min-height: 560px)')
  return roomy && !still ? <StoryFilm lang={lang} /> : <StoryFlat lang={lang} still={still} />
}

/** Vision & Mission — the version comes from the address (?purpose=N); 14 is the one the client chose.
 *  Numbers are stable: a version that is dropped keeps its number retired (1–12), so "version 15" always means the same design. */
export function ItiVision({ lang }: { lang: Lang }) {
  const v = useVariant('purpose')
  if (v === 13) return <PurposeLight lang={lang} />
  if (v === 15) return <PurposeSpan lang={lang} />
  if (v === 16) return <PurposePrecision lang={lang} />
  if (v === 17) return <PurposeStory lang={lang} />
  return <PurposeReach lang={lang} />
}
