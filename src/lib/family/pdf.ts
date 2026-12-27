// Draws the page list with jsPDF as vector shapes and real, selectable text.
import { jsPDF } from 'jspdf'
import type { Measure, Op, PageOut, Weight } from './draw.ts'

export type Fonts = Record<Weight, string>                       // base64 TrueType data
const NAME: Record<Weight, string> = { 400: 'N4', 600: 'N6', 800: 'N8' }
const rgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
export const newDoc = (f: Fonts) => { const d = new jsPDF({ unit: 'mm', format: 'a4', compress: true }); for (const w of [400, 600, 800] as const) { d.addFileToVFS(NAME[w] + '.ttf', f[w]); d.addFont(NAME[w] + '.ttf', NAME[w], 'normal') } return d }
export function measurer(f: Fonts): Measure {
  const d = newDoc(f), seen = new Map<string, number>()
  return (s, z, b) => { const k = b + s; let u = seen.get(k); if (u === undefined) { d.setFont(NAME[b], 'normal'); d.setFontSize(10); u = d.getTextWidth(s) / 10; seen.set(k, u) } return u * z }
}
export function familyPdf(pages: PageOut[], f: Fonts, title: string): Blob
export function familyPdf(pages: PageOut[], f: Fonts, title: string, raw: true): Uint8Array
export function familyPdf(pages: PageOut[], f: Fonts, title: string, raw?: true): Blob | Uint8Array {
  const d = newDoc(f); d.setLineCap('round'); d.setLineJoin('round'); d.setProperties({ title, creator: 'YUVi' }); d.setLanguage('en')
  pages.forEach((pg, i) => { if (i) { d.addPage(); d.setLineCap('round'); d.setLineJoin('round') } pg.ops.forEach(o => draw(d, o)); d.outline.add(null, pg.title, { pageNumber: i + 1 }) })
  return raw ? new Uint8Array(d.output('arraybuffer')) : d.output('blob')
}
function draw(d: jsPDF, o: Op) {
  if (o.k === 't') { d.setFont(NAME[o.b], 'normal'); d.setFontSize(o.z); d.setTextColor(...rgb(o.f!)); d.text(o.s, o.x, o.y, { align: o.al }); return }
  if (o.f) d.setFillColor(...rgb(o.f)); if (o.s) { d.setDrawColor(...rgb(o.s)); d.setLineWidth(o.sw ?? .3); d.setLineDashPattern(o.dash ?? [], 0) }
  const st = o.f && o.s ? 'FD' : o.f ? 'F' : 'S'; if (!o.f && !o.s) return
  if (o.k === 'c') d.circle(o.x, o.y, o.r, st)
  else if (o.k === 'r') { if (o.r) d.roundedRect(o.x, o.y, o.w, o.h, o.r, o.r, st); else d.rect(o.x, o.y, o.w, o.h, st) }
  else { d.path(o.segs.map(([c, ...n]) => ({ op: c === 'Z' ? 'h' : c.toLowerCase(), c: n }))); if (st === 'FD') d.fillStroke(); else if (st === 'F') d.fill(); else d.stroke() }
}
