/**
 * The same Earth as earthGL.ts, drawn without a GPU.
 *
 * Some browsers have no WebGL to give: hardware acceleration switched off, a blocked graphics driver, a remote desktop,
 * a privacy mode. There the globe used to be a plain blue disc. This renderer does the shader's arithmetic in JavaScript
 * instead — the same projection, the same picture, the same light — into a small buffer that is then scaled up to the
 * canvas, so the map looks the same in every browser. It is softer than the GPU's, and that is the whole difference.
 *
 * Two things keep it cheap enough to turn smoothly:
 *   · everything about a pixel that does not depend on the globe's longitude is worked out once and kept, so while the
 *     globe idles round only a texture lookup is left per pixel;
 *   · while the camera is travelling (every pixel changes every frame) the buffer is a third of the size, and the
 *     full-size picture is drawn as soon as it comes to rest.
 */
import type { EarthBox, EarthFrame, EarthRenderer } from './earthGL'

const RAD = Math.PI / 180
const TAU = Math.PI * 2
const OCEAN = [0.027 * 255, 0.16 * 255, 0.25 * 255]
const ATMOS = [0.56 * 255, 0.77 * 255, 0.89 * 255]
const SHEEN = [0.85 * 255, 0.93 * 255, 1.0 * 255]

/** pixels shaded per frame: at rest, and while the camera moves */
const REST = 250_000
const MOVING = 80_000
/** the surface is read back from the image at most this wide (8 MB of pixels) */
const MAX_W = 2048

interface Pixels {
  w: number
  h: number
  d: Uint8ClampedArray
}

function read(img: TexImageSource, w: number, h: number): Pixels | null {
  try {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const x = c.getContext('2d', { willReadFrequently: true })
    if (!x) return null
    x.imageSmoothingQuality = 'high'
    x.drawImage(img as CanvasImageSource, 0, 0, w, h)
    return { w, h, d: x.getImageData(0, 0, w, h).data }
  } catch {
    return null
  }
}

const smooth = (a: number, b: number, x: number) => {
  const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a)
  return t * t * (3 - 2 * t)
}

export function createEarthRenderer2D(
  canvas: HTMLCanvasElement,
  light: [number, number, number],
  cairo: [number, number],
  /** asks for one more frame: the camera has come to rest and the full-size picture can be drawn */
  refine: () => void,
): EarthRenderer | null {
  let ctx: CanvasRenderingContext2D | null = null
  try {
    ctx = canvas.getContext('2d')
  } catch {
    ctx = null
  }
  if (!ctx) return null
  const buf = document.createElement('canvas')
  const bctx = buf.getContext('2d')
  if (!bctx) return null

  const [cLat, cLng] = [cairo[0] * RAD, cairo[1] * RAD]
  const cairoV = [Math.cos(cLat) * Math.cos(cLng), Math.cos(cLat) * Math.sin(cLng), Math.sin(cLat)]
  // half-vector of the sheen, as in the shader
  const hl = Math.hypot(light[0], light[1], light[2] + 1)
  const HV = [light[0] / hl, light[1] / hl, (light[2] + 1) / hl]

  /** the surface at several sizes, largest first, so a small globe is not read from a picture far too fine for it */
  let levels: Pixels[] = []
  let texW = 0
  let region: (Pixels & { lon0: number; lon1: number; top: number; bottom: number }) | null = null

  // what is kept between frames: one entry per buffer pixel
  let key = ''
  let geo = ''
  let changedAt = -1e9
  let n = 0
  let uOff = new Float32Array(0) // longitude relative to the globe's centre, in turns
  let vRow = new Float32Array(0) // latitude as a row of the picture, 0 (north) → 1
  let mul = new Float32Array(0) // light on the surface colour
  let shn = new Float32Array(0) // ocean sheen
  let rim = new Float32Array(0) // atmosphere over the limb
  let ins = new Float32Array(0) // 1 inside the disc, antialiased at its edge
  let hze = new Float32Array(0) // haze just outside it
  let image: ImageData | null = null
  let timer = 0

  return {
    maxTexture: MAX_W,
    setTexture(img, w) {
      if (w <= texW) return
      const out: Pixels[] = []
      for (let lw = Math.min(w, MAX_W); lw >= 256; lw /= 2) {
        const p = read(img, lw, lw / 2)
        if (p) out.push(p)
      }
      if (!out.length) return
      levels = out
      texW = w
    },
    setRegion(img, w, h, box: EarthBox) {
      const rw = Math.min(w, MAX_W)
      const p = read(img, rw, Math.round((h * rw) / w))
      if (p) region = { ...p, lon0: box.lon0 * RAD, lon1: box.lon1 * RAD, top: box.lat1 * RAD, bottom: box.lat0 * RAD }
    },
    draw(f: EarthFrame) {
      if (!ctx) return
      const cw = canvas.width
      const ch = canvas.height
      ctx.clearRect(0, 0, cw, ch)
      const { view: v, unit, padX, padY } = f
      // the part of the canvas the globe and its haze can touch
      const reach = v.s * 1.14
      const X0 = Math.max(0, Math.floor((v.tx - reach + padX) * unit))
      const X1 = Math.min(cw, Math.ceil((v.tx + reach + padX) * unit))
      const Y0 = Math.max(0, Math.floor((v.ty - reach + padY) * unit))
      const Y1 = Math.min(ch, Math.ceil((v.ty + reach + padY) * unit))
      const rw = X1 - X0
      const rh = Y1 - Y0
      if (rw <= 0 || rh <= 0) return

      const now = performance.now()
      const g = [X0, Y0, rw, rh, v.s, v.tx, v.ty, v.lat, unit, f.round].join()
      if (g !== geo) {
        geo = g
        changedAt = now
      }
      const moving = now - changedAt < 140
      window.clearTimeout(timer)
      if (moving) timer = window.setTimeout(refine, 190)

      const q = Math.min(1, Math.sqrt((moving ? MOVING : REST) / (rw * rh)))
      const bw = Math.max(1, Math.round(rw * q))
      const bh = Math.max(1, Math.round(rh * q))
      const kx = rw / bw
      const ky = rh / bh
      const k = g + '|' + bw + 'x' + bh

      if (k !== key) {
        key = k
        n = bw * bh
        if (uOff.length < n) {
          uOff = new Float32Array(n)
          vRow = new Float32Array(n)
          mul = new Float32Array(n)
          shn = new Float32Array(n)
          rim = new Float32Array(n)
          ins = new Float32Array(n)
          hze = new Float32Array(n)
        }
        if (!image || image.width !== bw || image.height !== bh) {
          buf.width = bw
          buf.height = bh
          image = bctx.createImageData(bw, bh)
        }
        const sp = Math.sin(v.lat * RAD)
        const cp = Math.cos(v.lat * RAD)
        const px = kx / (v.s * unit) // one buffer pixel, in globe radii
        const round = f.round
        for (let by = 0, i = 0; by < bh; by++) {
          const ny = (v.ty - ((Y0 + (by + 0.5) * ky) / unit - padY)) / v.s
          for (let bx = 0; bx < bw; bx++, i++) {
            const nx = ((X0 + (bx + 0.5) * kx) / unit - padX - v.tx) / v.s
            const r = Math.hypot(nx, ny)
            const inside = Math.max(0, Math.min(1, (1 - r) / px + 0.5))
            // thin atmosphere just outside the limb, brighter on the sunlit side
            let haze = 0
            if (r > 0.96 && round > 0) {
              const side = 0.55 + 0.45 * Math.max(0, Math.min(1, ((nx * light[0] + ny * light[1]) / (r + 1e-5)) * 0.5 + 0.5))
              haze = Math.exp(-Math.max(0, r - 1) * 26) * 0.26 * round * side
            }
            ins[i] = inside
            hze[i] = haze
            if (inside <= 0) continue
            const z = Math.sqrt(Math.max(0, 1 - r * r))
            const phi = Math.asin(Math.max(-1, Math.min(1, ny * cp + z * sp)))
            uOff[i] = Math.atan2(nx, z * cp - ny * sp) / TAU
            vRow[i] = (Math.PI / 2 - phi) / Math.PI
            // restrained light: soft diffuse, faint ocean sheen, atmospheric rim
            const diff = Math.max(0, nx * light[0] + ny * light[1] + z * light[2])
            const lit = 1 + round * (0.5 + 0.62 * Math.pow(diff, 0.85) - 1)
            const fres = Math.pow(1 - z, 2.6) * 0.42 * round
            mul[i] = lit * (1 - fres)
            shn[i] = Math.pow(Math.max(0, nx * HV[0] + ny * HV[1] + z * HV[2]), 48) * 0.16 * round * (1 - fres)
            rim[i] = (0.35 + 0.65 * diff) * fres
          }
        }
      }
      if (!image) return

      // the picture: the size nearest to one texel per buffer pixel at the middle of the globe
      const want = (TAU * v.s * unit) / kx
      let L: Pixels | null = null
      for (const lv of levels) if (!L || lv.w >= want * 0.75) L = lv
      const out = image.data
      const shift = (v.lng * RAD + Math.PI) / TAU
      const texA = L ? f.texAlpha : 0
      const regA = region ? f.regAlpha : 0
      const reveal = f.reveal
      const lng0 = v.lng * RAD
      const tw = L ? L.w : 1
      const th = L ? L.h : 1
      const td = L ? L.d : null
      const R = region
      for (let i = 0, o = 0; i < n; i++, o += 4) {
        const inside = ins[i]
        const haze = hze[i]
        if (inside <= 0) {
          out[o] = ATMOS[0]
          out[o + 1] = ATMOS[1]
          out[o + 2] = ATMOS[2]
          out[o + 3] = haze * 255
          continue
        }
        let cr = OCEAN[0]
        let cg = OCEAN[1]
        let cb = OCEAN[2]
        if (td && texA > 0) {
          let u = uOff[i] + shift
          u -= Math.floor(u)
          const x = u * tw - 0.5
          const xf = Math.floor(x)
          const fx = x - xf
          const xa = (xf + tw) % tw
          const xb = (xa + 1) % tw
          const y = Math.max(0, Math.min(th - 1, vRow[i] * th - 0.5))
          const ya = Math.floor(y)
          const fy = y - ya
          const yb = Math.min(th - 1, ya + 1)
          const a = (ya * tw + xa) * 4
          const b = (ya * tw + xb) * 4
          const c = (yb * tw + xa) * 4
          const d = (yb * tw + xb) * 4
          const w00 = (1 - fx) * (1 - fy)
          const w10 = fx * (1 - fy)
          const w01 = (1 - fx) * fy
          const w11 = fx * fy
          let tr = td[a] * w00 + td[b] * w10 + td[c] * w01 + td[d] * w11
          let tg = td[a + 1] * w00 + td[b + 1] * w10 + td[c + 1] * w01 + td[d + 1] * w11
          let tb = td[a + 2] * w00 + td[b + 2] * w10 + td[c + 2] * w01 + td[d + 2] * w11
          // the open market's own, sharper surface, feathered out towards the edges of its box
          if (R && regA > 0) {
            let lw = lng0 + uOff[i] * TAU + Math.PI
            lw -= Math.floor(lw / TAU) * TAU
            lw -= Math.PI
            const phi = Math.PI / 2 - vRow[i] * Math.PI
            const ru = (lw - R.lon0) / (R.lon1 - R.lon0)
            const rv = (R.top - phi) / (R.top - R.bottom)
            const m = smooth(0, 0.06, Math.min(ru, 1 - ru)) * smooth(0, 0.06, Math.min(rv, 1 - rv)) * regA
            if (m > 0) {
              const rx = Math.max(0, Math.min(R.w - 1, ru * R.w - 0.5))
              const ry = Math.max(0, Math.min(R.h - 1, rv * R.h - 0.5))
              const rxa = Math.floor(rx)
              const rya = Math.floor(ry)
              const rfx = rx - rxa
              const rfy = ry - rya
              const rxb = Math.min(R.w - 1, rxa + 1)
              const ryb = Math.min(R.h - 1, rya + 1)
              const p = (rya * R.w + rxa) * 4
              const q2 = (rya * R.w + rxb) * 4
              const s = (ryb * R.w + rxa) * 4
              const t = (ryb * R.w + rxb) * 4
              const v00 = (1 - rfx) * (1 - rfy)
              const v10 = rfx * (1 - rfy)
              const v01 = (1 - rfx) * rfy
              const v11 = rfx * rfy
              const rd = R.d
              tr += (rd[p] * v00 + rd[q2] * v10 + rd[s] * v01 + rd[t] * v11 - tr) * m
              tg += (rd[p + 1] * v00 + rd[q2 + 1] * v10 + rd[s + 1] * v01 + rd[t + 1] * v11 - tg) * m
              tb += (rd[p + 2] * v00 + rd[q2 + 2] * v10 + rd[s + 2] * v01 + rd[t + 2] * v11 - tb) * m
            }
          }
          cr += (tr - cr) * texA
          cg += (tg - cg) * texA
          cb += (tb - cb) * texA
        }
        // the surface develops outwards from Cairo during the intro
        if (reveal < 1) {
          const lam = lng0 + uOff[i] * TAU
          const phi = Math.PI / 2 - vRow[i] * Math.PI
          const cph = Math.cos(phi)
          const dot = cph * Math.cos(lam) * cairoV[0] + cph * Math.sin(lam) * cairoV[1] + Math.sin(phi) * cairoV[2]
          const dev = Math.max(0, Math.min(1, (reveal * 1.35 - Math.acos(Math.max(-1, Math.min(1, dot))) / Math.PI) / 0.35))
          cr = OCEAN[0] * 0.85 + (cr - OCEAN[0] * 0.85) * dev
          cg = OCEAN[1] * 0.85 + (cg - OCEAN[1] * 0.85) * dev
          cb = OCEAN[2] * 0.85 + (cb - OCEAN[2] * 0.85) * dev
        }
        const sea = shn[i] > 0 ? smooth(0.04, 0.12, (cb - cr) / 255) * shn[i] : 0
        const m = mul[i]
        const a = rim[i]
        const r = cr * m + SHEEN[0] * sea + ATMOS[0] * a
        const gg = cg * m + SHEEN[1] * sea + ATMOS[1] * a
        const b = cb * m + SHEEN[2] * sea + ATMOS[2] * a
        if (inside >= 1) {
          out[o] = r
          out[o + 1] = gg
          out[o + 2] = b
          out[o + 3] = 255
        } else {
          // the disc's edge: the surface over the haze, as the shader's premultiplied output
          const al = inside + haze * (1 - inside)
          const hz = haze * (1 - inside)
          out[o] = (r * inside + ATMOS[0] * hz) / al
          out[o + 1] = (gg * inside + ATMOS[1] * hz) / al
          out[o + 2] = (b * inside + ATMOS[2] * hz) / al
          out[o + 3] = al * 255
        }
      }
      bctx.putImageData(image, 0, 0)
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(buf, 0, 0, bw, bh, X0, Y0, rw, rh)
    },
    dispose() {
      window.clearTimeout(timer)
      ctx = null
      levels = []
      region = null
      image = null
    },
  }
}
