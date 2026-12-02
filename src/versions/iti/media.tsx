import { useEffect, useRef, type CSSProperties } from 'react'
import manifest from './imageManifest.json'

/**
 * Curated, responsive images (built by scripts/build-assets.mjs into /public/iti/img).
 * Every key has AVIF + WebP at the widths listed in the manifest.
 */
const SIZES = manifest as Record<string, number[]>

const widthsOf = (key: string) => SIZES[key] ?? []

/**
 * An address under /iti with the build's fingerprint of those files on it (?v=…, see vite.config.ts).
 * The host keeps a fingerprinted address for a year, and the fingerprint changes whenever any of the pictures does —
 * so a returning visitor fetches nothing again, and never sees a picture that has since been replaced.
 */
export const versioned = (path: string) => `${path}?v=${__ASSET_V__}`

/** The smallest variant at least `target` px wide (or the largest there is) */
export function photoUrl(key: string, target = 960, ext: 'webp' | 'avif' = 'webp') {
  const ws = widthsOf(key)
  if (ws.length === 0) return versioned(`/iti/photos/${key}.jpg`)
  const w = ws.find((x) => x >= target) ?? ws[ws.length - 1]
  return versioned(`/iti/img/${key}-${w}.${ext}`)
}

const srcSet = (key: string, ext: 'webp' | 'avif') =>
  widthsOf(key)
    .map((w) => `${versioned(`/iti/img/${key}-${w}.${ext}`)} ${w}w`)
    .join(', ')

interface PictureProps {
  k: string
  /** `sizes` attribute — how wide the image renders, so the browser fetches the right file */
  sizes: string
  alt?: string
  className?: string
  style?: CSSProperties
  /** Above-the-fold: load eagerly with high priority */
  priority?: boolean
  onLoad?: () => void
}

export function Picture({ k, sizes, alt = '', className, style, priority = false, onLoad }: PictureProps) {
  // On a page that arrived already written, the browser may have finished loading this picture before React was
  // there to hear about it: the load event has come and gone. Whoever asked to be told (the hero's slideshow waits
  // for its next photograph this way) is told now.
  const img = useRef<HTMLImageElement | null>(null)
  const told = useRef(onLoad)
  useEffect(() => {
    told.current = onLoad
  })
  useEffect(() => {
    const el = img.current
    if (el && el.complete && el.naturalWidth > 0) told.current?.()
  }, [])
  return (
    <picture className="contents">
      <source type="image/avif" srcSet={srcSet(k, 'avif')} sizes={sizes} />
      <source type="image/webp" srcSet={srcSet(k, 'webp')} sizes={sizes} />
      <img
        ref={img}
        src={photoUrl(k, 960)}
        alt={alt}
        className={className}
        style={style}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        fetchPriority={priority ? 'high' : 'auto'}
        draggable={false}
        onLoad={onLoad}
      />
    </picture>
  )
}

/** the globe's Earth surface at a given width (2048 or 4096); see scripts/build-earth.mjs */
export const earthUrl = (w: number) => versioned(`/iti/earth/earth-${w}.webp`)
