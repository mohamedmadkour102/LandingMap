/** Types for build-globe-meta.mjs, which vite.config.ts imports. */
export function fingerprintOf(buf: Uint8Array): string
/** true when regions.meta.json was computed from the regions.topo.json that is on disk now */
export function globeMetaIsCurrent(): boolean
/** recomputes regions.meta.json; returns the number of countries */
export function buildGlobeMeta(): number
