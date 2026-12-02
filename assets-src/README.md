# assets-src

Files the repository keeps but the site does not serve. Nothing in here is deployed: only `public/` is.

| Folder | What it is |
|---|---|
| `photos/` | Source photographs for the image pipeline (`scripts/build-assets.mjs`, `scripts/build-embeds.mjs`). They used to sit in `public/iti/photos`, where they were deployed although no page loads them. The six `value-*.jpg` files stayed there, because the editor (`/admin`) does load those. |
| `retired/` | Responsive copies (`<name>-<width>.avif` / `.webp`) of photo sets that no page uses any more, and one leftover file from the project template. Same paths as they had under `public/`. Their names are listed in `scripts/retired-photos.mjs`, and the image scripts skip them. |

Moved here on 2 December 2026 after `node scripts/audit-assets.mjs` found them unreferenced by every route: the site in three languages, review versions 13–17, the concept pages and the editor.

To bring a retired set back: remove its name from `scripts/retired-photos.mjs` and run the script that builds it (`npm run assets`, or `node scripts/build-embeds.mjs` for the `embed-*` cut-outs). The copies in `retired/` can then be deleted.

`retired/` can be deleted altogether once nobody expects those versions to return; `photos/` should stay.
