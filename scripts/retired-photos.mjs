/**
 * Photo sets that no page uses any more (sections and review versions that were withdrawn). Their source files are
 * kept in assets-src/photos, and the responsive copies made from them were moved to assets-src/retired — out of
 * public/, so they are no longer part of what is deployed. The image scripts skip these names, so re-running them
 * does not put the copies back. To bring one back into use, take its name off this list and run the script again.
 *
 * Verified unused on 2026-12-02 with `node scripts/audit-assets.mjs` (every route: the site in three languages, the
 * review versions 13–17, the concept pages and the editor).
 */
export const RETIRED = new Set([
  'bmic-night',
  'cleopatra-team',
  'purpose-plant',
  'purpose-port',
  'purpose-terminal',
  'embed-day-1',
  'embed-day-2',
  'embed-day-3',
  'embed-day-4',
  'embed-day-5',
  'embed-day-6',
  'embed-day-7',
  'embed-day-8',
  'embed-day-10',
  'embed-dusk-1',
  'embed-dusk-2',
  'embed-dusk-3',
  'embed-night-1',
  'embed-night-2',
  'embed-night-3',
  'embed-night-4',
  'embed-night-5',
  'embed-night-6',
])
