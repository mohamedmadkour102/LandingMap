import { build, defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import fs from 'node:fs'
import crypto from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { CONTACT, COPY, LANGS, type Lang } from './src/versions/iti/content.ts'
import { buildGlobeMeta, globeMetaIsCurrent } from './scripts/build-globe-meta.mjs'

const ROOT = import.meta.dirname

/**
 * One fingerprint for everything under public/iti (photographs, logos, the globe's surfaces): the first ten hex digits
 * of a hash of every file's name and contents. It is appended to their addresses as ?v=…, and the host caches an
 * address that carries it for a year (vercel.json). The files keep their plain names, so a picture that is replaced
 * under the same name changes the fingerprint, and with it every address: nothing stale is ever shown after a deploy,
 * and nothing is fetched twice while the pictures stay as they are.
 */
function fingerprint(dir: string) {
  const h = crypto.createHash('sha1')
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const p = path.join(d, e.name)
      if (e.isDirectory()) walk(p)
      else {
        h.update(path.relative(dir, p).replaceAll('\\', '/'))
        h.update(fs.readFileSync(p))
      }
    }
  }
  walk(dir)
  return h.digest('hex').slice(0, 10)
}
const ASSET_V = fingerprint(path.resolve(ROOT, 'public/iti'))

// The map's precomputed country data must describe the outlines that are actually in the repository. Checked here,
// before anything is built or served, and put right on the spot (scripts/build-globe-meta.mjs explains what and why).
if (!globeMetaIsCurrent()) console.log(`[iti] country outlines changed: recomputed the map's data for ${buildGlobeMeta()} countries`)

/**
 * Where the site lives, for the addresses search engines and link previews need in full (canonical, hreflang, sitemap,
 * Open Graph). SITE_URL wins; on Vercel the project's production domain is used; a local build has none and simply
 * leaves those tags out. Only a production build asks to be indexed: previews and branch deployments say noindex.
 */
const SITE = (process.env.SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '')).replace(/\/+$/, '')
const INDEXABLE = process.env.VERCEL_ENV ? process.env.VERCEL_ENV === 'production' : true

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const OG_LOCALE: Record<Lang, string> = { en: 'en_US', ar: 'ar_AR', es: 'es_ES' }
/** the type a page needs for its first screen, fetched alongside the stylesheet instead of after it */
const FIRST_FONTS: Record<Lang, string[]> = {
  en: ['schibsted-grotesk-v7-latin', 'figtree-v9-latin'],
  es: ['schibsted-grotesk-v7-latin', 'figtree-v9-latin'],
  ar: (process.env.ITI_AR_PRELOAD ?? '700,400,600').split(',').filter(Boolean).map((w) => `ibm-plex-sans-arabic-v15-arabic-${w}`),
}

/** the page's own words, already on the page, as its description: the hero's lead in each language (English keeps the one it had) */
const description = (lang: Lang, current: string) => (lang === 'en' ? current : COPY.hero.lead[lang])

function headFor(lang: Lang, html: string) {
  const title = COPY.meta.title[lang]
  const desc = description(lang, html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '')
  const tags: string[] = []
  for (const f of FIRST_FONTS[lang]) tags.push(`<link rel="preload" as="font" type="font/woff2" href="/fonts/${f}.woff2" crossorigin />`)
  if (!INDEXABLE) tags.push('<meta name="robots" content="noindex, nofollow" />')
  if (SITE) {
    tags.push(`<link rel="canonical" href="${SITE}/${lang}" />`)
    for (const l of LANGS) tags.push(`<link rel="alternate" hreflang="${l}" href="${SITE}/${l}" />`)
    tags.push(`<link rel="alternate" hreflang="x-default" href="${SITE}/en" />`)
  }
  tags.push('<meta property="og:type" content="website" />')
  tags.push('<meta property="og:site_name" content="ITI Group" />')
  tags.push(`<meta property="og:title" content="${esc(title)}" />`)
  tags.push(`<meta property="og:description" content="${esc(desc)}" />`)
  tags.push(`<meta property="og:locale" content="${OG_LOCALE[lang]}" />`)
  for (const l of LANGS) if (l !== lang) tags.push(`<meta property="og:locale:alternate" content="${OG_LOCALE[l]}" />`)
  if (SITE) {
    tags.push(`<meta property="og:url" content="${SITE}/${lang}" />`)
    tags.push(`<meta property="og:image" content="${SITE}/og-image.jpg" />`)
    tags.push('<meta property="og:image:width" content="1200" />')
    tags.push('<meta property="og:image:height" content="630" />')
    tags.push(`<meta name="twitter:image" content="${SITE}/og-image.jpg" />`)
  }
  tags.push(`<meta name="twitter:card" content="${SITE ? 'summary_large_image' : 'summary'}" />`)
  tags.push(`<meta name="twitter:title" content="${esc(title)}" />`)
  tags.push(`<meta name="twitter:description" content="${esc(desc)}" />`)
  // the Group as an organisation, from the details the page itself shows (name, descriptor, address, e-mail, website)
  const org = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'ITI Group',
    alternateName: 'Inversiones en Tecnología Industrial',
    url: CONTACT.websiteUrl,
    email: CONTACT.email,
    description: desc,
    address: { '@type': 'PostalAddress', streetAddress: 'Rambla de Catalunya 18', addressLocality: 'Barcelona', addressCountry: 'ES' },
    ...(SITE ? { image: `${SITE}/og-image.jpg` } : {}),
  }
  tags.push(`<script type="application/ld+json">${JSON.stringify(org).replace(/</g, '\\u003c')}</script>`)
  return html
    .replace(/<html lang="[^"]*"[^>]*>/, `<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">`)
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(desc)}$2`)
    .replace('</head>', `    ${tags.join('\n    ')}\n  </head>`)
}

/**
 * The site is one application, but each language is its own address and deserves its own document: the right `lang`
 * and `dir` from the first byte, its own title and description, its own first-screen type, and the tags that tell a
 * search engine the three are translations of each other. This writes en.html, ar.html and es.html beside index.html
 * (vercel.json serves them at /en, /ar and /es; index.html stays the fallback for every other address), plus
 * robots.txt and sitemap.xml. What the visitor sees is unchanged — the application sets the very same language,
 * direction and title as soon as it starts; here they are simply right before it does.
 */
/**
 * The page itself, written into each language's document.
 *
 * After the browser build, the same application is built once more for Node (src/entry-server.tsx) and rendered for
 * /en, /ar and /es; the markup goes inside <div id="root">. A visitor's browser — and a crawler that runs no
 * JavaScript at all — therefore receives the whole page: every heading, paragraph and link, laid out by the browser
 * from the HTML alone. The application then takes that markup over in place (src/main.tsx) instead of building it.
 *
 * A short script in the <head> settles, before anything is painted, how this visit is going to go:
 *
 * · data-client — the written page is not the page this visitor should get: a review link (?review…), an anchor
 *   (#contact), or a visitor who asked for reduced motion. It is never shown; the application starts at once and
 *   builds the page from nothing, as it always did.
 *
 * · data-wait — otherwise the written page is shown, but not before the type it is set in has arrived (the faces
 *   each language preloads), or 1.2 s have passed. Painted any earlier, its words would first appear in a substitute
 *   font and then jump to the real one; and for Arabic, a browser asked to find a substitute on a profile that has
 *   never rendered Arabic can stall for seconds doing so.
 *
 * · the application is fetched at once (modulepreload) but started only after that first frame is on screen. A
 *   written page needs no JavaScript to be seen; left as a plain module script, the application would start the
 *   instant it had downloaded — on a fast line or a repeat visit, before the browser had drawn anything — and the
 *   first frame, and the beginning of the hero's entrance with it, would wait behind the application's start-up.
 *
 * · data-defer — a complete page in the HTML also means the browser would lay all of it out before painting the first
 *   screen, the very work that used to hold the page back. So on a fresh visit the sections under the hero are marked
 *   `content-visibility: auto`: the browser leaves them unmeasured until they are near the screen or until the
 *   application takes them over, one by one, in its idle time (ItiPage.tsx). They are in the document and scrollable
 *   throughout; only their exact heights arrive a moment later (each stands in at 2600px until then). A visit that
 *   needs exact positions from its first frame — a reload or Back/Forward, where the browser restores the scroll
 *   position — is not deferred.
 *
 * · data-hold — the pictures and logo masks of those lower sections are held back until the hero's entrance has
 *   played or the visitor first moves, whichever comes first (ItiPage.tsx). A browser fetches the pictures of a part
 *   it has not measured as if they were all on screen: on a slow line that was 380 kB in front of the application
 *   itself. Should the application never start, the hold lifts on its own after eight seconds.
 *
 * ITI_PRERENDER=0 switches the whole step off (the documents are then written with an empty root, as before).
 * ITI_DEFER=0 lays the whole written page out at once; ITI_WAIT=0 paints it without waiting for its type.
 */
const PRERENDER = process.env.ITI_PRERENDER !== '0'
const DEFER = process.env.ITI_DEFER !== '0'
const WAIT = process.env.ITI_WAIT !== '0'
/** the faces a page must have before it is shown, as document.fonts.load() takes them, and a letter each must cover */
const TYPE: Record<Lang, { fonts: string[]; letter: string }> = {
  en: { fonts: ['800 1em "Schibsted Grotesk"', '400 1em "Figtree"'], letter: 'A' },
  es: { fonts: ['800 1em "Schibsted Grotesk"', '400 1em "Figtree"'], letter: 'A' },
  // (ITI_AR_LETTERS is for measuring alternatives: "ب A" also waits for the faces that hold the spaces and Latin letters)
  ar: { fonts: ['700 1em "IBM Plex Sans Arabic"', '400 1em "IBM Plex Sans Arabic"', '600 1em "IBM Plex Sans Arabic"'], letter: process.env.ITI_AR_LETTERS ?? 'ب' },
}

function writtenHead(lang: Lang, entry: string) {
  const script =
    '(function(l,src,fonts,letter){' +
    'var d=document.documentElement,started=0,go=function(){if(!started){started=1;import(src)}};' +
    'if(location.pathname.replace(/\\/+$/,"")!=="/"+l||location.search||location.hash||matchMedia("(prefers-reduced-motion: reduce)").matches){d.setAttribute("data-client","");return go()}' +
    (DEFER
      ? 'var n=performance.getEntriesByType&&performance.getEntriesByType("navigation")[0];' +
        'if((!n||n.type==="navigate")&&window.CSS&&CSS.supports&&CSS.supports("content-visibility","auto")){d.setAttribute("data-defer","");d.setAttribute("data-hold","");setTimeout(function(){d.removeAttribute("data-hold")},8000)}'
      : '') +
    'var shown=0,show=function(){if(shown)return;shown=1;d.removeAttribute("data-wait");requestAnimationFrame(function(){requestAnimationFrame(function(){setTimeout(go,0)})});setTimeout(go,1500)};' +
    (WAIT
      ? 'd.setAttribute("data-wait","");try{Promise.all(fonts.map(function(f){return document.fonts.load(f,letter)})).then(show,show)}catch(e){show()}setTimeout(show,1200)'
      : 'show()') +
    `})(${JSON.stringify(lang)},${JSON.stringify(entry)},${JSON.stringify(TYPE[lang].fonts)},${JSON.stringify(TYPE[lang].letter)})`
  const style =
    'html[data-client] #root>*,html[data-wait] #root{display:none}' +
    'html[data-defer] .iti-root>main>:not(#top):not([data-on]),html[data-defer] .iti-root>footer:not([data-on]){content-visibility:auto;contain-intrinsic-size:auto 2600px}' +
    'html[data-hold] .iti-root>main>:not(#top) img,html[data-hold] .iti-root>main>:not(#top) .iti-biz-mono{display:none}'
  return `<link rel="modulepreload" crossorigin href="${entry}"><style>${style}</style><script>${script}</script>`
}

/** puts the written page, and the script that introduces it, into a language's document */
function withWrittenPage(page: string, lang: Lang, markup: string) {
  const tag = page.match(/<script type="module" crossorigin src="([^"]+)"><\/script>/)
  if (!tag) throw new Error('prerender: no entry script in the built document')
  if (!page.includes('<div id="root"></div>')) throw new Error('prerender: no empty root in the built document')
  // (functions, so that "$" in the markup is never read as a replacement pattern)
  return page
    .replace(tag[0], '')
    .replace('</head>', () => `    ${writtenHead(lang, tag[1])}\n  </head>`)
    .replace('<div id="root"></div>', () => `<div id="root" data-prerendered="${lang}">${markup}</div>`)
}

async function renderer(): Promise<(lang: Lang) => string> {
  const out = path.resolve(ROOT, 'node_modules/.iti-prerender')
  await build({
    configFile: false,
    root: ROOT,
    logLevel: 'warn',
    plugins: [react()],
    define: { __ASSET_V__: JSON.stringify(ASSET_V) },
    resolve: { alias: { '@': path.resolve(ROOT, './src') } },
    build: { ssr: path.resolve(ROOT, 'src/entry-server.tsx'), outDir: out, emptyOutDir: true, minify: false, copyPublicDir: false },
  })
  const entry = fs.readdirSync(out).find((f) => /^entry-server\.m?js$/.test(f))
  if (!entry) throw new Error('prerender: the server build produced no entry')
  const mod = (await import(`${pathToFileURL(path.join(out, entry)).href}?t=${Date.now()}`)) as { render: (lang: Lang) => string }
  return mod.render
}

function itiPages(): Plugin {
  let outDir = 'dist'
  return {
    name: 'iti-pages',
    configResolved(c) {
      outDir = path.resolve(c.root, c.build.outDir)
    },
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => {
        // the hero's first slide, in every width the manifest lists for it — the same list <Picture> builds (media.tsx)
        const widths = (JSON.parse(fs.readFileSync(path.resolve(ROOT, 'src/versions/iti/imageManifest.json'), 'utf8')) as Record<string, number[]>).hero
        return html.replaceAll('%HERO_SRCSET%', widths.map((w) => `/iti/img/hero-${w}.avif?v=${ASSET_V} ${w}w`).join(', ')).replaceAll('%ASSET_V%', ASSET_V)
      },
    },
    async closeBundle() {
      const file = path.join(outDir, 'index.html')
      if (!fs.existsSync(file)) return
      const html = fs.readFileSync(file, 'utf8')
      const render = PRERENDER ? await renderer() : null
      for (const lang of LANGS) {
        let page = headFor(lang, html)
        if (render) page = withWrittenPage(page, lang, render(lang))
        fs.writeFileSync(path.join(outDir, `${lang}.html`), page)
      }
      // the concept lab and the content editor are working tools, not pages of the site
      const robots = INDEXABLE
        ? ['User-agent: *', 'Allow: /', 'Disallow: /admin', 'Disallow: /concepts', 'Disallow: /v1', 'Disallow: /v2', 'Disallow: /v5', ...(SITE ? ['', `Sitemap: ${SITE}/sitemap.xml`] : [])]
        : ['User-agent: *', 'Disallow: /']
      fs.writeFileSync(path.join(outDir, 'robots.txt'), robots.join('\n') + '\n')
      if (SITE && INDEXABLE) {
        const urls = LANGS.map(
          (l) =>
            `  <url>\n    <loc>${SITE}/${l}</loc>\n${LANGS.map((a) => `    <xhtml:link rel="alternate" hreflang="${a}" href="${SITE}/${a}" />`).join('\n')}\n    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}/en" />\n  </url>`,
        ).join('\n')
        fs.writeFileSync(
          path.join(outDir, 'sitemap.xml'),
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`,
        )
      }
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), itiPages()],
  define: {
    __ASSET_V__: JSON.stringify(ASSET_V),
  },
  build: {
    rolldownOptions: {
      output: {
        // The libraries (React, the router, the animation engine) are kept apart from the site's own code. They change
        // only when a dependency is upgraded, so a returning visitor keeps them through every ordinary update of the
        // site and downloads just the part that changed. Both files are asked for at once, from the page's <head>.
        codeSplitting: {
          groups: [{ name: 'vendor', test: /node_modules[\\/](?:react|react-dom|scheduler|react-router|react-router-dom|framer-motion|motion-dom|motion-utils)[\\/]/, priority: 10 }],
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    host: true,
    // true = allow any Host header (needed for Cloudflare/ngrok quick tunnels)
    allowedHosts: true,
  },
})
