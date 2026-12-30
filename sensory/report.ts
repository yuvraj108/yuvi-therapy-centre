// The PDF: page 1 pictures, page 2 what it means, page 3 every answer.
import { Pen, INK, SOFT, LINE, BRAND } from '../src/lib/family/draw'
import { disc, pic } from '../src/lib/family/art'
import { familyPdf } from '../src/lib/family/pdf'
import { FONTS, measure } from '../src/lib/family/fonts'
import { age, fmt } from '../src/lib/date'
import type { PageOut } from '../src/lib/family/draw'
import { AREA_LIST, CANNOT, OFTEN, PATTERNS, SHADE, before, byPattern, finding, tally, talkFirst, type Tally } from './questions'
import type { Centre, Child, Form } from './store'

const L = 16, W = 178, END = 278
/** The report font has Latin letters only. */
export const cannotPrint = (f: Form, c: Child, centre?: Centre) => /[^\x00-\u017f\u2000-\u20ff]/.test([c.name, f.by, centre?.name, centre?.therapist, f.strengths, f.needs, f.plan, ...Object.values(f.notes)].join(''))
export function reportPages(f: Form, c: Child, prev?: Form, centre?: Centre): PageOut[] {
  const pages: PageOut[] = [], name = c.name.split(' ')[0]; let p = new Pen(measure), y = 0
  const open = (title: string) => { p = new Pen(measure); pages.push({ key: String(pages.length + 1), title, ops: p.ops, say: title }); p.rect(0, 0, 210, 6, 0, { f: '#C8B6FF' }); y = 16 }
  const room = (h: number, title: string) => { if (y + h > END) { open(title); y = p.text(title, L, y, 15, { b: 800 }) + 4 } }
  const squares = (t: Tally, x: number, top: number) => t.values.forEach((v, i) => p.rect(x + i * 5.4, top, 4.6, 4.6, 1, v ? { f: SHADE[v] } : { f: '#FFFFFF', s: '#94A3B8', dash: [.7, .7] }))
  const key = () => { let x = L; [...OFTEN, CANNOT].forEach((l, i) => { p.rect(x, y, 3.6, 3.6, .8, i < 5 ? { f: SHADE[i + 1] } : { f: '#FFFFFF', s: '#94A3B8', dash: [.7, .7] }); p.text(l, x + 5, y - .1, 8.5, { c: SOFT }); x += 9.5 + p.width(l, 8.5) }); y += 7 }

  open('Pictures'); pic(p, 'child', L, y, 22)
  p.text(centre?.name || 'Sensory questionnaire', L + 28, y, 10, { b: 600, c: BRAND }); p.text(`${c.name}, ${age(c.dob, f.answered)} years`, L + 28, y + 5.5, 20, { b: 800, w: W - 28, max: 1 })
  p.text(`${centre?.name ? 'Sensory questionnaire. ' : ''}Answered by ${f.by} (${f.relation.toLowerCase()}) on ${fmt(f.answered)}.${centre?.therapist ? ` Therapist: ${centre.therapist}.` : ''}`, L + 28, y + 15, 9.5, { c: SOFT, w: W - 28, max: 2 }); y += 29
  y = p.text(finding(f.answers), L, y, 14, { b: 800 }) + 3
  const old = prev && byPattern(prev.answers), cw = (W - 6) / 2
  byPattern(f.answers).forEach((x, i) => { const X = L + (i % 2) * (cw + 6), Y = y + Math.floor(i / 2) * 41; p.rect(X, Y, cw, 37, 4, { f: x.bg }); disc(p, x.g, X + 9, Y + 9, 5, x.ink); p.text(x.title, X + 17, Y + 4, 12, { b: 800, c: x.ink }); p.text(x.text, X + 17, Y + 9.6, 8.5, { w: cw - 40, max: 3, lh: 1.2 }); p.text(String(x.t.points), X + cw - 5, Y + 3.5, 18, { b: 800, al: 'right' }); p.text(`of ${x.t.of} points`, X + cw - 5, Y + 11, 8.5, { al: 'right', c: SOFT }); squares(x.t, X + 5, Y + 22); const o = before(x.t, old?.find(z => z.k === x.k)?.t); p.text(`${x.t.often} of ${x.t.asked} often or nearly always${o ? `. Before: ${o}` : ''}`, X + 5, Y + 29.6, 8.5) })
  y += 84; key(); y = p.text('Nine areas', L, y + 1, 14, { b: 800 }) + 2
  AREA_LIST.forEach(s => { const t = tally(s.questions, f.answers), o = before(t, prev && tally(s.questions, prev.answers)); disc(p, s.glyph, L + 4, y + 5, 3.6, BRAND); p.text(s.title, L + 12, y + 2.6, 11, { b: 600 }); squares(t, L + 66, y + 2.6); p.text(`${t.points} of ${t.of}`, L + 116, y + 2.6, 11, { b: 800 }); if (o) p.text(`Before: ${o}`, L + W, y + 3, 9, { c: SOFT, al: 'right' }); y += 10; p.line([[L, y], [L + W, y]], { s: LINE, sw: .2 }) })
  p.text(`More points mean “seen more often”, not good or bad. The points are not compared with other children and are not a diagnosis.${prev ? ` “Before” is ${fmt(prev.answered)}.` : ''}`, L, y + 3, 8.5, { c: SOFT, w: W })

  open('What it means'); const talk = talkFirst(f.answers)
  if (talk.length) { y = p.text('Talk about these first', L, y, 14, { b: 800 }) + 3; talk.forEach(q => { p.rect(L, y + .8, 4, 4, 1, { f: SHADE[f.answers[q.id]] }); y = p.text(`${name} ${q.text} (${OFTEN[f.answers[q.id] - 1].toLowerCase()}).`, L + 7, y, 10.5, { w: W - 7 }) + 2 }); y += 4 }
  const long = (h: string, body: string) => { if (!body.trim()) return; room(20, h); y = p.text(h, L, y, 13, { b: 800, c: BRAND }) + 1.5; for (const l of body.trim().split('\n').flatMap(x => p.wrap(x, 10.5, W))) { room(6, h); y = p.text(l, L, y, 10.5) } y += 5 }
  long('Strengths', f.strengths); long('Areas needing support', f.needs); long('Plan', f.plan)
  if (Object.keys(f.notes).length) { long(`Notes from ${f.by.split(' ')[0]}`, AREA_LIST.filter(s => f.notes[s.id]).map(s => `${s.title}: ${f.notes[s.id]}`).join('\n')) }

  open('Every answer'); y = p.text('Every answer', L, y, 14, { b: 800 }) + 2
  AREA_LIST.forEach(s => { room(27, 'Every answer'); y = p.text(s.title, L, y, 10.5, { b: 800, c: BRAND }) + .6; s.questions.forEach(q => { const v = f.answers[q.id]; p.text(q.text[0].toUpperCase() + q.text.slice(1), L, y, 8.8, { w: 106, max: 1 }); p.text(PATTERNS[q.pattern].title, L + 109, y, 8.8, { c: PATTERNS[q.pattern].ink }); p.text(v ? OFTEN[v - 1] : CANNOT, L + W, y, 8.8, { b: 600, al: 'right' }); y += 4.2 }); y += 1.4 })
  pages.forEach((g, i) => { const q = new Pen(measure); q.text('Private. About a child. Share only with the family and care team.', L, 285, 8, { c: SOFT }); q.text(`${i + 1} of ${pages.length}`, L + W, 285, 8, { c: INK, al: 'right' }); g.ops.push(...q.ops) })
  return pages
}
export const reportPdf = (f: Form, c: Child, prev?: Form, centre?: Centre) => familyPdf(reportPages(f, c, prev, centre), FONTS, `${c.name}, sensory questionnaire`)
