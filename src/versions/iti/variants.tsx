import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'

/* ------------------------------------------------------------------ */
/* Section versions for review. The page stays one page; a section     */
/* can be swapped through the address:                                 */
/*   /en?purpose=12&contact=6                                          */
/* No parameter = the group's `default`: the version the client chose  */
/* (1 where nothing is chosen yet). Add ?review to show the switcher,  */
/* so a link can be shared with the right versions set.                */
/*                                                                     */
/* Version numbers are stable. When a version is dropped its number is */
/* retired, never reused — "version 5" means the same design in every  */
/* round of feedback. Retired so far:                                  */
/*   Vision & Mission 1–12 (3, 6, 7, 8, 9 earlier; the rest on         */
/*   2026-11-30, when the client settled on 14).                       */
/*   Contact 1–6 and 8 (2026-11-30): Contact is version 7, and with    */
/*   one version left it no longer has a row in the switcher.          */
/* ------------------------------------------------------------------ */

export const VARIANTS = {
  /** About: what the Group's figures stand on. Glass was asked for on 2026-11-30; the navy plate is kept for the final decision */
  stats: {
    title: 'Figures',
    anchor: 'about',
    default: 2,
    options: [
      { id: 1, label: 'Navy plate' },
      { id: 2, label: 'Glass tiles' },
      { id: 3, label: 'Glass plate' },
    ],
  },
  purpose: {
    title: 'Vision & Mission',
    anchor: 'vision',
    // chosen by the client in the 2026-11-30 review
    default: 14,
    options: [
      { id: 13, label: 'Light' },
      { id: 14, label: 'Plant & port' },
      { id: 15, label: 'From Production to Global Reach' },
      { id: 16, label: 'Industrial Precision & Connectivity' },
      { id: 17, label: 'One Continuous Industrial Story' },
    ],
  },
} as const

export type VariantKey = keyof typeof VARIANTS

/** the version a group shows when the address does not ask for one */
const defaultOf = (key: VariantKey): number => {
  const group = VARIANTS[key]
  return 'default' in group ? group.default : 1
}

/** the version the address asks for; anything missing, unknown or retired falls back to the group's default */
const versionOf = (params: URLSearchParams, key: VariantKey): number => {
  const raw = params.get(key)
  const n = Number(raw)
  return raw != null && VARIANTS[key].options.some((o) => o.id === n) ? n : defaultOf(key)
}

/** the version number of a section, read from the address */
export function useVariant(key: VariantKey): number {
  const [params] = useSearchParams()
  return versionOf(params, key)
}

/** A small floating panel to flip between versions; only shown with ?review (or once a version is chosen) */
export function VersionSwitcher() {
  const [params, setParams] = useSearchParams()
  // on a phone the panel would sit on top of the page it is there to review, so it starts folded into one small button
  const [folded, setFolded] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches)
  const on = params.has('review') || (Object.keys(VARIANTS) as VariantKey[]).some((k) => params.has(k))
  if (!on) return null

  const pick = (key: VariantKey, n: number) => {
    const next = new URLSearchParams(params)
    next.set('review', '')
    if (n === defaultOf(key)) next.delete(key)
    else next.set(key, String(n))
    setParams(next, { replace: true, preventScrollReset: true })
  }

  return (
    <div className={`iti-versions ${folded ? 'is-folded' : ''}`} dir="ltr" role="region" aria-label="Section versions">
      <button type="button" className="iti-versions-fold" aria-expanded={!folded} onClick={() => setFolded((f) => !f)}>
        {folded ? 'Versions' : 'Hide'}
      </button>
      {(Object.keys(VARIANTS) as VariantKey[]).map((key) => {
        const group = VARIANTS[key]
        const current = versionOf(params, key)
        return (
          <div key={key} className="iti-versions-row">
            <span className="iti-versions-title">{group.title}</span>
            <div className="flex gap-1">
              {group.options.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  title={o.label}
                  aria-label={`${group.title} ${o.id}: ${o.label}`}
                  aria-pressed={current === o.id}
                  onClick={() => {
                    pick(key, o.id)
                    document.getElementById(group.anchor)?.scrollIntoView({ behavior: 'smooth' })
                  }}
                  className={`iti-versions-btn ${current === o.id ? 'is-on' : ''}`}
                >
                  {o.id}
                </button>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
