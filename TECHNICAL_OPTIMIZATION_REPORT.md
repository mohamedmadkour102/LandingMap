# Technical Optimization Report — ITI Group website

Date: 1 December 2026 · Branch: `v4` (baseline commit `91ecba8`) · Status: **implemented in the working tree, not committed, not deployed**

Every number in this report was measured in this session, on this machine, against production builds served locally. There is no real-user (field) data: the site has no production traffic to draw it from. Lab results are labelled as such.

---

## 1. Executive summary

The page now paints its first screen about twice as fast on a slow phone and no longer blocks the browser while it loads. Nothing a visitor sees was changed: the same words, layout, type, images and animation, verified section by section in three languages and three screen sizes.

| Lighthouse 13.6 (median of 3 runs) | Before | After |
|---|---|---|
| English · mobile · Performance | **46** | **92** |
| English · desktop · Performance | **78** | **99** |
| Arabic · mobile · Performance | **44** | **83** |
| Arabic · desktop · Performance | **66** | **99** |
| Accessibility | 86 | 96 |
| Best Practices | 100 | 100 |
| SEO | 92 | 100 |

Against the targets in the brief:

| Target | Result |
|---|---|
| Desktop Performance 95–100 | **Met** (99 / 99) |
| Mobile Performance 95–100 | **Not met** (92 English, 83 Arabic) — see §13 for why, and what would close the gap |
| SEO 100 | **Met** |
| Best Practices 100 | **Met** |
| Accessibility 100 | **Not met** (96) — the remaining 4 points need a colour change in the footer (§14) |
| TBT < 100 ms | **Met** (0–72 ms) |
| CLS < 0.05 | **Met** (0–0.026) |
| LCP < 1.5 s | Met on desktop (0.64 s / 0.93 s); **not met on mobile** (3.0 s / 4.3 s, simulated slow 4G) |
| FCP < 1 s | Met on desktop (0.39 s); **not met on mobile** (1.74 s) |
| INP < 200 ms, TTFB < 500 ms | **Not measured** — INP is a field metric; TTFB depends on the real host |
| Zero console errors / broken resources | Met, except the pre-existing empty `favicon.svg` (§14) |

---

## 2. Technology stack (as found)

- Vite 8 (Rolldown) · React 19 · React Router 7 · Tailwind CSS 4 · framer-motion 13 · d3 7 + topojson for the map (custom WebGL / canvas globe, not a map library)
- Client-rendered single-page application; one route per language (`/en`, `/ar`, `/es`)
- Hosted on Vercel through its Git integration; `vercel.json` held a single catch-all rewrite
- The repository also contains older concept pages (`/concepts`, `/v1`, `/v2`, `/v5`, `/admin`) that use three.js and maplibre-gl. They are separate lazy chunks and were never part of the main page's download.

---

## 3. Original bottlenecks and root causes

Found with a DevTools timeline trace of the baseline build (phone viewport, 4× CPU slow-down). Durations are for that throttled run.

| # | Bottleneck | Evidence | Root cause |
|---|---|---|---|
| 1 | One uninterrupted 1,532 ms job before the first screen could settle | Layout of all 867 layout objects (952 ms) + style for 1,385 elements (376 ms) inside the mount | The whole page — every section down to the footer — was built, styled and laid out in a single step, although only the hero is visible |
| 2 | Two further full-page re-layouts of 808 ms and 765 ms | `Layout [dirty 867/867]` twice, seconds after first paint | Web fonts came from Google (stylesheet on one host, files on another), were discovered late, and each file's arrival re-laid out the entire document |
| 3 | A 1,007 ms job a few seconds after load (83 ms on an unthrottled laptop) | `v8.evaluateModule(ItiFootprint…)` | The map module computed the centre and extent of 126 country outlines with d3 every time it was loaded |
| 4 | An extra network round trip and a blank white screen before anything rendered | Waterfall: `index.js` finished, only then 6 more chunks requested | The site itself was a lazy route chunk behind a `Suspense` fallback of an empty white `div` |
| 5 | A full-document style recalculation right after mount (290 ms task, 1,393 elements) | `UpdateLayoutTree [1393 el]` in an animation frame | Among other things `<html lang>` / `dir` were rewritten after mount, which invalidates every element's style. Not isolated as the sole cause; the task is gone after the changes |
| 6 | Three third-party connections on every visit | `fonts.googleapis.com`, `fonts.gstatic.com` | Google Fonts |
| 7 | No caching beyond revalidation | Every response `max-age=0, must-revalidate` | Vercel's default; nothing configured |
| 8 | SEO 92 | `robots.txt` returned the HTML shell (26 parse errors) | The catch-all rewrite answered every unknown path, including `/robots.txt`, with `index.html` |
| 9 | Accessibility 86 | 5 failing audits | Prohibited `aria-label`, an invalid `<dl>` structure, a label that did not contain its visible text, two low-contrast footer lines |

What was **not** a problem: images were already AVIF + WebP with `srcset`, the hero image was already preloaded and never lazy, and the heavy libraries of the concept pages never loaded on the main page.

---

## 4. Implemented optimizations

### 4.1 Loading strategy

1. **The page is built in steps instead of all at once** (`ItiPage.tsx`). The hero and the navigation bar are rendered first. The section directly under the hero follows after the hero's first frame; the remaining sections follow once the hero's entrance has played (1.9 s), each as its own short job in the browser's idle time. A visitor who scrolls, taps, presses a key or jumps to an anchor during that time gets the whole page at once, synchronously, as before. A visitor who arrives at an anchor, reloads, or comes back with Back/Forward also gets the whole page at once. A tall spacer stands in for the parts still to come, so the page is scrollable and the same width from its first frame.
2. **The site is part of the first download** (`App.tsx`). It is imported directly instead of as a lazy route, so the browser requests all the code it needs in parallel from the HTML, and the blank white fallback screen no longer appears.
3. **`<html lang>`, `dir` and `<title>` are correct from the first byte** (per-language documents, §4.5), and the application no longer rewrites a value that is already right.

### 4.2 Fonts

4. **Fonts are self-hosted** (`public/fonts`, `src/fonts.css`, `scripts/build-fonts.mjs`). The 20 WOFF2 files (379 kB in total; a visitor downloads only the ones their language needs) are the same files Google Fonts serves, with the same `@font-face` rules, weights, `unicode-range` subsets and `font-display: swap`. Downloaded from fonts.gstatic.com with your approval.
5. **First-screen faces are preloaded per language**: Schibsted Grotesk + Figtree (Latin) for English and Spanish; IBM Plex Sans Arabic 700, 400 and 600 for Arabic.
6. Both Google Fonts connections are gone from the main page. The concept pages still load their own display fonts from Google, as before.

### 4.3 Map

7. **Country centres and extents are precomputed** (`scripts/build-globe-meta.mjs` → `geo/regions.meta.json`). Same d3 calls, same numbers, done once at build time. If the two data files ever disagree in length, the map falls back to computing them itself.
8. **The site-to-country lookup is deferred** until a site photo is first needed (a market has to be open for that).
9. Map start-up job: **1,007 ms → 149 ms** (throttled trace).

### 4.4 Caching and delivery (`vercel.json`, `vite.config.ts`)

10. **Hashed build files and fonts are cached for a year** (`immutable`).
11. **Images, logos and globe textures get a content fingerprint** (`?v=<hash of everything under public/iti>`). Addresses carrying it are cached for a year; the fingerprint changes whenever any of those files changes, so nothing stale survives a deploy. Addresses without it keep today's revalidation, so a missed reference can never be cached wrongly.
12. **HTML stays `max-age=0, must-revalidate`**.
13. **Libraries are split from the site's own code** (`vendor` chunk: React, router, framer-motion). An ordinary content update no longer invalidates 400 kB of unchanged library code for returning visitors.
14. **`/` redirects to `/en` on the server** (307) instead of loading the application first.
15. **Missing files under `/assets`, `/fonts`, `/iti/img|logos|earth|photos` now return 404** instead of the HTML shell with status 200. The legacy `/iti/en` and `/iti/ar` addresses still work.
16. **Security headers**: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, a restrictive `Permissions-Policy`.

### 4.5 Technical SEO (no visible content changed)

17. **One document per language**: the build writes `en.html`, `ar.html`, `es.html`, each with its own `lang`, `dir`, title, description, font preloads and metadata. `index.html` remains the fallback for every other address.
18. **Titles are the ones the application already set** at runtime (`COPY.meta.title`); they are now present before JavaScript runs. Nothing was reworded.
19. **Descriptions**: English keeps its existing one. Arabic and Spanish previously inherited the English one; they now use the hero's lead sentence in their own language, which is existing page copy.
20. **`canonical` and `hreflang`** (en / ar / es / x-default), **Open Graph and Twitter tags**, **Organization JSON-LD** built only from details the page already shows (name, descriptor, address, e-mail, website).
21. **`robots.txt` and `sitemap.xml`** are generated. The concept lab and the editor are disallowed.
22. **Preview and branch deployments are `noindex`** (meta tag and `Disallow: /`), keyed on Vercel's `VERCEL_ENV`.
23. **`og-image.jpg`** (1200 × 630, 86 kB): the hero's first photograph, cropped for link previews. It is not shown anywhere on the site.

Absolute addresses use `SITE_URL` if set, otherwise Vercel's production domain. A local build has neither and leaves those tags out.

### 4.6 Accessibility (non-visual)

24. Social icons that are not links yet: `role="img"` so their `aria-label` is valid.
25. Contact details: the invalid `<dl>` became plain blocks. Boxes, type and spacing are identical (verified, §9).
26. Language button: its accessible name now contains its visible text ("Language: English EN").

---

## 5. Modified files

**Changed**

| File | Change |
|---|---|
| `index.html` | Google Fonts links removed; hero preload carries the fingerprint |
| `vite.config.ts` | Fingerprint, per-language pages, robots, sitemap, SEO tags, vendor chunk |
| `vercel.json` | Redirect, rewrites, cache and security headers |
| `package.json` | Three script entries (`assets:fonts`, `assets:globe-meta`, `assets:og`); no dependency changed |
| `src/main.tsx` | Imports `fonts.css` |
| `src/App.tsx` | Site imported directly instead of lazily |
| `src/versions/iti/ItiPage.tsx` | Stepwise building of the page; `lang`/`dir`/title written only when different |
| `src/versions/iti/ItiNav.tsx` | Section tracking re-attached as sections appear; button label |
| `src/versions/iti/ItiSections.tsx` | Fingerprinted logo addresses; `<dl>` → blocks; social `role` |
| `src/versions/iti/ItiFootprint.tsx` | Precomputed country data; deferred lookup; fingerprinted addresses |
| `src/versions/iti/media.tsx` | `versioned()` helper applied to all image addresses |

**Added**

`public/fonts/*` (20 files) · `public/og-image.jpg` · `src/fonts.css` · `src/vite-env.d.ts` · `src/versions/iti/geo/regions.meta.json` · `scripts/build-fonts.mjs` · `scripts/build-globe-meta.mjs` · `scripts/build-og.mjs` · `scripts/perf/*` (the measurement tools used here) · `docs/perf-2026-12-01/*` (raw results) · this report

**Not touched**: `src/index.css`, `content.ts` (all copy), every image, logo and photograph, every animation definition, the concept pages.

---

## 6. Lighthouse results

Lighthouse 13.6.0, headless Chrome, default mobile profile (simulated slow 4G, 4× CPU) and the desktop preset. Three runs each, median reported; individual Performance scores in brackets. Both builds were served by the same local server with Brotli compression.

| Page | Build | Perf | FCP | LCP | TBT | CLS | Speed Index | A11y | BP | SEO |
|---|---|---|---|---|---|---|---|---|---|---|
| `/en` mobile | before | 46 (50/37/46) | 2.58 s | 6.22 s | 1,318 ms | 0.001 | 4.90 s | 86 | 100 | 92 |
| | after | **92** (90/92/93) | 1.74 s | 3.04 s | 56 ms | 0 | 3.30 s | 96 | 100 | 100 |
| `/en` desktop | before | 78 (78/85/77) | 0.60 s | 1.40 s | 339 ms | 0.001 | 1.76 s | 86 | 100 | 92 |
| | after | **99** (99/99/100) | 0.39 s | 0.64 s | 0 ms | 0 | 1.00 s | 96 | 100 | 100 |
| `/ar` mobile | before | 44 (37/44/51) | 2.82 s | 5.24 s | 1,687 ms | 0.002 | 5.62 s | 86 | 100 | 92 |
| | after | **83** (83/84/83) | 1.77 s | 4.35 s | 72 ms | 0.015 | 3.41 s | 96 | 100 | 100 |
| `/ar` desktop | before | 66 (64/66/68) | 0.67 s | 1.65 s | 619 ms | 0.004 | 2.03 s | 86 | 100 | 92 |
| | after | **99** (99/99/99) | 0.40 s | 0.93 s | 0 ms | 0.026 | 1.02 s | 96 | 100 | 100 |

Two things to read carefully:

- **Arabic CLS went up** (0.002 → 0.015 mobile, 0.004 → 0.026 desktop). It is still under the 0.05 target. The cause: in Arabic text the spaces and Latin letters come from separate font files that are not preloaded; when they arrive, words move slightly. The same swap happened before, about half a second into the entrance animation; it now happens in the frame after first paint. Preloading those files too would remove it at the cost of another 60–110 kB ahead of the JavaScript on slow lines.
- **Spanish was not run through Lighthouse.** It shares the English code path and fonts and passed the regression suite (§9).

---

## 7. Lab profile, real throttling, full window

A second measurement, because Lighthouse simulates throttling and stops observing once the page goes quiet. Here the CPU is really slowed 4× and the network really limited (1.6 Mbit/s, 150 ms latency for mobile; 10 Mbit/s, 40 ms for desktop), and everything in the first 16 s (mobile) or 9 s (desktop) is counted. Single runs. Headless Chrome without a GPU, so absolute times are pessimistic; the comparison is what matters.

| Case | Build | FCP | LCP | TBT | Longest task | Requests | Transfer | Third-party |
|---|---|---|---|---|---|---|---|---|
| `/en` mobile, cold cache | before | 5.49 s | 6.84 s | 1,804 ms | 1,679 ms | 29 | 968 kB | 3 |
| | after | 3.04 s | 4.36 s | 937 ms | 604 ms | 25 | 970 kB | 0 |
| `/ar` mobile, cold cache | before | 6.38 s | 7.61 s | 2,198 ms | 2,333 ms | 35 | 1,155 kB | 9 |
| | after | 3.70 s | 5.13 s | 1,588 ms | 848 ms | 30 | 1,158 kB | 0 |
| `/en` desktop, cold cache | before | 1.00 s | 2.22 s | 11 ms | 72 ms | 30 | 1,457 kB | 3 |
| | after | 0.76 s | 2.09 s | 0 ms | 0 ms | 25 | 1,459 kB | 0 |
| `/en` mobile, warm cache | before | 4.10 s | 5.89 s | 1,838 ms | 1,512 ms | 28 (25 revalidated over the network) | 5 kB | 3 |
| | after | 1.63 s | 3.33 s | 920 ms | 862 ms | 24 (22 answered from cache with no request) | 89 kB | 0 |

Console errors: 0 before, 0 after. Failed requests: 0 before, 0 after.

Total blocking time in this full-window profile is much higher than Lighthouse's figure because it includes the stepwise building of the lower sections on a 4×-slowed CPU. That work is real; it is simply no longer in front of the first screen.

---

## 8. Sizes

### JavaScript and CSS needed for the first screen

| | Before | After |
|---|---|---|
| JS files | 7 (requested in two waves) | 3 (requested together) |
| JS raw | 555.0 kB | 554.3 kB |
| JS Brotli | 153.3 kB | 149.3 kB |
| CSS raw / Brotli | 133.8 kB / 19.5 kB | 144.6 kB / 20.1 kB (now includes the `@font-face` rules) |
| Map chunk raw / Brotli | 298.0 kB / 88.2 kB | 305.2 kB / 91.7 kB (now carries the precomputed data) |

**The amount of JavaScript did not go down.** The gain came from when and how the code runs, not from shipping less of it. Lighthouse still reports about 57 kB of unused JavaScript in the library chunk (§14).

### Network requests (English, mobile, Lighthouse run)

| | Before | After |
|---|---|---|
| Requests | 30 | 25 |
| Hosts | 3 | 1 |
| Transfer | 1,007 kB | 1,008 kB |

### Images and assets

No image was re-encoded, resized, cropped or replaced; their bytes are unchanged. They were already AVIF/WebP with responsive widths. What changed is that their addresses are now cacheable for a year.

| Folder | Size | Note |
|---|---|---|
| `public/iti/img` | 36.1 MB | 18.1 MB of it (23 image sets) is referenced by no code — retired section versions |
| `public/iti/photos` | 10.9 MB | Source files for the image pipeline, not loaded by the page |
| `public/fonts` | 0.4 MB | New |
| Whole build | 53.9 MB → 54.4 MB | |

---

## 9. Visual and content regression testing

**Method.** The baseline build was frozen before any change and served beside the optimized build. An automated browser loaded both in English, Arabic and Spanish at 1440 × 900, 820 × 1180 and 390 × 844 (2× pixel density), plus the review versions 15 and 17 of Vision & Mission. For each of the 10 cases it recorded: the text of every section; the layout box, font family, size, weight, line height, letter spacing, colour, background, padding and margin of every HTML element; every image's file, natural size, rendered size, fit and position; the loaded fonts; section positions and page height; and screenshots of every section at fixed scroll positions. The baseline was also compared with a second run of itself to establish what differs between two runs of the same build.

**Results.**

| Check | Result |
|---|---|
| Page height, all 10 cases | Identical to the pixel |
| Position and height of every section | Identical |
| Layout box and type of every element (420–468 per case) | Identical, apart from items that also differ between two baseline runs (below) |
| Loaded fonts (family, weight, style) | Identical |
| Horizontal overflow | 0 px before and after |
| Images: file, rendered size, fit, position | Identical |
| Section text, three languages | Identical, apart from the time-dependent strings below |
| Screenshots outside the hero slideshow and the turning globe | Mean difference 0.00–0.05 on a 0–255 scale in the default page; 0.25–0.51 in three shots of review version 17, where a second baseline run differs from the first by exactly the same amount |
| Hero screenshot | Pixel-identical (0.00) when both runs caught the same slide; otherwise differs by slideshow timing, as two baseline runs do |
| Map: Egypt zoom, a site card, United States zoom | Pixel-identical (0.00 / 0.00 %), same images, same text |
| Hero entrance animation, sampled every frame for 3.2 s | Same start values, same end values, same durations; phase within about 50 ms |

**Differences that are not regressions** — each also appears between two runs of the unmodified baseline: the hero caption (follows the slideshow), the Barcelona clock in the contact section (the time moved on), a count-up figure caught mid-animation, and which hero slides happened to be mounted.

**The one intended structural difference**: 7 elements changed tag (`dl`/`dt`/`dd` → `div`) with identical boxes and type.

**Behaviour checked by hand in the built site**: arrival at `/en#contact` (same result before and after — the page does not jump in either build); a wheel event during the hero's entrance builds the whole page in the same tick; language switching; `?review` version switcher with versions 15, 16, 17; the concept pages; the dev server.

Raw comparison output is in `docs/perf-2026-12-01/`.

**Not covered by the automated suite**: Firefox and Safari (not available on this machine); real phones; hover and focus states; the contact form's submission flow; reduced-motion mode. None of the changed code touches hover, the form, or reduced-motion handling.

---

## 10. Section by section

| Section | What changed technically | Visible change |
|---|---|---|
| Header / navigation | Section tracking re-attaches as sections are built; language button's accessible name | None |
| Hero | Fonts present before first layout; no competing work during its entrance; preload matches the fingerprinted image address | None |
| About | Built in the idle moment after the hero's first frame | None |
| Vision & Mission, Values, Businesses | Built after the hero's entrance, each as its own job; logo addresses fingerprinted | None |
| Map | Start-up arithmetic precomputed; lookup deferred; textures and regional tiles fingerprinted | None (pixel-identical) |
| Contact | `<dl>` → blocks | None |
| Footer | `role="img"` on not-yet-linked social icons | None |

Animations were not edited. Their execution benefits indirectly: the hero's entrance no longer shares the main thread with the building of the rest of the page or with font-triggered re-layouts.

---

## 11. Audited and deliberately left alone

- **Image quality settings.** Lighthouse estimates 184 kB could be saved by compressing three photographs harder. The Vision & Mission photographs were set to high quality at the client's request; left as they are.
- **Render-blocking CSS** (20 kB, estimated 150–300 ms). Inlining critical CSS risks a flash of unstyled content; not done.
- **Scroll, resize and observer code.** Listeners are passive and frame-throttled and are removed on unmount; no change needed.
- **The globe's idle rotation** re-renders its SVG layer every frame while the map is on screen. Optimizing it means restructuring the map component; not attempted under a zero-change brief.
- **Content Security Policy and `X-Frame-Options`.** Could break review tools that embed the site and the concept pages' external map tiles; listed in §14.

---

## 12. Status of every item

**Completed and tested**: items 1–26 of §4; the regression suite; Lighthouse before and after (English, Arabic; mobile, desktop; 3 runs); throttled cold- and warm-cache profiles; type check (`tsc -b`, 0 errors); production build; lint (0 errors, 27 warnings: the 26 that the committed code already had, plus one "fast refresh" notice for the new helper exported from `media.tsx`).

**Completed, tested only against a local stand-in for the host**: the `vercel.json` rules. A local server that reads the same file confirmed the redirect, rewrites, 404s and headers. **They have not run on Vercel.** The first deployment should be checked: `/` → `/en`, the three language pages, `/iti/en`, a missing asset returning 404, and the `cache-control` header on a file under `/assets`.

**Completed, not tested**: the SEO tags in a real crawler or link-preview tool (validated by inspection and by Lighthouse's SEO audits only).

**Not tested**: Spanish in Lighthouse; Firefox, Safari and real devices; INP; TTFB on the real host; long-session memory use.

**Blocked**: nothing.

**There is no existing automated test suite in the project** to run.

---

## 13. Remaining limitations

1. **Mobile Performance is 92 / 83, not 95+.** The largest element Lighthouse times is the hero's lead paragraph, which by design begins to fade in 0.85 s after the hero appears. That delay is part of the approved animation and sets a floor under LCP. In front of it sit about 150 kB (compressed) of JavaScript that a client-rendered page must download and run before it can draw anything.
2. **Arabic is slower than English** because its typeface is heavier: eight font files, about 254 kB, against two files and 66 kB.
3. **JavaScript size is unchanged** (§8).
4. **The build is as large as before** (54 MB), a third of it unused images. This affects deployment time, not visitors.
5. **All measurements are lab measurements on one machine.** Expect a few points of variation between runs and between machines.

---

## 14. Recommendations that need your approval

Listed roughly by value. None was implemented.

| # | Recommendation | Why it needs approval |
|---|---|---|
| 1 | Give the site a real favicon. `public/favicon.svg` is an empty (0-byte) file, so browsers show a blank tab icon | Adds a visible brand element |
| 2 | Raise the contrast of two footer lines (the tagline at 50 % white and the copyright at 45 % white on navy; 4.35:1 and 3.81:1 against a required 4.5:1). This is all that separates Accessibility 96 from 100 | Colour change |
| 3 | Delete the 23 unreferenced image sets (18.1 MB) and move the source photographs (10.9 MB) out of `public/`. Cuts the deployment roughly in half | Deletes files; an earlier question about the retired photos was left open |
| 4 | Upgrade `react-router` / `react-router-dom` (`npm audit`: 3 advisories, 2 high and 1 critical). The advisories concern server-side rendering paths this client-only site does not use | Dependency upgrade |
| 5 | Pre-render the hero (or the whole page) to HTML at build time. The largest remaining gain for mobile FCP/LCP, and gives crawlers content without JavaScript | Changes how the page first appears; needs its own visual QA |
| 6 | Shorten the hero lead's 0.85 s entrance delay | Animation timing change; directly lowers LCP |
| 7 | Load the animation library in its reduced form (`LazyMotion`) to remove part of the ~57 kB of unused JavaScript | Touches every animated component |
| 8 | For Arabic: preload the Latin-subset faces as well, or move to a single variable font file | Trade-off between layout shift and download; a different font file is a visual risk |
| 9 | Store logos as lossless WebP (about 35 % smaller, 144 kB in total). A byte-level comparison of decoded pixels did not match for most files, most likely in fully transparent pixels, so "identical" could not be proven | Unproven equivalence |
| 10 | Add a Content Security Policy and `X-Frame-Options` | May break embedded review tools |
| 11 | Set `SITE_URL` in Vercel to the final domain when the site goes live, so canonical, hreflang, sitemap and Open Graph addresses point at it | Deployment configuration |
| 12 | Review the Arabic and Spanish meta descriptions (currently the hero's lead sentence) and the crop of `og-image.jpg` | Marketing copy and imagery |
| 13 | The static `index.html` title reads "Building industries that move the world" while the application's reads "Building Industries That Move The World". The language pages use the application's; the fallback page keeps the old one | Wording |
| 14 | Supply the social media addresses; the footer icons are still not links | Content |
| 15 | Add an intermediate image width (about 720 px) for the hero slides on phones | New image variants; quality should be reviewed |

---

## 15. How to reproduce

```
npm run build
node scripts/perf/serve.mjs dist 4602 vercel.json          # serves the build as Vercel would
node scripts/perf/snap.mjs opt http://127.0.0.1:4602        # regression snapshot
node scripts/perf/snapcmp2.mjs base opt                     # compare with a snapshot labelled "base"
node scripts/perf/prof.mjs run http://127.0.0.1:4602/en mobile cold
```

`scripts/perf/lhrun.mjs` expects Lighthouse installed in a folder `lh/` beside it (`npm install lighthouse`); it is not a project dependency. The tools use the Chrome and Edge installed on this machine; their paths are at the top of `cdp.mjs` and `lhrun.mjs`.
