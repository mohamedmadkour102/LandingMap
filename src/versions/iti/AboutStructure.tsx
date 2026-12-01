import { useState, type ReactNode, type RefObject } from 'react'
import { motion, useMotionTemplate, useScroll, useTransform, type MotionValue } from 'framer-motion'
import { ICON_SHAPES, WORDMARK } from './ItiLogo'

/* ------------------------------------------------------------------ */
/* About — the Group's full logo as a built object: the symbol's four */
/* plates and the wordmark under it all have real thickness, stand a  */
/* little apart in depth, and lean and cast shadows as the pointer    */
/* moves over the section.                                            */
/* The faces are the logo's two official blues, flat and unshaded —   */
/* the depth is told only by the sides and the shadows, so the logo   */
/* reads in its own colours (the client's note on the first 3D mark,  */
/* whose lit faces had drifted from them).                            */
/* ------------------------------------------------------------------ */

type Pt = [number, number]

const pts = (s: string): Pt[] => {
  const n = s.trim().split(/\s+/).map(Number)
  const out: Pt[] = []
  for (let i = 0; i < n.length; i += 2) out.push([n[i], n[i + 1]])
  return out
}

/** Plate thickness, in the official vector's units (light falls from the upper left) */
const DEPTH: Pt = [11, 13]
/** the wordmark's letters are thin strokes, so they are cut from a thinner sheet */
const WORD_DEPTH: Pt = [5, 6]
const WORD_STEPS = 5

/** the whole lockup — symbol above, wordmark below — with air for the thickness and the shadows */
const FRAME = '-14 -14 966 1050'

/* The official roof polygon, cut where the stem leaves the cap: together they redraw it exactly */
const ROOF_CAP = pts(
  '790.14 210.18 461.07 0 131.79 210.18 132.25 210.73 131.79 210.73 131.79 326.41 263.26 326.41 263.26 266.16 352.87 211.84 569.05 211.79 658.66 266.16 658.66 326.41 790.14 326.41 790.14 210.73 789.68 210.73',
)
/** the stem starts inside the cap, so the two plates never show a seam */
const STEM = pts('352.87 190 352.87 741.76 460.85 810.71 569.05 741.76 569.05 190')
const PILLAR_R = pts(ICON_SHAPES[1])
const PILLAR_L = pts(ICON_SHAPES[2])

const toAttr = (p: Pt[]) => p.map(([x, y]) => `${x} ${y}`).join(' ')

/** Side faces of an extruded plate: only the edges that face the extrusion, shaded by how far they turn from the light */
function sideFaces(poly: Pt[], hidden: number[] = []) {
  let area = 0
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i]
    const [x2, y2] = poly[(i + 1) % poly.length]
    area += x1 * y2 - x2 * y1
  }
  const out: { d: string; down: number }[] = []
  for (let i = 0; i < poly.length; i++) {
    if (hidden.includes(i)) continue
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    const ex = b[0] - a[0]
    const ey = b[1] - a[1]
    const len = Math.hypot(ex, ey)
    if (len < 2) continue
    const nx = (area > 0 ? ey : -ey) / len
    const ny = (area > 0 ? -ex : ex) / len
    if (nx * DEPTH[0] + ny * DEPTH[1] <= 0) continue
    const [dx, dy] = DEPTH
    out.push({
      d: `M${a[0]} ${a[1]}L${b[0]} ${b[1]}L${b[0] + dx} ${b[1] + dy}L${a[0] + dx} ${a[1] + dy}Z`,
      down: Math.max(0, Math.min(1, ny)),
    })
  }
  return out
}

type Part = {
  key: string
  poly: Pt[]
  hiddenEdges?: number[]
  material: 'steel' | 'navy'
  /** how much the plate leans with the pointer, relative to the others */
  depth: number
}

/* back to front: the columns, the core, then the cap — the nearer the plate, the further it leans */
const PARTS: Part[] = [
  { key: 'pillar-l', poly: PILLAR_L, material: 'navy', depth: 0.25 },
  { key: 'pillar-r', poly: PILLAR_R, material: 'navy', depth: 0.25 },
  { key: 'stem', poly: STEM, hiddenEdges: [4], material: 'steel', depth: 0.55 },
  { key: 'roof', poly: ROOF_CAP, hiddenEdges: [8], material: 'steel', depth: 1 },
]
/** the wordmark stands with the columns, behind the core and the cap */
const WORD_LEAN = 0.3

/* the face is the official colour, flat; only the sides are shaded */
const MATERIAL = {
  steel: {
    face: 'var(--iti-steel)',
    sideLit: 'color-mix(in oklab, var(--iti-steel) 48%, var(--iti-navy))',
    sideShade: 'var(--iti-navy)',
  },
  navy: {
    face: 'var(--iti-navy)',
    sideLit: 'color-mix(in oklab, var(--iti-navy) 82%, #000)',
    sideShade: 'color-mix(in oklab, var(--iti-navy) 62%, #000)',
  },
} as const

function Plate({ part }: { part: Part }) {
  const m = MATERIAL[part.material]
  const faces = sideFaces(part.poly, part.hiddenEdges)
  return (
    <svg viewBox={FRAME} className="absolute inset-0 h-full w-full overflow-visible">
      {/* thickness */}
      {faces.map((f, i) => (
        <path key={i} d={f.d} style={{ fill: `color-mix(in oklab, ${m.sideShade} ${Math.round(f.down * 100)}%, ${m.sideLit})` }} stroke="none" />
      ))}
      {/* front plate */}
      <polygon points={toAttr(part.poly)} style={{ fill: m.face }} />
    </svg>
  )
}

/** "ITI GROUP" cut from a thinner sheet: the letters stepped back a few times in the side colour, then their face */
function Words() {
  const m = MATERIAL.navy
  const letters = WORDMARK.map((d) => <path key={d.slice(0, 18)} d={d} />)
  return (
    <svg viewBox={FRAME} className="absolute inset-0 h-full w-full overflow-visible">
      {Array.from({ length: WORD_STEPS }, (_, i) => {
        const k = (WORD_STEPS - i) / WORD_STEPS
        return (
          <g key={i} transform={`translate(${WORD_DEPTH[0] * k} ${WORD_DEPTH[1] * k})`} style={{ fill: m.sideShade }}>
            {letters}
          </g>
        )
      })}
      <g style={{ fill: m.face }}>{letters}</g>
    </svg>
  )
}

function Layer({ lean, px, py, still, children }: { lean: number; px: MotionValue<number>; py: MotionValue<number>; still: boolean; children: ReactNode }) {
  const x = useTransform(px, (v) => v * lean * 0.9)
  const y = useTransform(py, (v) => v * lean * 0.9)
  // the light sits opposite the pointer: each plate's shadow falls away from it, longer for the nearer plates
  const sx = useTransform(px, (v) => -v * lean * 0.8)
  const sy = useTransform(py, (v) => 6 + lean * 8 - v * lean * 0.8)
  const blur = 10 + lean * 12
  const shadow = useMotionTemplate`drop-shadow(${sx}px ${sy}px ${blur}px rgb(5 53 82 / ${0.12 + lean * 0.1}))`
  return (
    <motion.div className="absolute inset-0" style={still ? { filter: `drop-shadow(0 ${6 + lean * 8}px ${blur}px rgb(5 53 82 / ${0.12 + lean * 0.1}))` } : { x, y, filter: shadow }}>
      {children}
    </motion.div>
  )
}

export default function AboutStructure({
  reduce,
  sectionRef,
  px,
  py,
}: {
  reduce: boolean
  sectionRef: RefObject<HTMLElement | null>
  px: MotionValue<number>
  py: MotionValue<number>
}) {
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start end', 'end start'] })
  const drift = useTransform(scrollYProgress, [0, 0.5, 1], [18, 0, -18])
  // below desktop the logo shares a row with the eyebrow, so it must not drift into the headline
  const [wide] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches)
  // a few degrees at most: the logo turns towards the light, it never spins
  const rotateY = useTransform(px, (v) => v * -0.3)
  const rotateX = useTransform(py, (v) => v * 0.36)
  return (
    <motion.div
      className="pointer-events-none relative ms-auto -mb-5 aspect-[966/1050] h-28 sm:h-40 lg:absolute lg:end-10 lg:top-0 lg:mb-0 lg:h-[258px] xl:end-20 xl:h-[278px]"
      style={reduce || !wide ? undefined : { y: drift }}
      initial={reduce ? false : { opacity: 0 }}
      whileInView={{ opacity: 1 }}
      transition={{ duration: 0.9, ease: 'easeOut' }}
      viewport={{ once: true, margin: '-12% 0px' }}
      aria-hidden
    >
      <motion.div className="relative h-full w-full" style={reduce ? undefined : { rotateX, rotateY, transformPerspective: 1400 }}>
        <Layer lean={WORD_LEAN} px={px} py={py} still={reduce}>
          <Words />
        </Layer>
        {PARTS.map((p) => (
          <Layer key={p.key} lean={p.depth} px={px} py={py} still={reduce}>
            <Plate part={p} />
          </Layer>
        ))}
      </motion.div>
    </motion.div>
  )
}
