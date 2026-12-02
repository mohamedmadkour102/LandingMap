/**
 * Which files under public/ does the site actually use?
 *
 *   node scripts/audit-assets.mjs            report
 *   node scripts/audit-assets.mjs --json     the same, as JSON on stdout
 *
 * A file counts as used when any source file (every route: the site in three languages, the review versions, the
 * concept pages, the editor), index.html or a stylesheet can produce its address:
 *   · its path or its bare file name appears literally, or
 *   · it is a responsive copy (<key>-<width>.avif|webp) of a photo key that appears as a quoted string — keys reach
 *     the page through <Picture k="…">, photoUrl('…') and the content file, always as whole quoted strings, or
 *   · it sits in a folder whose address is built from a template with a variable name (`/iti/logos/grid/${…}`,
 *     `/iti/earth/region-${…}`, `/iti/photos/value-${…}`): those folders are kept whole.
 * Everything else is reported as unreferenced. The report is a list, not an action: moving files is done separately.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]))
const rel = (f) => path.relative(ROOT, f).replaceAll('\\', '/')

const sources = [...walk(path.join(ROOT, 'src')).filter((f) => /\.(tsx?|css|json)$/.test(f) && !f.endsWith('imageManifest.json')), path.join(ROOT, 'index.html')]
const text = sources.map((f) => fs.readFileSync(f, 'utf8')).join('\n')
// photo keys count only where code names them: a key that merely appears in a data file (embedAspect.json lists every
// cut-out ever made) is not thereby used
const code = sources.filter((f) => !f.endsWith('.json')).map((f) => fs.readFileSync(f, 'utf8')).join('\n')
const quoted = new Set([...code.matchAll(/['"`]([A-Za-z0-9][A-Za-z0-9_-]*)['"`]/g)].map((m) => m[1]))
// address templates with a variable part: the literal prefix up to the first ${
const templates = [...text.matchAll(/[`'"](\/[A-Za-z0-9_\-/.]*?)\$\{/g)].map((m) => m[1]).filter((p) => p.length > 1)

const files = walk(path.join(ROOT, 'public')).map(rel)
const used = []
const unused = []
for (const f of files) {
  const url = f.replace(/^public/, '')
  const name = path.posix.basename(url)
  const sized = name.match(/^(.+)-(\d+)\.(avif|webp)$/)
  const why = text.includes(url)
    ? 'path'
    : url.startsWith('/iti/img/') && sized
      ? quoted.has(sized[1]) ? 'photo key' : null
      : text.includes(name)
        ? 'file name'
        : templates.some((t) => url.startsWith(t)) && !url.startsWith('/iti/img/')
          ? 'address template'
          : url.startsWith('/fonts/') || /^\/(robots\.txt|og-image\.jpg|favicon\.svg)$/.test(url)
            ? 'named in the stylesheet / document head'
            : null
  ;(why ? used : unused).push({ file: f, size: fs.statSync(path.join(ROOT, f)).size, why })
}
const mb = (n) => (n / 1048576).toFixed(1) + ' MB'
const sum = (a) => a.reduce((n, x) => n + x.size, 0)
const groups = {}
for (const u of unused) {
  const g = u.file.startsWith('public/iti/img/') ? 'public/iti/img/' + path.posix.basename(u.file).replace(/-\d+\.(avif|webp)$/, '') : path.posix.dirname(u.file)
  ;(groups[g] ||= { n: 0, size: 0 }).n++
  groups[g].size += u.size
}
if (process.argv.includes('--json')) console.log(JSON.stringify({ unused: unused.map((u) => u.file), templates: [...new Set(templates)] }))
else {
  console.log(`public/: ${files.length} files, ${mb(sum([...used, ...unused]))}; used ${used.length} (${mb(sum(used))}); unreferenced ${unused.length} (${mb(sum(unused))})`)
  console.log('address templates found in the source:', [...new Set(templates)].join('  ') || '—')
  console.log('unreferenced, by folder or photo key:')
  for (const [g, v] of Object.entries(groups).sort((a, c) => c[1].size - a[1].size)) console.log(`  ${(v.size / 1024).toFixed(0).padStart(7)} kB  ${String(v.n).padStart(3)} file(s)  ${g}`)
}
