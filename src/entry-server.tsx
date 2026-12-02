/**
 * Writes one language's page out as HTML, at build time (vite.config.ts runs this in Node after the browser build).
 *
 * The result goes inside <div id="root"> of en.html / ar.html / es.html, so the page's real content — every heading,
 * paragraph and link — is in the document a browser or a crawler receives, before any JavaScript has run. The browser
 * then brings that same markup to life instead of building it again (main.tsx).
 */
import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router'
import { AppRoutes } from './App'
import { Prerendered } from './prerender'
import type { Lang } from './versions/iti/content'

export function render(lang: Lang) {
  return renderToString(
    <StrictMode>
      <Prerendered.Provider value>
        <StaticRouter location={`/${lang}`}>
          <AppRoutes />
        </StaticRouter>
      </Prerendered.Provider>
    </StrictMode>,
  )
}
