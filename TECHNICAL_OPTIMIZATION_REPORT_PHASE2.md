# Technical Optimization Report — Phase 2

Date: 2 December 2026 · Branch: `v4` · Baseline for this phase: the Phase 1 working tree (frozen copy kept; the original baseline and all Phase 1 evidence are untouched)

Status: **implemented in the working tree, not committed, not deployed.**

The brief for this phase arrived cut off in the middle of section 8 ("Asset cleanup … Check admin"). Everything up to that point was carried out; whatever followed it was not seen.

Every figure below was measured in this session. There is still no field data.

---

## 1. Summary

**What got better**

| | Phase 1 | Phase 2 |
|---|---|---|
| A key pressed 0.3 s after first paint, slow phone: time until the page answers | 1.9 s English · 2.6 s Arabic | **72 ms · 68 ms** |
| First paint, slow phone (4× CPU, 1.6 Mbit/s) | 3.4 s · 4.0 s | **2.4 s · 3.1 s** |
| Lighthouse Performance, mobile | 91 · 82 | **93 · 85** |
| Lighthouse FCP, mobile | 1.74 s · 1.86 s | **0.91 s · 0.91 s** |
| Lighthouse Speed Index, mobile | 3.4 s · 3.4 s | **2.4 s · 2.4 s** |
| Page content in the HTML before any JavaScript runs | none | **the whole page**, three languages |
| Deployed build | 54.4 MB | **25.8 MB** |
| A reload returns to the scroll position | no (it never did) | **yes** |

**What did not get better**

- **The total amount of main-thread work is unchanged.** Over the first 30 seconds on a slow phone, total blocking time is about 10 s before and after (9.9 → 10.1 s English, 10.0 → 11.2 s Arabic). The work now happens after the page is visible and without freezing it, but there is not less of it. Section 3 says where it goes and why it could not be cut inside the constraints.
- **Lighthouse's LCP did not improve** (3.05 → 3.23 s English, 4.24 → 4.28 s Arabic): it is set by the hero's own 0.85 s entrance delay, which this brief does not allow changing. The Performance score is up two or three points on mobile, from FCP and Speed Index; desktop was 99 and is 99. The mobile targets of 95–100 are still not met.
- **JavaScript size is unchanged** (149.3 → 150.7 kB compressed). No safe reduction was found (section 6).
- **The globe's idle rotation costs what it did.** The one shortcut that looked promising failed the exact-equivalence test and was not used (section 7).

**Two things tried and withdrawn**: in-between image sizes for the hero (no real saving at equal quality, section 8) and skipping d3's resampling for the turning globe (output not identical, section 7).

---

## 2. How this phase was measured — and a caution

The machine was busy with other applications for most of this session, and numbers taken an hour apart differed by tens of percent for the *same* build (the Phase 1 build scored 92, then 57, then 79 on Arabic/English mobile at different moments). So:

- Phase 1 and Phase 2 were compared by **alternating runs** (A, B, A, B …) and medians: `scripts/perf/lh-ab.mjs` and `scripts/perf/ab.mjs`.
- A new profile covers **the first 30 seconds** on a slow phone (`scripts/perf/prof30.mjs`): 10 s of loading, 10 s of scrolling the whole page, 10 s resting on the map — plus a separate run that presses a key 0.3 s after first paint.
- Lighthouse simulates throttling from an unthrottled recording; the 30-second profile really slows the CPU and the network. **The two disagreed more than once in this phase**, and where they did, both are reported.
- Headless Chrome on this machine has no GPU. Frame times and anything involving the compositor are pessimistic and noisy. One artefact (the compositor being torn down about a second after navigation, blocking the main thread for 0.1–10 s at random) appears in both builds and inflates Lighthouse's TBT in individual runs; it is why single runs are not quoted.

---

## 3. Real performance: where the work goes

### 3.1 The first 30 seconds, slow phone (alternating, 3 rounds, medians)

| | English P1 | English P2 | Arabic P1 | Arabic P2 |
|---|---|---|---|---|
| First paint | 3,372 ms | 2,392 ms | 3,972 ms | 3,068 ms |
| Longest task while loading | 820 ms | 516 ms | 954 ms | 1,020 ms |
| Blocking 0–10 s, counted after first paint | 1,229 ms | 1,960 ms | 1,406 ms | 2,590 ms |
| Blocking while scrolling the page (10 s) | 2,474 ms | 2,638 ms | 2,608 ms | 2,521 ms |
| Blocking while resting on the map (10 s) | 6,032 ms | 6,311 ms | 5,616 ms | 5,900 ms |
| **Total blocking, 30 s** | 9,907 ms | 10,084 ms | 9,986 ms | 11,246 ms |
| Median frame time on the map | 150 ms | 167 ms | 167 ms | 167 ms |
| CLS | 0.0007 | 0.0010 | 0.0156 | 0.0151 |
| JS heap at the end | 40 MB | 38 MB | 40 MB | 31 MB |
| Console errors | 0 | 0 | 0 | 0 |

Reading it:

- "Blocking counted after first paint" rises in Phase 2 because first paint is a second earlier: start-up work that used to run *before* anything was visible (and so was not counted) now runs after. Counted from the start of navigation instead, the two builds are level (Arabic, one round: 2,826 ms vs 3,014 ms in the first 10 s).
- The Arabic longest task did not improve (954 → 1,020 ms); the English one did (820 → 516 ms).
- **60 % of all blocking in 30 seconds is the map's globe turning while idle**, and a further 25 % is scrolling through the page. Loading is the smallest part.

### 3.2 An early interaction

Phase 1 answered a visitor who moved before the page had finished building by building all the rest at once. The brief asked whether that is noticeable on a slow phone. **It is: about two seconds of nothing.**

| Key pressed 0.3 s after first paint (main series; alternating, 3 rounds, medians — repeated on the final code in section 11) | English P1 | English P2 | Arabic P1 | Arabic P2 |
|---|---|---|---|---|
| Time inside the page's own handler | 1,612 ms | 16 ms | 2,410 ms | 14 ms |
| Key down → next frame on screen | 1,856 ms | 88 ms | 2,720 ms | 64 ms |
| Longest task in the 3 s after | 1,615 ms | 178 ms | 2,414 ms | 238 ms |

In Phase 2 nothing has to be built when the visitor moves: the page is already in the document (section 4), so the browser scrolls it immediately and the application takes the sections over one per frame behind that.

The path that still builds the page in the browser (review links, anchors, reduced motion, the dev server) was improved as well: an early scroll now builds the next section at once and the others one per turn, instead of everything in one go. A jump to an anchor or the End key still builds everything at once, because exact positions are needed immediately.

### 3.3 What was investigated to reduce the work itself

| Area | Finding | Outcome |
|---|---|---|
| Section mounting | The cost is React creating or hydrating about 900 elements, most of them animated components, then layout. No single component dominates | Not reduced. Hydrating existing markup is no cheaper than building it; it is only better timed |
| Style and layout | With the page in the HTML the browser lays it out incrementally as it arrives; the lower sections are left unmeasured until needed (`content-visibility: auto`) | First layout covers the hero only (240 objects instead of 867) |
| Font-triggered re-layout | Removed in Phase 1 for English. Arabic still shifts once when the faces holding spaces and Latin letters arrive (CLS 0.015) | Unchanged; section 5 |
| Country names for the contact form | Named and sorted 195 countries in all three languages at mount, for a form that is closed | Now one language, on first use |
| Map start-up | Already precomputed in Phase 1 (1,007 → 149 ms) | Kept; now self-invalidating (section 7) |
| Map idle rotation | 46 % d3 projection, 20 % React, 25 % browser | Not reduced (section 7) |
| Scrolling phase | 2.5 s of blocking over 10 s of scrolling | **Not investigated in depth** |

---

## 4. Static prerendering

### 4.1 What was built

The existing Vite + React application, no new framework and no new dependency:

- After the browser build, the same application is built once more for Node (`src/entry-server.tsx`) and rendered for `/en`, `/ar` and `/es`. The markup is written into `en.html`, `ar.html`, `es.html` (`vite.config.ts`). Each is about 102 kB (12 kB compressed) and contains the whole page: 6 sections under the hero, 20 headings, 20 links, 13 images, and 3,200–4,300 characters of text depending on the language.
- In the browser the application **hydrates** that markup instead of building it (`src/main.tsx`).
- The sections under the hero are hydrated **one at a time**, each behind a gate, on the same schedule Phase 1 used for building them: after the hero's entrance has played, in idle time; one per frame once the visitor starts to move; immediately when something needs the whole page (`ItiPage.tsx`).

A short script in each document's `<head>` decides, before anything is painted, how the visit goes:

| Case | What happens |
|---|---|
| Plain `/en`, `/ar`, `/es`, motion allowed | The written page is shown and hydrated |
| Review link (`?review…`), an anchor (`#contact`), or reduced motion | The written page is never shown; the application builds the page as in Phase 1. These visitors would get a different page from the written one |
| Reload, Back / Forward | Written page, laid out in full at once, so the browser can restore the scroll position |
| Concept pages, editor | Unchanged; they were never prerendered |

Three further details, each there for a measured reason:

- **The written page is shown only once its fonts have arrived** (or after 1.2 s). Otherwise its words appear in a substitute font and jump.
- **The application starts after the first frame is on screen**, not the instant it has downloaded. On a fast line it used to start before the browser had drawn anything; the first frame then waited behind it.
- **The lower sections' pictures and logo masks are held back** until the hero's entrance has played or the visitor moves. A browser fetches the pictures of a section it has not measured as if they were on screen — 380 kB in front of the application on a slow line.

### 4.2 Requirements from the brief

| Requirement | Result | How it was checked |
|---|---|---|
| Hero entrance preserved exactly | Met | Hero screenshot 5.2 s after load pixel-identical (0.00) to Phase 1 in all 10 cases |
| No hydration mismatches | Met | `scripts/perf/hydrate-check.mjs`: 0 console messages on `/en`, `/ar`, `/es`; React kept the written DOM node |
| No duplicate rendering | Met | Same check: the root element after hydration is the element that was written |
| No content flashing | Met by design; **not verified on a real device** | Animated elements are written in their hidden starting state, exactly as the application first renders them |
| No layout shifts | CLS 0 English; 0.015 Arabic (same as Phase 1) | Lighthouse and the 30 s profile |
| No animation replay | Met | Animations start once, at hydration; nothing is rendered twice |
| Slideshow preserved | Met **after a fix** | See 4.3 |
| Time-dependent content preserved | Met | The clock is written empty and set at hydration; verified showing the current time in three languages |
| Map functionality | Met | Egypt zoom, a site card and the United States zoom are pixel-identical to Phase 1 (0.00), with the same images and text |
| Language switching | Met | Late and very early switch (0.4 s into the page), same result as Phase 1 |
| Review and concept routes | Met | 15 routes opened and scrolled: no failed request, no broken image |

Two mismatches were found and removed while building this: the contact form's country list (Node and Chrome name three territories differently) and the clock.

### 4.3 Two defects found by testing, both fixed

Both were mine, both would have shipped without the behaviour test (`scripts/perf/behaviour-check.mjs`), and the first one I had initially dismissed as timing noise in the regression output.

1. **The hero slideshow stopped advancing.** It waits for the next photograph's load event; on a written page the photograph had loaded before React was listening. Fixed in `media.tsx`: a picture that is already complete at hydration is reported as loaded.
2. **A click on a navigation anchor in the first half second went nowhere, and the lower sections vanished for a moment.** When React re-renders a part that is still waiting behind its gate, it discards the written markup and rebuilds it. Fixed in `ItiPage.tsx`: a press on any control, a key that activates one, Back / Forward and Home / End open every gate first.

### 4.4 Comparison and decision

| | Phase 1 (built in the browser) | Phase 2 (prerendered) |
|---|---|---|
| First paint, slow phone | 3.4 s / 4.0 s | 2.4 s / 3.1 s |
| Early key press → next frame | 1.9 s / 2.6 s | 72 ms / 68 ms |
| Lighthouse mobile Performance | 91 / 82 | 93 / 85 |
| Lighthouse FCP, mobile | 1.74 s / 1.86 s | 0.91 s / 0.91 s |
| Lighthouse LCP, mobile | 3.05 s / 4.24 s | 3.23 s / 4.28 s |
| Lighthouse Speed Index, mobile | 3.4 s / 3.4 s | 2.4 s / 2.4 s |
| Content without JavaScript | none | full |
| Document size | 0.9 kB | 12.1 kB compressed |
| Total blocking, 30 s | 9.9 s / 10.0 s | 10.1 s / 11.2 s |

**Kept.** It is measurably better where a visitor feels it and where a crawler reads it, and slightly better in Lighthouse (its LCP is a little later, its FCP and Speed Index much earlier). It does add moving parts: a second build step, a head script with five states, and a rule that every gate must open before React re-renders the page. That last rule is the kind of thing that breaks when someone adds a feature without knowing it; it is documented in the code and covered by the behaviour test.

Several intermediate versions scored *worse* than Phase 1 in Lighthouse (56–86) before the causes were found: the whole page sitting inside a Suspense boundary (so React hydrated the hero itself late), a scheduling slip that opened every gate at once, and the early picture fetches. `ITI_PRERENDER=0`, `ITI_DEFER=0` and `ITI_WAIT=0` switch the three mechanisms off individually at build time for comparison.

---

## 5. Arabic mobile

Alternating with Phase 1 on the final code (3 rounds, median): Performance 82 → 85, FCP 1.86 → 0.91 s, LCP 4.24 → 4.28 s, Speed Index 3.44 → 2.44 s, CLS 0.0146 → 0.0146, transfer 1,197 → 1,157 kB. (An earlier five-round series on a busier machine gave 82 → 81.) Font transfer is unchanged at 254 kB.

Five loading strategies were built and measured one after another (Lighthouse mobile, 3 runs each), with the Phase 1 build measured before and after as a control:

| Strategy | Perf (runs) | FCP | LCP | CLS |
|---|---|---|---|---|
| Control: Phase 1, before | 57 (57/48/78) | 2.13 s | 4.71 s | 0 |
| A — preload weights 700, 400, 600; show when they arrive **(kept)** | 80 (79/82/80) | 0.91 s | 4.36 s | 0.015 |
| B — as A, and also wait for the faces holding spaces and Latin letters | 61 (50/61/74) | 0.91 s | 4.36 s | 0 |
| C — preload 700 and 400 only | 68 (56/86/68) | 0.91 s | 4.24 s | 0.015 |
| D — no preload | 65 (42/65/85) | 0.90 s | 4.30 s | 0 |
| E — preload three, paint without waiting | 71 (75/46/71) | 0.96 s | 4.36 s | 0 |
| Control: Phase 1, after | 79 (79/79/78) | 2.09 s | 4.53 s | 0.015 |

**The honest reading is that this experiment did not separate the strategies.** The control alone moved from 57 to 79, FCP and LCP are the same across A–E, and the spread within each strategy is larger than the differences between them. CLS came out 0 or 0.015 with no pattern, so it is timing, not strategy. A was kept because it was the only one with three consistent runs. The real-throttle half of this experiment failed to run (a path error in my script) and was not repeated.

What would actually help Arabic, and was not done:

- **A subset of the font containing only the glyphs the page uses.** This needs a font-subsetting tool that is not installed here; installing one is a download I did not make without asking. Likely saving: well over half of the 254 kB.
- **Variable font.** Not evaluated: visual equivalence with the four static weights would have to be established first.
- **Font metric alignment.** Not attempted: it changes how the substitute font is drawn during the swap, which is a visible change.

Arabic CLS did not regress further (0.015 before and after) and did not improve.

---

## 6. JavaScript bundle

First-screen JavaScript: 3 files, 558.8 kB minified, **150.7 kB compressed** (Phase 1: 149.3 kB; the difference is the hydration and gate code). What it is made of, from an unminified build (shares of code; compressed sizes are estimates in proportion):

| Share | ≈ compressed | Origin |
|---|---|---|
| 41 % | 62 kB | react-dom |
| 31 % | 47 kB | framer-motion and its engine (motion-dom, motion-utils) |
| 13 % | 20 kB | the site's sections and components |
| 6 % | 10 kB | react-router |
| 5 % | 7 kB | content: all copy in three languages, and the map's data |
| 3 % | 5 kB | react, scheduler, app shell |

- **d3 and topojson are not in the first-screen bundle**; they load with the map (91.5 kB compressed).
- **Concept-page dependencies (three.js, maplibre-gl) do not enter it**: the first-screen files import nothing but each other.
- **Framer Motion `LazyMotion`**: not applied. The reduced feature set (`domAnimation`) leaves out layout animations, and the navigation bar's active-link indicator uses one (`layoutId`). With the full set (`domMax`) nothing is saved. Replacing that indicator's animation is a behaviour change.
- **Chunk boundaries**: unchanged from Phase 1 (libraries apart from site code). No new request waterfall.

**No reduction was made.** The candidates all need approval: rewriting the bar's indicator to drop the layout engine (≈ 8–10 kB), loading review versions 13/15/16/17 of Vision & Mission on demand (≈ 5 kB), per-language content (≈ 4 kB), a smaller router (≈ 8 kB).

---

## 7. Map

### 7.1 Profile of the idle rotation

| | Desktop, full speed | Phone, 4× slow-down |
|---|---|---|
| Frames per second | 58.7 | 6.8 |
| Median frame | 16.7 ms | 150 ms |
| DOM writes per frame | 40 | 43 |
| Share of JavaScript time: d3 projecting country outlines | 46 % | 33 % |
| React re-rendering the component | 20 % | 14 % |
| Browser (style, layout, paint of the SVG) | 25 % | 48 % |

In this test browser (no GPU) the main thread was busy almost without pause while the globe turned at 60 frames a second, about three quarters of that in JavaScript. The single largest item is the United States outline: about 48,000 characters of path data regenerated every frame.

The rotation already stops when the map is off screen, on hover, on drag and when zoomed. Memory was stable (heap 31–40 MB after 30 s). Not measured: GPU load (no GPU in this environment), and frame times on a real phone.

### 7.2 What was tried

**Skipping d3's adaptive resampling while the globe idles.** Tested exhaustively for exactly that state — every 0.01° of a full turn, all seven market countries, 252,000 paths compared as strings (`scripts/perf/geo-equiv.mjs`). **48,431 differed**, and the saving was only 22 %. Not used.

**Memoizing the two side panels** so React skips them each frame: estimated at about 5 % of a frame, against the risk of stale state in a 2,100-line component. Not done.

### 7.3 Precomputed data now invalidates correctly

`regions.meta.json` now records the SHA-1 of the outlines it was computed from. Every build and dev-server start compares it with the outlines on disk and recomputes when they differ (`vite.config.ts`, `scripts/build-globe-meta.mjs`). Tested by changing one coordinate without changing the number of records: recomputed; restoring it: recomputed again; unchanged: left alone.

### 7.4 Recommendation

The effective fix is a lighter outline for the whole-globe view (the United States at 1:50m is far more detail than a 120-pixel shape can show). It would cut the per-frame geometry several-fold, but its output is not character-for-character identical to today's, so it needs your approval and a visual comparison.

---

## 8. Images

| Item | Result |
|---|---|
| Company logos as lossless WebP | **Done.** 399 → 258 kB (35 % smaller). Each file compared the way the page uses it: alpha channel identical, colour identical wherever a pixel is not fully transparent, and identical when composited over Mist, white and navy. The only differences are colour values under fully transparent pixels. Businesses-section screenshots: 0.00 difference in all 10 cases |
| In-between hero sizes (720 and 1280 px) | **Tried and withdrawn.** At the existing encoder settings they were 30–40 % smaller than the next size up but 0.1–2.5 dB *less* faithful to the original at the size a phone shows them (a phone scaling a larger file down averages its compression away). Encoded well enough to match, they saved 3–13 % on most slides, 24 % on one, and were *larger* on one. Files removed |
| The three images Lighthouse flags (estimated 184 kB) | **Left as they are.** Two are the Vision & Mission photographs the client asked to keep at the highest quality; the third is a hero slide at the standard setting |
| Hero preload | Now written from the image manifest at build time, so it can never list a different set of files from the one the image itself chooses from |
| Slideshow loading, decode cost, priorities, duplicate downloads | Reviewed; no change. The hero image is requested once (preload and image share one request); the second slide loads at low priority |
| Image script | `build-assets.mjs` no longer drops the cut-outs' entries from the manifest when run alone, and takes `--only=` |

---

## 9. Asset cleanup

`scripts/audit-assets.mjs` lists every file under `public/` that no route can request. It reads every source file — the site in three languages, review versions, concept pages, the editor — and treats a folder as used whenever its address is built from a variable.

| | Files | Size |
|---|---|---|
| Unreferenced responsive copies (23 retired photo sets) and one template leftover | 141 | 18.1 MB |
| Source photographs for the image pipeline | 48 | 10.6 MB |
| Logo PNGs replaced by WebP | 16 | 0.4 MB |

All were **moved, not deleted**, to `assets-src/` (see its README). `public/` went from 51 MB to 23 MB; the deployed build from 54.4 MB to 25.8 MB.

Kept in `public/` although they look like sources: the six `value-*.jpg` files, which the editor (`/admin`) loads.

The image scripts read sources from `assets-src/photos` and skip the retired sets (`scripts/retired-photos.mjs`), so re-running them does not put the copies back.

Verified after the move: 15 routes opened and scrolled to the end (`scripts/perf/routes-check.mjs`) — no failed request and no broken image on any. One console error exists on `/v5` ("Worker failed to load", from the concept page's map library); it is present in the Phase 1 build too and comes from a file that is byte-identical in the original baseline.

---

## 10. Regression testing

Same method as Phase 1 (10 cases: three languages × three screen sizes, plus review versions 15 and 17), Phase 2 against Phase 1.

| Check | Result |
|---|---|
| Page height, all 10 cases | Identical |
| Position and height of every section | Identical |
| Layout box and type of every element (420–468 per case) | Identical except the two items that differ between any two runs: the clock, and the hero caption's box |
| Loaded fonts | Identical |
| Section text | Identical except the clock and the hero caption |
| Images | Identical except the logo files' extension (`.png` → `.webp`) |
| Screenshots: hero | 0.00 in all 10 cases |
| Screenshots: all other sections except the map | 0.00–0.05 (the 0.05 is the clock) |
| Map: Egypt zoom, a site card, United States zoom | 0.00 / 0.00 % — pixel-identical, same images, same text |
| Hydration | Clean on `/en`, `/ar`, `/es` |
| Behaviour: slideshow, language switch (late and early), reload, anchor click (early and late) | Same as Phase 1; reload now restores the scroll position |

**A caveat about the hero caption.** In the first regression run the caption differed (Phase 2 showed the first slide, Phase 1 the second). I read that as slideshow timing, as it had been in Phase 1. It was the slideshow defect of section 4.3. The table above is from the snapshots repeated on the final code, after both fixes, where the caption no longer differs.

Checked by type check (0 errors), lint (0 errors; 28 warnings — the 26 the committed code already had, one from Phase 1, and one from this phase for the effect that fills the country list once the page is live) and production build.

**Not covered**: Firefox, Safari, real devices; the written page on a browser without `content-visibility` (it falls back to laying the whole page out at once, by design, untested); hover and focus states; the contact form's flow; a visitor with JavaScript disabled, who now sees the navigation and the page's static parts but not the animated ones.

---

## 11. Confirmation on the final code

The two fixes of section 4.3 were made after the main measurement series (the one behind section 3.1 and the desktop figures). The regression snapshots, Lighthouse and the early-key test were then repeated on the final code; the machine was quieter for this series than for the main one.

**Lighthouse, mobile, alternating, 3 rounds (median; Performance of each run in brackets)**

| | Perf | FCP | LCP | TBT | CLS | Speed Index | Transfer |
|---|---|---|---|---|---|---|---|
| `/en` Phase 1 | 91 (91/90/93) | 1.74 s | 3.05 s | 76 ms | 0 | 3.38 s | 1,008 kB |
| `/en` Phase 2 | **93** (94/92/93) | 0.91 s | 3.23 s | 35 ms | 0 | 2.40 s | 969 kB |
| `/ar` Phase 1 | 82 (82/84/81) | 1.86 s | 4.24 s | 69 ms | 0.015 | 3.44 s | 1,197 kB |
| `/ar` Phase 2 | **85** (85/85/82) | 0.91 s | 4.28 s | 108 ms | 0.015 | 2.44 s | 1,157 kB |

Accessibility 96, Best Practices 100, SEO 100 in every run of both builds.

**Lighthouse, desktop, alternating, 3 rounds (main series)**

| | Perf | FCP | LCP | TBT | CLS | Speed Index |
|---|---|---|---|---|---|---|
| `/en` Phase 1 | 99 | 0.45 s | 0.69 s | 0 | 0 | 1.10 s |
| `/en` Phase 2 | 99 | 0.25 s | 0.73 s | 0 | 0 | 0.96 s |
| `/ar` Phase 1 | 99 | 0.40 s | 0.93 s | 0 | 0.026 | 1.04 s |
| `/ar` Phase 2 | 99 | 0.25 s | 0.83 s | 0 | 0.015 | 0.97 s |

**For the record, the main mobile series (5 rounds, busier machine)**: English Phase 1 60 (53/60/56/90/92), Phase 2 92 (93/73/92/92/93); Arabic Phase 1 82 (83/82/77/82/84), Phase 2 81 (65/78/85/85/81). The spread inside each build is the reason single Lighthouse runs on this machine mean little.

**A key pressed 0.3 s after first paint, slow phone, alternating (3 rounds English, 2 Arabic)**

| | Handler | Key → next frame | Longest task after |
|---|---|---|---|
| English Phase 1 | 1,657 ms | 1,928 ms | 1,659 ms |
| English Phase 2 | 13 ms | 72 ms | 242 ms |
| Arabic Phase 1 | 2,327 ms | 2,612 ms | 2,331 ms |
| Arabic Phase 2 | 17 ms | 68 ms | 254 ms |

The 30-second profile (section 3.1) was not repeated on the final code; the two fixes do not touch what it measures, but that is an inference, not a measurement.

Raw output of both series is in `docs/perf-2026-12-02/`.

---

## 12. Files

**Changed in this phase**: `vite.config.ts` · `index.html` · `package.json` · `src/main.tsx` · `src/App.tsx` · `src/versions/iti/ItiPage.tsx` · `ItiSections.tsx` · `ItiFootprint.tsx` · `media.tsx` · `imageManifest.json` · `scripts/build-assets.mjs` · `build-embeds.mjs` · `build-logo-marks.mjs` · `build-globe-meta.mjs` · `docs/CLAUDE_HANDOFF_ITI_Landing.md`

**Added**: `src/entry-server.tsx` · `src/prerender.ts` · `scripts/audit-assets.mjs` · `scripts/retired-photos.mjs` · `scripts/build-globe-meta.d.mts` · `assets-src/` · `public/iti/logos/grid/*.webp` · measurement tools in `scripts/perf/` (`prof30`, `ab`, `lh-ab`, `hydrate-check`, `hydrate-diff`, `behaviour-check`, `routes-check`, `gates`, `stall`, `stallcount`, `filmstrip`, `mapprof`, `geo-equiv`, `logo-webp-check`, `variant-check`, `variant-tune`, `bundle-parts`) · this report

**Moved out of `public/`**: 205 files (section 9).

**Not touched**: `src/index.css`, `content.ts`, every photograph, every animation definition, the concept pages.

---

## 13. Status

**Completed and tested**: prerendering with progressive hydration; the improved fallback path; logo WebP; asset cleanup; map data invalidation; the countries list; all regression and behaviour checks listed above.

**Completed, tested only locally**: everything that depends on the host. The Vercel rules from Phase 1 have still not run on Vercel, and the build now has a second step (the Node build for prerendering) that has only run on this machine. The first deployment should be checked for both.

**Investigated, no change made**: JavaScript bundle; map rotation; the three flagged images; Arabic font strategies.

**Tried and withdrawn**: in-between hero image sizes; skipping resampling on the globe.

**Not done**: an Arabic font subset (needs a tool I did not install); a deeper look at the scrolling phase; anything after "Check admin" in the brief.

**Not tested**: real devices and other browsers; the map's GPU cost; INP and TTFB in the field.

---

## 14. Recommendations that need your approval

| # | Recommendation | Expected effect |
|---|---|---|
| 1 | A lighter country outline for the whole-globe view | Cuts the largest remaining cost (the idle rotation) several-fold. Not bit-identical output |
| 2 | An Arabic font subset limited to the page's glyphs (needs a subsetting tool installed) | Arabic fonts from 254 kB to perhaps 100 kB; the main lever left for Arabic LCP |
| 3 | Shorten or remove the hero lead's 0.85 s entrance delay | The only thing that moves Lighthouse LCP now |
| 4 | Replace the navigation indicator's layout animation so the animation library's layout engine can be dropped | ≈ 8–10 kB less JavaScript |
| 5 | Load review versions 13/15/16/17 on demand | ≈ 5 kB less JavaScript for ordinary visitors |
| 6 | Delete `assets-src/retired/` | 18.5 MB out of the repository |
| 7 | Still open from Phase 1: the empty `favicon.svg`, footer text contrast, the `react-router` upgrade, `SITE_URL` in Vercel, the social links | — |
