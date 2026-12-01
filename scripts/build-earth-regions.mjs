/**
 * Sharp surfaces for the markets the map zooms far into.
 *
 * The globe's Earth (scripts/build-earth.mjs) is 4096 px around the world: about 11 px per degree. That is plenty for the
 * whole globe, but the camera closes in on a market until one degree is 30–50 screen pixels wide, and there the surface
 * shows its pixels. For those markets this script cuts the same picture out of NASA's full-resolution Blue Marble
 * (60 px per degree), grades it exactly like the globe, and writes it as one image per market. The map draws it over the
 * globe, in its place, while that market is open (see earthGL.ts).
 *
 *   node scripts/build-earth-regions.mjs [--preview=dir]
 *
 * Source (public domain, staged in scripts/.staged/earth-hi — not committed):
 *   world.topo.bathy.200407.3x21600x10800.jpg — NASA Blue Marble Next Generation with topography and bathymetry,
 *   July 2004, 21600×10800 equirectangular, 27.2 MB, from
 *   https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/july/
 *   (July, not another month: the globe's own picture is a summer one — a winter month puts snow over Europe and
 *   North America, and the region would not match the globe around it.)
 * Also read: the two sources of build-earth.mjs (for the ocean's depth range and the relief), and the finished
 * public/iti/earth/earth-4096.webp: each region keeps the globe's colour and adds only the finer detail, so the two
 * meet without a seam.
 *
 * Which markets, and how much of the Earth around each, is worked out from the map's own framing (the `frame` of each
 * market in src/versions/iti/content.ts, fitted the way ItiFootprint.tsx fits it) — nothing is entered by hand.
 *
 * Output: public/iti/earth/region-<market>.webp and src/versions/iti/earthRegions.json (the bounds of each).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import * as d3 from 'd3'
import { feature } from 'topojson-client'
import ts from 'typescript'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const HI = path.join(ROOT, 'scripts/.staged/earth-hi/world.topo.bathy.200407.3x21600x10800.jpg')
const SRC = path.join(ROOT, 'scripts/.staged/earth')
const OUT = path.join(ROOT, 'public/iti/earth')
const preview = process.argv.find((a) => a.startsWith('--preview='))?.slice(10)
const HI_PPD = 21600 / 360
const GLOBE_PPD = 4096 / 360

/* ---------- the map's framing, as in ItiFootprint.tsx ---------- */
const W = 1000
const H = 860
const CARD_SPACE = 430
const FRAME_PAD = 48
const CANVAS_PAD_X = 0.16
const CANVAS_PAD_Y = 0.22
const js = ts.transpileModule(fs.readFileSync(path.join(ROOT, 'src/versions/iti/content.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
const { MARKETS } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'))
const multiPoint = (pts) => ({ type: 'MultiPoint', coordinates: pts.map(([lat, lng]) => [lng, lat]) })
const fitView = (m, reserveCard) => {
  const [lng, lat] = d3.geoCentroid(multiPoint(m.frame))
  const p = d3
    .geoOrthographic()
    .rotate([-lng, -lat])
    .clipAngle(90)
    .fitExtent(
      [
        [FRAME_PAD, FRAME_PAD],
        [W - (reserveCard ? CARD_SPACE : FRAME_PAD), H - FRAME_PAD],
      ],
      multiPoint(m.frame),
    )
  return p
}

/**
 * What the canvas shows of the Earth when a market is open, as a longitude / latitude box.
 *
 * The desktop framing is used (the one that leaves room for the side card): it is the wider of the two, so it contains
 * the phone's. The canvas is sampled evenly and the box is taken between the 3rd and 97th percentiles of what it sees,
 * not the extremes: towards the pole a sliver in a corner of the screen spans a great many degrees of longitude, and
 * chasing it would spend most of the image on ground that fills a few pixels. Outside the box the globe's own surface
 * simply carries on.
 */
function boundsOf(m) {
  const p = fitView(m, true)
  const [tx, ty] = p.translate()
  const lons = []
  const lats = []
  const N = 90
  for (let a = 0; a <= N; a++) {
    for (let b = 0; b <= N; b++) {
      const x = -W * CANVAS_PAD_X + (W * (1 + 2 * CANVAS_PAD_X) * a) / N
      const y = -H * CANVAS_PAD_Y + (H * (1 + 2 * CANVAS_PAD_Y) * b) / N
      if (Math.hypot(x - tx, y - ty) >= p.scale() * 0.985) continue // off the disc, or on its foreshortened rim
      const ll = p.invert([x, y])
      if (!ll) continue
      lons.push(ll[0])
      lats.push(ll[1])
    }
  }
  lons.sort((u, v) => u - v)
  lats.sort((u, v) => u - v)
  const q = (arr, t) => arr[Math.min(arr.length - 1, Math.max(0, Math.round((arr.length - 1) * t)))]
  return { lon0: q(lons, 0.03), lon1: q(lons, 0.97), lat0: q(lats, 0.03), lat1: q(lats, 0.97), ppd: (p.scale() * Math.PI) / 180 }
}

/* ---------- shared grade (kept identical to build-earth.mjs) ---------- */
const mix = (a, b, t) => a + (b - a) * t
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)
const smooth = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0))
  return t * t * (3 - 2 * t)
}
const DEEP = [0.012, 0.09, 0.15]
const MID = [0.03, 0.17, 0.26]
const SHELF = [0.07, 0.235, 0.32]
const SHADOW = [0.06, 0.13, 0.17]
const LIGHT = [0.93, 0.8, 0.66]

/* the ocean's depth range: the same robust percentiles build-earth.mjs takes, from the same picture */
const GW = 4096
const GH = 2048
const land50 = JSON.parse(fs.readFileSync(path.join(ROOT, 'node_modules/world-atlas/land-50m.json'), 'utf8'))
const gProj = d3
  .geoEquirectangular()
  .scale(GW / (2 * Math.PI))
  .translate([GW / 2, GH / 2])
const gMask = await sharp(
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${GW}" height="${GH}"><rect width="100%" height="100%" fill="#000"/><path d="${d3.geoPath(gProj)(feature(land50, land50.objects.land))}" fill="#fff"/></svg>`),
  { limitInputPixels: false },
)
  .greyscale()
  .blur(0.9)
  .raw()
  .toBuffer()
const gBm = await sharp(path.join(SRC, 'blue-marble.jpg')).resize(GW, GH).removeAlpha().raw().toBuffer()
const hist = new Uint32Array(256)
for (let i = Math.round(GH / 6) * GW; i < Math.round((GH * 5) / 6) * GW; i += 7)
  if (gMask[i] < 8) hist[Math.round(0.2126 * gBm[i * 3] + 0.7152 * gBm[i * 3 + 1] + 0.0722 * gBm[i * 3 + 2])]++
const pct = (q) => {
  const total = hist.reduce((a, b) => a + b, 0)
  let acc = 0
  for (let v = 0; v < 256; v++) if ((acc += hist[v]) >= total * q) return v
  return 255
}
const deepL = pct(0.08)
const shallowL = pct(0.985)
console.log('ocean luminance range', deepL, shallowL)

const land10 = JSON.parse(fs.readFileSync(path.join(ROOT, 'node_modules/world-atlas/land-10m.json'), 'utf8'))
const landFeature = feature(land10, land10.objects.land)
const globe4k = await sharp(path.join(OUT, 'earth-4096.webp')).removeAlpha().raw().toBuffer()

fs.mkdirSync(OUT, { recursive: true })
if (preview) fs.mkdirSync(preview, { recursive: true })
const regions = {}

for (const m of MARKETS) {
  const b = boundsOf(m)
  // one degree on screen, in device pixels, on a large desktop at 1.3× — against what the globe's own texture offers
  const wanted = b.ppd * 1.25 * 1.3
  if (wanted < GLOBE_PPD * 1.6) {
    console.log(`${m.id.padEnd(8)} ${b.ppd.toFixed(1)} px/° on the map — the globe's own surface is enough, no region`)
    continue
  }
  const ppd = Math.min(HI_PPD, Math.ceil(wanted))
  // whole source pixels, a little beyond what the canvas can show
  const padLon = (b.lon1 - b.lon0) * 0.04
  const padLat = (b.lat1 - b.lat0) * 0.04
  const sx0 = Math.max(0, Math.floor((b.lon0 - padLon + 180) * HI_PPD))
  const sx1 = Math.min(21600, Math.ceil((b.lon1 + padLon + 180) * HI_PPD))
  const sy0 = Math.max(0, Math.floor((90 - (b.lat1 + padLat)) * HI_PPD))
  const sy1 = Math.min(10800, Math.ceil((90 - (b.lat0 - padLat)) * HI_PPD))
  const lon0 = sx0 / HI_PPD - 180
  const lon1 = sx1 / HI_PPD - 180
  const lat1 = 90 - sy0 / HI_PPD
  const lat0 = 90 - sy1 / HI_PPD
  let w = Math.round((lon1 - lon0) * ppd)
  let h = Math.round((lat1 - lat0) * ppd)
  const cap = 4096 / Math.max(w, h)
  if (cap < 1) {
    w = Math.round(w * cap)
    h = Math.round(h * cap)
  }
  const tppd = w / (lon1 - lon0)

  /* the picture */
  const bm = await sharp(HI, { limitInputPixels: false })
    .extract({ left: sx0, top: sy0, width: sx1 - sx0, height: sy1 - sy0 })
    .resize(w, h, { kernel: 'lanczos3', fit: 'fill' })
    .removeAlpha()
    .raw()
    .toBuffer()

  /* the coast: the finest land polygons, rasterised in this region's own frame */
  const scale = (tppd * 180) / Math.PI
  const proj = d3
    .geoEquirectangular()
    .scale(scale)
    .translate([(-lon0 * Math.PI * scale) / 180, (lat1 * Math.PI * scale) / 180])
    .clipExtent([
      [-4, -4],
      [w + 4, h + 4],
    ])
  const maskSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#000"/><path d="${d3.geoPath(proj)(landFeature)}" fill="#fff"/></svg>`
  const mask = await sharp(Buffer.from(maskSvg), { limitInputPixels: false }).greyscale().blur(0.8).raw().toBuffer()

  /* the relief: the same height map as the globe, enlarged; slopes are measured over the same ground distance */
  const HW = 2048
  const hx0 = Math.max(0, Math.floor(((lon0 + 180) / 360) * HW) - 2)
  const hx1 = Math.min(HW, Math.ceil(((lon1 + 180) / 360) * HW) + 2)
  const hy0 = Math.max(0, Math.floor(((90 - lat1) / 180) * (HW / 2)) - 2)
  const hy1 = Math.min(HW / 2, Math.ceil(((90 - lat0) / 180) * (HW / 2)) + 2)
  const hppd = HW / 360
  const hw = Math.round((hx1 - hx0) * (tppd / hppd))
  const hh = Math.round((hy1 - hy0) * (tppd / hppd))
  const offX = Math.round((lon0 + 180 - (hx0 / HW) * 360) * tppd)
  const offY = Math.round((90 - lat1 - (hy0 / (HW / 2)) * 180) * tppd)
  const height = await sharp(path.join(SRC, 'earth-topology.png'))
    .greyscale()
    .extract({ left: hx0, top: hy0, width: hx1 - hx0, height: hy1 - hy0 })
    .resize(hw, hh, { kernel: 'cubic', fit: 'fill' })
    .blur(Math.max(0.6, 1.2 * (tppd / GLOBE_PPD)))
    .extract({ left: Math.max(0, offX), top: Math.max(0, offY), width: w, height: h })
    .raw()
    .toBuffer()
  const step = Math.max(1, Math.round(tppd / GLOBE_PPD))

  const out = Buffer.alloc(w * h * 3)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const r = bm[i * 3] / 255
      const g = bm[i * 3 + 1] / 255
      const bl = bm[i * 3 + 2] / 255
      const L = 0.2126 * r + 0.7152 * g + 0.0722 * bl

      /* ----- land ----- */
      const xl = Math.max(0, x - step)
      const xr = Math.min(w - 1, x + step)
      const yu = Math.max(0, y - step)
      const yd = Math.min(h - 1, y + step)
      const dx = (height[y * w + xr] - height[y * w + xl]) / 255
      const dy = (height[yd * w + x] - height[yu * w + x]) / 255
      const shade = 1 + Math.max(-0.22, Math.min(0.18, (-dx * 0.7 - dy * 0.7) * 4.2))
      const Lc = L > 0.55 ? 0.55 + (L - 0.55) * 0.42 : L
      const k = L > 0 ? Lc / L : 1
      let lr = mix(r * k, Lc, 0.45)
      let lg = mix(g * k, Lc, 0.45)
      let lb = mix(bl * k, Lc, 0.45)
      const tone = smooth(0.12, 0.6, Lc)
      lr = mix(lr, mix(SHADOW[0], LIGHT[0], tone) * (0.4 + Lc), 0.22)
      lg = mix(lg, mix(SHADOW[1], LIGHT[1], tone) * (0.4 + Lc), 0.22)
      lb = mix(lb, mix(SHADOW[2], LIGHT[2], tone) * (0.4 + Lc), 0.22)
      const dim = 0.82 * shade
      lr *= dim
      lg *= dim
      lb *= dim

      /* ----- ocean ----- */
      const depth = 1 - clamp01((L * 255 - deepL) / Math.max(1, shallowL - deepL))
      const shelf = 0.8 * Math.pow(1 - depth, 2.6)
      const or = mix(mix(MID[0], DEEP[0], smooth(0.35, 1, depth)), SHELF[0], shelf)
      const og = mix(mix(MID[1], DEEP[1], smooth(0.35, 1, depth)), SHELF[1], shelf)
      const ob = mix(mix(MID[2], DEEP[2], smooth(0.35, 1, depth)), SHELF[2], shelf)

      const mk = mask[i] / 255
      out[i * 3] = Math.round(clamp01(mix(or, lr, mk)) * 255)
      out[i * 3 + 1] = Math.round(clamp01(mix(og, lg, mk)) * 255)
      out[i * 3 + 2] = Math.round(clamp01(mix(ob, lb, mk)) * 255)
    }
  }

  /* Take the globe's colour, add this picture's detail.
     NASA's full-resolution image is a different month and a different processing from the picture the globe was made
     of: side by side its seas are darker and its forests greener. So the region is split in two: everything broader
     than about a quarter of a degree (the colour of the land and the sea — all the globe's own texture can show anyway)
     is taken from the finished globe, and only what is finer than that (coasts, rivers, relief, fields) from the new
     picture. The region then is the globe, sharper — and meets it without a seam wherever it ends. */
  const gx0 = ((lon0 + 180) / 360) * GW
  const gy0 = ((90 - lat1) / 180) * GH
  const gl = Math.max(0, Math.floor(gx0) - 4)
  const gt = Math.max(0, Math.floor(gy0) - 4)
  const gr = Math.min(GW, Math.ceil(((lon1 + 180) / 360) * GW) + 4)
  const gb = Math.min(GH, Math.ceil(((90 - lat0) / 180) * GH) + 4)
  const up = tppd / GLOBE_PPD
  const globeWide = await sharp(globe4k, { raw: { width: GW, height: GH, channels: 3 } })
    .extract({ left: gl, top: gt, width: gr - gl, height: gb - gt })
    .resize(Math.round((gr - gl) * up), Math.round((gb - gt) * up), { kernel: 'cubic', fit: 'fill' })
    .extract({ left: Math.max(0, Math.round((gx0 - gl) * up)), top: Math.max(0, Math.round((gy0 - gt) * up)), width: w, height: h })
    .raw()
    .toBuffer()
  const sigma = Math.max(2, 0.25 * tppd)
  const broadNew = await sharp(out, { raw: { width: w, height: h, channels: 3 } }).blur(sigma).raw().toBuffer()
  const broadGlobe = await sharp(globeWide, { raw: { width: w, height: h, channels: 3 } }).blur(sigma).raw().toBuffer()
  for (let i = 0; i < w * h * 3; i++) out[i] = Math.max(0, Math.min(255, Math.round(broadGlobe[i] + (out[i] - broadNew[i]))))

  const file = path.join(OUT, `region-${m.id}.webp`)
  await sharp(out, { raw: { width: w, height: h, channels: 3 } }).webp({ quality: 84, effort: 6, smartSubsample: true }).toFile(file)
  regions[m.id] = { w, h, lon0: +lon0.toFixed(4), lon1: +lon1.toFixed(4), lat0: +lat0.toFixed(4), lat1: +lat1.toFixed(4) }
  console.log(
    `${m.id.padEnd(8)} ${b.ppd.toFixed(1)} px/° on the map → ${w}×${h} at ${tppd.toFixed(1)} px/°, lon ${lon0.toFixed(1)}…${lon1.toFixed(1)}, lat ${lat0.toFixed(1)}…${lat1.toFixed(1)}, ` +
      `${(fs.statSync(file).size / 1024).toFixed(0)} KB`,
  )
  if (preview) await sharp(out, { raw: { width: w, height: h, channels: 3 } }).resize({ width: 1200 }).jpeg({ quality: 84 }).toFile(path.join(preview, `region-${m.id}.jpg`))
}

fs.writeFileSync(path.join(ROOT, 'src/versions/iti/earthRegions.json'), JSON.stringify(regions, null, 1) + '\n')
console.log('wrote src/versions/iti/earthRegions.json:', Object.keys(regions).join(', ') || 'none')
