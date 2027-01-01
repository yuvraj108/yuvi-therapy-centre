// A schedule as a picture: one grid of cells, drawn in the browser. Used for copying and sharing.
import { jsPDF } from 'jspdf'
export type Line = { t: string; color?: string; bold?: boolean }
export type Sheet = { title: string; sub: string; head: string[]; /** Width of each column, compared with the others. */ wide?: number[]; rows: Line[][][] }

export async function draw(s: Sheet, scale = 2): Promise<HTMLCanvasElement> {
  await document.fonts?.ready
  const F = getComputedStyle(document.body).fontFamily || 'sans-serif', M = 32, LH = 22, PAD = 9, n = s.head.length, w0 = s.wide ?? s.head.map(() => 1), unit = Math.max(n <= 4 ? 260 : 156, 0), sum = w0.reduce((a, b) => a + b, 0), W = Math.max(900, Math.round(M * 2 + unit * sum)), col = w0.map(x => (W - 2 * M) * x / sum)
  const c = document.createElement('canvas'), heights = s.rows.map(r => Math.max(40, ...r.map(x => x.length * LH + 2 * PAD))), top = 104, headH = s.head.some(Boolean) ? 38 : 0, H = top + headH + heights.reduce((a, b) => a + b, 0) + 48
  // Browsers refuse very large pictures, so a long list is drawn at a lower scale.
  const k = Math.min(scale, 16000 / H, 8000 / W); c.width = Math.round(W * k); c.height = Math.round(H * k)
  const g = c.getContext('2d')!; g.scale(k, k); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#6356C7'; g.fillRect(0, 0, W, 6)
  const text = (t: string, x: number, y: number, max: number, size: number, weight: number, ink: string) => { g.font = `${weight} ${size}px ${F}`; g.fillStyle = ink; let v = t; if (g.measureText(v).width > max) { while (v.length > 1 && g.measureText(v + '…').width > max) v = v.slice(0, -1); v += '…' } g.fillText(v, x, y) }
  text(s.title, M, 50, W - 2 * M, 26, 700, '#1E293B'); text(s.sub, M, 78, W - 2 * M, 15, 400, '#52607A')
  let y = top, x = M
  if (headH) { g.fillStyle = '#F1EFFF'; g.fillRect(M, y, W - 2 * M, headH); s.head.forEach((h, i) => { text(h, x + PAD, y + 25, col[i] - 2 * PAD, 14, 600, '#43389A'); x += col[i] }); y += headH }
  s.rows.forEach((r, j) => { x = M; r.forEach((cell, i) => { cell.forEach((l, q) => { const yy = y + PAD + q * LH; if (l.color) { g.fillStyle = l.color; g.beginPath(); g.arc(x + PAD + 5, yy + 11, 4.5, 0, 7); g.fill() } text(l.t, x + PAD + (l.color ? 16 : 0), yy + 16, col[i] - 2 * PAD - (l.color ? 16 : 0), 14, l.bold ? 600 : 400, '#1E293B') }); x += col[i] }); y += heights[j]; g.fillStyle = '#E2E8F0'; g.fillRect(M, y - 1, W - 2 * M, 1) })
  text('YUVi Therapy Centre', M, H - 18, W - 2 * M, 13, 400, '#52607A')
  return c
}
export const png = (c: HTMLCanvasElement) => new Promise<Blob>((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('No picture was made')), 'image/png'))
export function picturePdf(c: HTMLCanvasElement): Blob {
  const p = new jsPDF({ unit: 'mm', format: 'a4', orientation: c.width >= c.height ? 'landscape' : 'portrait' }), W = p.internal.pageSize.getWidth() - 16, H = p.internal.pageSize.getHeight() - 16, slice = Math.floor(c.width * H / W)
  if (c.height <= slice * 1.25) { const k = Math.min(W / c.width, H / c.height); p.addImage(c.toDataURL('image/jpeg', .92), 'JPEG', 8 + (W - c.width * k) / 2, 8, c.width * k, c.height * k) }
  // A long schedule goes over several pages rather than being shrunk until nobody can read it.
  else for (let y = 0, i = 0; y < c.height; y += slice, i++) { const q = document.createElement('canvas'), h = Math.min(slice, c.height - y); q.width = c.width; q.height = h; q.getContext('2d')!.drawImage(c, 0, -y); if (i) p.addPage(); p.addImage(q.toDataURL('image/jpeg', .92), 'JPEG', 8, 8, W, h * W / c.width) }
  return p.output('blob')
}
/** The same schedule as plain words, for a message. Empty days and people are left out. */
export const words = (s: Sheet, max = 40) => { const l = s.rows.flatMap(r => { const first = r[0].map(x => x.t).join(' '); return r.slice(1).flatMap((c, i) => c.length ? [`${first}${s.head[i + 1] && s.head[i + 1] !== 'Session' ? `, ${s.head[i + 1]}` : ''}: ${c.map(x => x.t).join('; ')}`] : []) }); return [s.title, s.sub, '', ...l.slice(0, max), ...(l.length > max ? [`and ${l.length - max} more lines`] : [])].join('\n') }
