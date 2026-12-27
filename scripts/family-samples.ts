// Writes the three example family reports as PDF files. Usage: node --experimental-strip-types scripts/family-samples.ts <folder> [child id | all]
// With "all" it lays out every child's reports and only reports problems; no files are written.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { seed } from '../src/lib/seed.ts'
import { buildFamily } from '../src/lib/family/model.ts'
import { familyPages } from '../src/lib/family/pages.ts'
import { familyPdf, measurer, type Fonts } from '../src/lib/family/pdf.ts'

const { db } = seed(), dir = process.argv[2] ?? 'samples', id = process.argv[3] ?? 'C033', ids = id === 'all' ? db.children.map(c => c.id) : [id], end = process.argv[4] ?? '2026-12-15'; let bad = 0
const fonts = Object.fromEntries([400, 600, 800].map(w => [w, readFileSync(new URL(`../src/lib/family/nunito-${w}.ttf`, import.meta.url)).toString('base64')])) as unknown as Fonts, m = measurer(fonts)
mkdirSync(dir, { recursive: true })
for (const id of ids) for (const [kind, name] of [[1, '1-month-progress-report'], [2, '2-month-goals-achieved-report'], [3, '3-month-assessment-report']] as const) {
  const pages = familyPages(buildFamily(db, id, kind, end), m)
  // Nothing may leave the sheet or run into the page strip.
  for (const [i, p] of pages.entries()) for (const o of p.ops) if (o.k === 't') { const w = m(o.s, o.z, o.b), x = o.al === 'right' ? o.x - w : o.al === 'center' ? o.x - w / 2 : o.x; if (x < 6 || x + w > 204 || (o.y > 266 && o.z > 9 && p.title !== 'Certificate')) { bad++; console.log(`FAIL ${id} ${name} page ${i + 1}: "${o.s}" at ${x.toFixed(0)}–${(x + w).toFixed(0)}, ${o.y.toFixed(0)}`) } }
  if (ids.length > 1) continue
  writeFileSync(`${dir}/${id}-${name}.pdf`, Buffer.from(await familyPdf(pages, fonts, name).arrayBuffer())); console.log(id, name, pages.length, 'pages')
}
if (ids.length > 1) console.log(`${ids.length} children, 3 reports each, ${bad} layout problems`)
process.exit(bad ? 1 : 0)
