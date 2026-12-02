import { createContext, useContext } from 'react'

/**
 * True while a page that was written out as HTML at build time is being rendered: on the build machine, and in the
 * browser while that HTML is being brought to life (hydrated). Both must produce the same markup, so anything that
 * would differ between them — the clock, how much of the page exists yet — asks this first.
 * False everywhere else: the dev server, the review addresses (?review…), the concept pages.
 */
export const Prerendered = createContext(false)
export const usePrerendered = () => useContext(Prerendered)
