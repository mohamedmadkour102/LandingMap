/**
 * Can the turning globe skip d3's adaptive resampling without changing a single character of what it draws?
 *
 * While the globe idles the map re-projects the market countries every frame at precision 0.3. Resampling exists to
 * add points along long straight segments so they follow the sphere's curve; the outlines here are dense (1:50m) and
 * the globe is small, so it may never add any — in which case projecting without it (precision 0) gives the same
 * path strings for less than half the arithmetic.
 *
 * This checks it exhaustively for the state the idle spin is in (HOME: latitude 24°, radius 384, any longitude):
 * every 0.01° of a full turn, every market country, both ways, strings compared exactly.
 *
 *   node scripts/perf/geo-equiv.mjs      (from the project folder)
 */
import fs from 'node:fs'
import { geoOrthographic, geoPath } from 'd3'
import { feature } from 'topojson-client'

const topo = JSON.parse(fs.readFileSync('src/versions/iti/geo/regions.topo.json', 'utf8'))
const all = feature(topo, topo.objects.countries).features
const MARKET_ISO = ['818', '840', '616', '528', '380', '826', '682']
const markets = all.filter((f) => MARKET_ISO.includes(String(f.id)))
const W = 1000
const H = 860
const R = H / 2 - 46
const globe = (lng, precision) => geoOrthographic().rotate([-lng, -24]).scale(R).translate([W / 2, H / 2]).clipAngle(90).precision(precision)

let differing = 0
let compared = 0
let tA = 0
let tB = 0
let chars = 0
for (let i = 0; i < 36000; i++) {
  const lng = -180 + i * 0.01
  const a = geoPath(globe(lng, 0.3))
  const b = geoPath(globe(lng, 0))
  for (const f of markets) {
    let t = performance.now()
    const da = a(f) ?? ''
    tA += performance.now() - t
    t = performance.now()
    const db = b(f) ?? ''
    tB += performance.now() - t
    compared++
    chars += da.length
    if (da !== db) {
      differing++
      if (differing <= 3) console.log('differs at lng', lng.toFixed(2), 'country', f.id, 'lengths', da.length, db.length)
    }
  }
}
// the sphere's own outline is drawn every frame too
let sphereDiff = 0
for (let i = 0; i < 3600; i++) if (geoPath(globe(-180 + i * 0.1, 0.3))({ type: 'Sphere' }) !== geoPath(globe(-180 + i * 0.1, 0))({ type: 'Sphere' })) sphereDiff++
console.log(`market countries: ${markets.length}; paths compared: ${compared}; differing: ${differing}; sphere outlines differing: ${sphereDiff} of 3600`)
console.log(`time with resampling ${tA.toFixed(0)} ms, without ${tB.toFixed(0)} ms (${((1 - tB / tA) * 100).toFixed(0)}% less); average path ${Math.round(chars / compared)} characters`)
