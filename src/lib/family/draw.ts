// A page is a list of drawing steps in millimetres. The screen turns them into SVG and the PDF
// writer into vector shapes, so both always show the same page.
export type Seg = [string, ...number[]]
export type Anim = 'bob' | 'pop' | 'climb'
interface Look { f?: string; s?: string; sw?: number; dash?: number[]; o?: number; a?: Anim }
export type Op = Look & (
  | { k: 'r'; x: number; y: number; w: number; h: number; r: number }
  | { k: 'c'; x: number; y: number; r: number }
  | { k: 'p'; segs: Seg[] }
  | { k: 't'; x: number; y: number; s: string; z: number; b: Weight; al: 'left' | 'center' | 'right' })
export type Weight = 400 | 600 | 800
export interface PageOut { key: string; title: string; ops: Op[]; say: string }
/** Width of a string in mm at a size in points. */
export type Measure = (s: string, z: number, b: Weight) => number
export const PT = 0.3528, INK = '#1E293B', SOFT = '#526077', LINE = '#DDE3EC', BRAND = '#5546BD'

/** SVG path text to absolute M, L, C and Z steps, scaled and moved. */
export function path(d: string, x = 0, y = 0, k = 1): Seg[] {
  const tk = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? [], out: Seg[] = []
  let i = 0, cmd = '', cx = 0, cy = 0, sx = 0, sy = 0, px = 0, py = 0, last = ''
  const put = (c: string, ...n: number[]) => out.push([c, ...n.map((v, j) => +((j % 2 ? y : x) + v * k).toFixed(3))])
  // Arc flags may be written without separators, for example "a2 2 0 012 2".
  const num = () => +tk[i++], flag = () => { const s = tk[i]; if (s.length > 1) { tk[i] = s.slice(1); return +s[0] } i++; return +s }
  while (i < tk.length) {
    if (/[a-zA-Z]/.test(tk[i])) cmd = tk[i++]
    const C = cmd.toUpperCase(), rel = cmd !== C, ox = rel ? cx : 0, oy = rel ? cy : 0
    if (C === 'Z') { out.push(['Z']); cx = sx; cy = sy }
    else if (C === 'M') { cx = ox + num(); cy = oy + num(); sx = cx; sy = cy; put('M', cx, cy); cmd = rel ? 'l' : 'L' }
    else if (C === 'L') { cx = ox + num(); cy = oy + num(); put('L', cx, cy) }
    else if (C === 'H') { cx = ox + num(); put('L', cx, cy) }
    else if (C === 'V') { cy = oy + num(); put('L', cx, cy) }
    else if (C === 'C' || C === 'S') {
      const sm = C === 'S', a = sm ? (/[CS]/.test(last) ? 2 * cx - px : cx) : ox + num(), b = sm ? (/[CS]/.test(last) ? 2 * cy - py : cy) : oy + num()
      px = ox + num(); py = oy + num(); cx = ox + num(); cy = oy + num(); put('C', a, b, px, py, cx, cy)
    } else if (C === 'Q') { const a = ox + num(), b = oy + num(), ex = ox + num(), ey = oy + num(); put('C', cx + 2 / 3 * (a - cx), cy + 2 / 3 * (b - cy), ex + 2 / 3 * (a - ex), ey + 2 / 3 * (b - ey), ex, ey); cx = ex; cy = ey }
    else if (C === 'A') {
      let rx = Math.abs(num()), ry = Math.abs(num()); const phi = num() * Math.PI / 180, big = flag(), sw = flag(), ex = ox + num(), ey = oy + num()
      const cs = Math.cos(phi), sn = Math.sin(phi), dx = (cx - ex) / 2, dy = (cy - ey) / 2, x1 = cs * dx + sn * dy, y1 = -sn * dx + cs * dy, L = x1 * x1 / (rx * rx) + y1 * y1 / (ry * ry)
      if (L > 1) { rx *= Math.sqrt(L); ry *= Math.sqrt(L) }
      const q = Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1) / (rx * rx * y1 * y1 + ry * ry * x1 * x1))) * (big === sw ? -1 : 1), c1 = q * rx * y1 / ry, c2 = -q * ry * x1 / rx
      const mx = cs * c1 - sn * c2 + (cx + ex) / 2, my = sn * c1 + cs * c2 + (cy + ey) / 2, t0 = Math.atan2((y1 - c2) / ry, (x1 - c1) / rx); let dt = Math.atan2((-y1 - c2) / ry, (-x1 - c1) / rx) - t0
      if (sw && dt < 0) dt += 2 * Math.PI; if (!sw && dt > 0) dt -= 2 * Math.PI
      const n = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-6)), h = dt / n, t = 4 / 3 * Math.tan(h / 4), P = (u: number, v: number): [number, number] => [mx + cs * rx * u - sn * ry * v, my + sn * rx * u + cs * ry * v]
      for (let j = 0; j < n; j++) { const a = t0 + j * h, b = a + h; put('C', ...P(Math.cos(a) - t * Math.sin(a), Math.sin(a) + t * Math.cos(a)), ...P(Math.cos(b) + t * Math.sin(b), Math.sin(b) - t * Math.cos(b)), ...P(Math.cos(b), Math.sin(b))) }
      cx = ex; cy = ey
    } else throw new Error('Unknown path step ' + cmd)
    last = C
  }
  return out
}

const plain = (s: string) => s.replace(/[^\x20-\x7e\xa0-\u017f–—‘’“”•…]/g, '')
/** Drawing surface for one page. */
export class Pen {
  ops: Op[] = []; anim?: Anim
  private m: Measure
  constructor(m: Measure) { this.m = m }
  private add(o: Op) { this.ops.push(this.anim ? { ...o, a: this.anim } : o) }
  move(a: Anim, draw: () => void) { this.anim = a; draw(); this.anim = undefined }
  rect(x: number, y: number, w: number, h: number, r: number, l: Look) { this.add({ k: 'r', x, y, w, h, r: Math.min(r, w / 2, h / 2), ...l }) }
  circle(x: number, y: number, r: number, l: Look) { this.add({ k: 'c', x, y, r, ...l }) }
  path(d: string, l: Look, x = 0, y = 0, k = 1) { this.add({ k: 'p', segs: path(d, x, y, k), ...l }) }
  line(pts: [number, number][], l: Look) { if (pts.length > 1) this.add({ k: 'p', segs: pts.map((p, i) => [i ? 'L' : 'M', ...p] as Seg), ...l }) }
  width(s: string, z: number, b: Weight = 400) { return this.m(plain(s), z, b) }
  wrap(s: string, z: number, w: number, b: Weight = 400): string[] {
    const out: string[] = []
    for (const para of plain(s).split('\n')) { let cur = ''; for (const word of para.split(' ')) { const next = cur ? cur + ' ' + word : word; if (cur && this.m(next, z, b) > w) { out.push(cur); cur = word } else cur = next } out.push(cur) }
    return out
  }
  /** Writes wrapped text with its top edge at y. Returns the y below it. */
  text(s: string, x: number, y: number, z: number, o: { w?: number; b?: Weight; c?: string; al?: 'left' | 'center' | 'right'; max?: number; lh?: number } = {}): number {
    const b = o.b ?? 400, lh = z * PT * (o.lh ?? 1.28); let ls = o.w ? this.wrap(s, z, o.w, b) : [plain(s)]
    if (o.max && ls.length > o.max) { ls = ls.slice(0, o.max); let t = ls[o.max - 1]; while (t && this.m(t + '…', z, b) > (o.w ?? 999)) t = t.slice(0, -1); ls[o.max - 1] = t.replace(/[\s,.;]+$/, '') + '…' }
    ls.forEach((l, i) => this.add({ k: 't', x, y: y + z * PT * .98 + i * lh, s: l, z, b, al: o.al ?? 'left', f: o.c ?? INK }))
    return y + ls.length * lh
  }
}
