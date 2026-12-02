import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import './fonts.css'
import './index.css'
import App from './App.tsx'
import { Prerendered } from './prerender'

const el = document.getElementById('root')!
const html = document.documentElement

const app = (prerendered: boolean) => (
  <StrictMode>
    <Prerendered.Provider value={prerendered}>
      <App />
    </Prerendered.Provider>
  </StrictMode>
)

/**
 * A language's own document arrives with the page already written in it (vite.config.ts). That markup is brought to
 * life in place — nothing is built twice and nothing is redrawn.
 * It is only used when the browser will render exactly what was written: the plain address, no review options, no
 * anchor, motion allowed. In every other case a small script in the document's <head> has already marked it
 * (data-client) and hidden the written page before it could be painted; the page is then built here from nothing,
 * as it always was.
 */
if (el.dataset.prerendered && !html.hasAttribute('data-client')) {
  hydrateRoot(el, app(true), {
    // a difference between the written page and this one is repaired by React; it must never pass unnoticed
    onRecoverableError: (error) => {
      console.error('[prerender] the written page and the live one differ:', error)
      // whatever part React is rebuilding, none should be left waiting behind its gate (ItiPage.tsx)
      window.dispatchEvent(new Event('iti:take-over'))
    },
  })
} else {
  el.textContent = ''
  el.removeAttribute('data-prerendered')
  html.removeAttribute('data-client')
  createRoot(el).render(app(false))
}
