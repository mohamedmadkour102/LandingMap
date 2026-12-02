/**
 * The picture a link to the site carries when it is shared (Open Graph / Twitter card).
 *
 *   node scripts/build-og.mjs
 *
 * The hero's first photograph, cut to the 1200 × 630 frame those cards use, as a JPEG (the one format every card
 * reader accepts). Nothing on the site shows this file; it is only named in each page's <head> (vite.config.ts).
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
await sharp(path.join(ROOT, 'public/iti/img/hero-2400.webp'))
  .resize(1200, 630, { fit: 'cover', position: 'centre' })
  .jpeg({ quality: 84, mozjpeg: true })
  .toFile(path.join(ROOT, 'public/og-image.jpg'))
console.log('public/og-image.jpg')
