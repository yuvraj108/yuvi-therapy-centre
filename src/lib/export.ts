// File output: CSV, Excel and PDF, all generated in the browser for the prototype.
import { strToU8, zipSync } from 'fflate'
import { jsPDF } from 'jspdf'
import type { Doc } from './types.ts'

type Claude = { use: (n: string) => Promise<{ save: (f: { filename: string; data: Blob }) => Promise<unknown> } | null> }
/** Saves a file. Returns false when the viewer declined or the host does not allow downloads. */
export async function save(filename: string, data: Blob): Promise<boolean> {
  const c = (window as unknown as { claude?: Claude }).claude
  if (c?.use) { try { const d = await c.use('downloads'); if (!d) return false; await d.save({ filename, data }); return true } catch { return false } }
  const u = URL.createObjectURL(data), a = Object.assign(document.createElement('a'), { href: u, download: filename })
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); return true
}
export type Table = { head: string[]; rows: (string | number)[][] }
// A leading = + - @ would run as a formula when the file is opened in a spreadsheet.
const safe = (v: string | number) => typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? "'" + v : v
export const csv = (t: Table) => new Blob(['\ufeff' + [t.head, ...t.rows].map(r => r.map(v => `"${String(safe(v)).replace(/"/g, '""')}"`).join(',')).join('\r\n')], { type: 'text/csv' })
const esc = (s: string) => s.replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m]!).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
export function xlsx(sheets: Record<string, Table>) {
  const names = Object.keys(sheets), col = (i: number): string => i < 26 ? String.fromCharCode(65 + i) : col(Math.floor(i / 26) - 1) + col(i % 26), H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', X = 'http://schemas.openxmlformats.org/'
  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(`${H}<Types xmlns="${X}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${names.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`),
    '_rels/.rels': strToU8(`${H}<Relationships xmlns="${X}package/2006/relationships"><Relationship Id="rId1" Type="${X}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    'xl/workbook.xml': strToU8(`${H}<workbook xmlns="${X}spreadsheetml/2006/main" xmlns:r="${X}officeDocument/2006/relationships"><sheets>${names.map((n, i) => `<sheet name="${esc(n.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`),
    'xl/_rels/workbook.xml.rels': strToU8(`${H}<Relationships xmlns="${X}package/2006/relationships">${names.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${X}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${names.length + 1}" Type="${X}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    'xl/styles.xml': strToU8(`${H}<styleSheet xmlns="${X}spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE7E0FF"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf fontId="0" fillId="0" borderId="0" xfId="0"/><xf fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs></styleSheet>`),
  }
  names.forEach((n, i) => {
    const t = sheets[n], w = t.head.map((h, c) => Math.min(48, Math.max(h.length, ...t.rows.map(r => String(r[c] ?? '').length)) + 2))
    files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(`${H}<worksheet xmlns="${X}spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${w.map((x, c) => `<col min="${c + 1}" max="${c + 1}" width="${x}" customWidth="1"/>`).join('')}</cols><sheetData>${[t.head, ...t.rows].map((r, y) => `<row r="${y + 1}">${r.map((v, c) => typeof v === 'number' ? `<c r="${col(c)}${y + 1}"${y ? '' : ' s="1"'}><v>${v}</v></c>` : `<c r="${col(c)}${y + 1}" t="inlineStr"${y ? '' : ' s="1"'}><is><t xml:space="preserve">${esc(String(v ?? ''))}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`)
  })
  return new Blob([zipSync(files) as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

/* PDF. Walks the same block list as the on-screen preview. */
const rgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
const INK = '#1E293B', SOFT = '#64748B', LINE = '#E2E8F0', V = '#6356C7'
export function pdf(d: Doc): Blob {
  const p = new jsPDF({ unit: 'mm', format: 'a4' }), W = 210, M = 18, B = 278, CW = W - 2 * M
  let y = M
  const font = (size: number, bold = false, color = INK) => { p.setFont('helvetica', bold ? 'bold' : 'normal'); p.setFontSize(size); p.setTextColor(...rgb(color)) }
  const fill = (c: string) => p.setFillColor(...rgb(c)), t = (s: string) => s.replace(/[^\x20-\x7e\xa0-\xff–—‘’“”•\n]/g, '')
  const need = (h: number) => { if (y + h > B) { p.addPage(); y = M + 4 } }
  const para = (s: string, size = 10, color = INK, x = M, w = CW) => { for (const line of t(s).split('\n')) { font(size, false, color); for (const l of p.splitTextToSize(line, w) as string[]) { need(size * .5); font(size, false, color); p.text(l, x, y + size * .32); y += size * .5 } y += .8 } }
  // Cover band
  fill('#EFEAFF'); p.rect(0, 0, W, 74, 'F'); fill('#C8B6FF'); p.circle(188, 12, 26, 'F'); fill('#BBD0FF'); p.circle(206, 48, 18, 'F'); fill('#FFD6FF'); p.circle(166, 2, 10, 'F')
  fill(V); p.roundedRect(M, 14, 10, 10, 2.6, 2.6, 'F'); font(11, true, '#FFFFFF'); p.text(d.centre[0] ?? 'Y', M + 5, 20.9, { align: 'center' }); font(11, true); p.text(t(d.centre), M + 14, 20.6)
  font(23, true); p.text(t(d.title), M, 42); font(14, false); p.text(t(d.subtitle), M, 51)
  d.meta.forEach(([k, v], i) => { const x = M + i * CW / d.meta.length; font(8, false, SOFT); p.text(t(k), x, 61); font(9.5, true); p.text((p.splitTextToSize(t(v), CW / d.meta.length - 3) as string[]).slice(0, 2), x, 66) })
  y = 84
  for (const s of d.sections) {
    need(26); font(13, true); p.text(t(s.title), M, y + 4); p.setDrawColor(...rgb('#C8B6FF')); p.setLineWidth(.5); p.line(M, y + 7, W - M, y + 7); y += 12
    for (const b of s.blocks) {
      if (b.t === 'kv') for (const [k, v] of b.rows) { font(9.5, false, SOFT); const kl = p.splitTextToSize(t(k), 50) as string[]; font(9.5); const vl = p.splitTextToSize(t(v), CW - 56) as string[], h = Math.max(kl.length, vl.length) * 4.6 + 1.6; need(h); font(9.5, false, SOFT); p.text(kl, M, y + 3.4); font(9.5); p.text(vl, M + 56, y + 3.4); y += h }
      else if (b.t === 'text') { para(b.text); font(8, false, SOFT); need(5); p.text(t(b.source), M, y + 2.4); y += 5 }
      else if (b.t === 'list') b.items.forEach(i => para('• ' + i))
      else if (b.t === 'note') para(b.text, 8.5, SOFT)
      else if (b.t === 'head') { need(26); y += 1; font(10.5, true, '#43389A'); p.text(t(b.text), M, y + 3.6); y += 6 }
      else if (b.t === 'img') { const q = p.getImageProperties(b.src), h = CW * q.height / q.width; need(h + 7); font(8.5, false, SOFT); p.text(t(b.alt), M, y + 3); p.addImage(b.src, 'PNG', M, y + 5, CW, h); p.setDrawColor(...rgb(LINE)); p.rect(M, y + 5, CW, h); y += h + 7 }
      else if (b.t === 'table') {
        const u = b.widths ?? b.head.map(() => 1), tot = u.reduce((a, c) => a + c, 0), w = u.map(x => x / tot * CW)
        const row = (r: string[], head: boolean) => { font(8.5, head); const c = r.map((v, i) => p.splitTextToSize(t(v), w[i] - 3) as string[]), h = Math.max(...c.map(x => x.length)) * 4 + 3; if (y + h > B) { p.addPage(); y = M + 4; if (!head) row(b.head, true) } if (head) { fill('#F3F0FF'); p.rect(M, y, CW, h, 'F') } font(8.5, head); let x = M; c.forEach((v, i) => { p.text(v, x + 1.5, y + 4.4); x += w[i] }); y += h; p.setDrawColor(...rgb(LINE)); p.setLineWidth(.2); p.line(M, y, W - M, y) }
        need(18); row(b.head, true); b.rows.forEach(r => row(r, false)); y += 3
      } else {
        const bh = b.series.length > 2 ? 3 : 3.6, rh = b.series.length * (bh + .8) + 4
        need(14 + rh); font(9.5, true); p.text(t(b.title), M, y + 3.4); y += 6.5
        let x = M; b.series.forEach(s => { fill(s.color); p.rect(x, y, 3, 3, 'F'); font(8, false, SOFT); p.text(t(s.name), x + 4.4, y + 2.6); x += p.getTextWidth(t(s.name)) + 11 }); y += 6
        for (const r of b.rows) { need(rh); font(8.5); p.text((p.splitTextToSize(t(r.label), 48) as string[]).slice(0, 2), M, y + 3); r.values.forEach((v, i) => { const yy = y + i * (bh + .8); font(8, false, v === null ? SOFT : INK); if (v === null) p.text('No data', M + 52, yy + 2.6); else { const l = Math.max(.6, v / b.max * (CW - 70)); fill(b.series[i].color); p.rect(M + 52, yy, l, bh, 'F'); p.text(r.show ?? `${v}${b.unit}`, M + 53.5 + l, yy + 2.7) } }); y += rh }
        y += 1
      }
      y += 1.5
    }
    y += 4
  }
  const n = p.getNumberOfPages()
  for (let i = 1; i <= n; i++) { p.setPage(i); if (d.draft) { font(8, true, '#B45309'); p.text('DRAFT, not approved', W - M, 9, { align: 'right' }) } font(7.5, false, SOFT); p.text(t(d.footer), M, 289); p.text(`${t(d.ref)}   Page ${i} of ${n}`, W - M, 289, { align: 'right' }) }
  p.setProperties({ title: `${d.title} ${d.ref}`, creator: 'YUVi' })
  return p.output('blob')
}
export const zip = (files: Record<string, Uint8Array>) => new Blob([zipSync(files) as BlobPart], { type: 'application/zip' })
