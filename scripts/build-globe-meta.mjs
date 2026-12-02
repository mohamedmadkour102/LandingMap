/**
 * Works out, once, what the map used to work out in every visitor's browser each time the page loaded.
 *
 *   node scripts/build-globe-meta.mjs
 *
 * For every country outline in src/versions/iti/geo/regions.topo.json: the point at its centre and how far its
 * outline reaches from there (the map uses both to decide which countries can be on screen). These are the same
 * d3 calls, in the same order, that ItiFootprint.tsx made at start-up — about 45 ms of arithmetic on a laptop, four
 * times that on a phone, blocking the page while it ran. The numbers are written to regions.meta.json, one row per
 * country in the file's own order, and the map reads them instead.
 *
 * The file also records a fingerprint of the outlines it was computed from (`source`: the SHA-1 of regions.topo.json).
 * The build compares that with the outlines actually present every time it starts (vite.config.ts) and runs this
 * again by itself when they differ — so a changed outline can never be drawn with a stale centre, even when the
 * number of countries stays the same. There is nothing to remember to run by hand.
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { geoBounds, geoCentroid, geoDistance } from 'd3'
import { feature } from 'topojson-client'

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/versions/iti/geo')
const TOPO = path.join(DIR, 'regions.topo.json')
const META = path.join(DIR, 'regions.meta.json')

export const fingerprintOf = (buf) => crypto.createHash('sha1').update(buf).digest('hex')

/** true when regions.meta.json was computed from the regions.topo.json that is on disk now */
export function globeMetaIsCurrent() {
  if (!fs.existsSync(META)) return false
  try {
    return JSON.parse(fs.readFileSync(META, 'utf8')).source === fingerprintOf(fs.readFileSync(TOPO))
  } catch {
    return false
  }
}

export function buildGlobeMeta() {
  const raw = fs.readFileSync(TOPO)
  const topo = JSON.parse(raw.toString('utf8'))
  const rows = feature(topo, topo.objects.countries).features.map((f) => {
    const [clng, clat] = geoCentroid(f)
    const [[w, s], [e, n]] = geoBounds(f)
    const reach = Math.max(geoDistance([clng, clat], [w, s]), geoDistance([clng, clat], [e, n]), geoDistance([clng, clat], [w, n]), geoDistance([clng, clat], [e, s]))
    return [clng, clat, Math.min(Math.PI, reach)]
  })
  fs.writeFileSync(META, JSON.stringify({ source: fingerprintOf(raw), rows }))
  return rows.length
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(`${buildGlobeMeta()} countries → src/versions/iti/geo/regions.meta.json`)
}
