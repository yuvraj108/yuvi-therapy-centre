// Page layouts for the three family reports. A4, millimetres. Parent pages use 14 pt text or larger;
// the last page holds the smaller detail for professionals.
import { diffDays, fmt, fmtS, fmtDay, addDays, monthShort, weekStart } from '../date.ts'
import { goalFmt, answerText } from '../logic.ts'
import { HELP, STATUS, VOICE, disc, glyph, goalGlyph, marker, pic, starAt, type Pic, type StatusKey } from './art.ts'
import { BRAND, INK, LINE, SOFT, Pen, type Measure, type PageOut } from './draw.ts'
import { KINDS, countText, familyGaps, headline, isPct, nameList, nowTenths, num, period, tenths, weeksBetween, type FGoal, type Family, type Reading } from './model.ts'
import type { Glyph } from './glyphs.ts'

const W = 210, M = 14, CW = W - 2 * M, TOP = 47, END = 262
/* One picture, colour and short name per section, the same in every report. */
const SEC = {
  sum: ['At a glance', 'The whole report on one page', 'child', '#EADFFF'], voice: ['Our child', 'Strong points and your words', 'voices', '#FBE0FA'], check: ['Checks', 'What the repeat check shows', 'check', '#DDE6FF'],
  done: ['Goals reached', 'What can my child do now?', 'trophy', '#FFF0CC'], goals: ['Goals now', 'Start, now and the goal', 'climb', '#E3E1FF'], graph: ['Progress', 'Is it going up?', 'graph', '#EADFFF'], help: ['Help needed', 'How much help, month by month', 'hands', '#D9F1EC'],
  visits: ['Visits', 'Which days did we meet?', 'visits', '#DDE6FF'], hard: ['Still hard', 'What is hard, and our plan', 'hill', '#E3E1FF'], next: ['Next goals', 'What comes next?', 'road', '#EADFFF'], home: ['At home', 'What can we do at home?', 'home', '#FBE0FA'],
  meet: ['Decide together', 'Our plan for the next 3 months', 'meet', '#D9F1EC'], pro: ['Details', 'For therapists, schools and doctors', 'doc', '#EDF1F6'],
} as const satisfies Record<string, readonly [string, string, Pic, string]>
type Sec = keyof typeof SEC
const ORDER: Record<1 | 2 | 3, Sec[]> = { 1: ['sum', 'done', 'goals', 'graph', 'visits', 'hard', 'next', 'home', 'pro'], 2: ['sum', 'done', 'goals', 'next', 'home', 'pro'], 3: ['sum', 'voice', 'check', 'done', 'goals', 'graph', 'help', 'visits', 'hard', 'next', 'home', 'meet', 'pro'] }

export function familyPages(f: Family, measure: Measure): PageOut[] {
  const out: { sec: Sec; p: Pen; say: string; plain?: boolean }[] = [], n = f.notes, secs = ORDER[f.kind].filter(s => s !== 'done' || f.reached.length + f.keptOnly.length || f.kind === 2)
  const page = (sec: Sec, say: string, plain = false) => { const p = new Pen(measure); p.rect(0, 0, W, 297, 0, { f: '#FFFFFF' }); if (!plain) head(p, sec); out.push({ sec, p, say, plain }); return p }
  const head = (p: Pen, sec: Sec) => { const [t, q, art, bg] = SEC[sec]; p.rect(0, 0, W, 39, 0, { f: bg }); p.circle(32, 23.5, 17.5, { f: '#FFFFFF' }); p.move('bob', () => pic(p, art, 20.5, 12, 23)); p.text(t, 55, 9.5, 27, { b: 800 }); p.text(q, 55, 22.5, 15, { c: '#3B475C' }) }
  const chunk = <T,>(l: T[], k: number) => Array.from({ length: Math.ceil(l.length / k) }, (_, i) => l.slice(i * k, i * k + k))
  const status = (p: Pen, s: StatusKey, x: number, y: number, z = 13.5) => { const S = STATUS[s], w = p.width(S.word, z, 800) + 15; p.rect(x - w, y, w, 9.5, 4.75, { f: S.bg }); disc(p, S.g, x - w + 4.75, y + 4.75, 3.7, S.c); p.text(S.word, x - w + 10.5, y + 2, z, { b: 800, c: S.c }) }
  const tag = (p: Pen, k: keyof typeof VOICE, x: number, y: number) => { const [w, g, c] = VOICE[k]; disc(p, g, x + 4.2, y + 4.2, 4.2, c); p.text(w, x + 11, y + 1.4, 14, { b: 800, c }) }
  const card = (p: Pen, x: number, y: number, w: number, h: number, fill = '#FFFFFF') => p.rect(x, y, w, h, 5, { f: fill, s: fill === '#FFFFFF' ? LINE : undefined, sw: .5 })
  const topic = (p: Pen, x: FGoal, cx: number, cy: number, r: number) => disc(p, goalGlyph(x.g.title), cx, cy, r, BRAND)
  const flagAt = (p: Pen, x: number, y: number, k = 1) => { p.line([[x, y], [x, y - 7 * k]], { s: INK, sw: .7 * k }); p.path(`M0 0h${5.4 * k}l${-1.4 * k} ${1.8 * k}l${1.4 * k} ${1.8 * k}h${-5.4 * k}Z`, { f: '#F4B62B', s: '#B97A05', sw: .25 }, x, y - 7 * k) }
  /** Ten dots: how many of every ten tries went well. */
  const dots = (p: Pen, v: number | null, x: number, y: number, r: number, color: string, goal?: number) => { const on = tenths(v), step = r * 2.45; for (let i = 0; i < 10; i++) { const cx = x + r + i * step; if (on !== null && i < on) p.circle(cx, y + r, r, { f: color }); else p.circle(cx, y + r, r - .3, { f: '#FFFFFF', s: '#9AA6B8', sw: .6 }) } if (goal) flagAt(p, x + r + (goal - 1) * step, y - .8, r / 3.6); return x + 10 * step }
  const helpBox = (p: Pen, lv: number | null, x: number, y: number, w: number, h: number, words = true) => { if (lv === null) { p.rect(x, y, w, h, 3, { f: '#FFFFFF', s: '#9AA6B8', sw: .5, dash: [1.5, 1.2] }); p.text('No count', x + w / 2, y + h / 2 - 2.6, 13, { al: 'center', c: SOFT }); return } const H = HELP[Math.min(4, Math.round(lv * 4 / (f.levels.length - 1)))]; p.rect(x, y, w, h, 3, { f: H.f }); glyph(p, H.g, x + w / 2, words ? y + h * .37 : y + h / 2, Math.min(h * .48, 11), H.ink, 2.1); if (words) p.text(H.word, x + w / 2, y + h - 6.8, 12, { b: 800, c: H.ink, al: 'center' }) }
  const hz = (lv: number | null) => lv === null ? null : HELP[Math.min(4, Math.round(lv * 4 / (f.levels.length - 1)))]
  /** Five stairs from most help to none. */
  const stairs = (p: Pen, x: FGoal, x0: number, y0: number, w: number, h: number) => {
    const s = w / 5, now = x.now.value === null ? null : Math.round(x.now.value)
    HELP.forEach((H, i) => { const sh = 7 + i * (h - 20) / 4; p.rect(x0 + i * s, y0 + h - sh, s - 1, sh, 1.2, { f: H.f }); p.text(H.word, x0 + i * s + (s - 1) / 2, y0 + h - 5.8, 11, { al: 'center', b: 600, c: H.ink })
      const ty = y0 + h - sh - .3, cx = x0 + i * s + s / 2; if (i === Math.round(x.g.baseline)) { p.circle(cx - 9, ty - 2.2, 1.9, { f: '#FFFFFF', s: SOFT, sw: .9 }) } if (i === x.targetStep) flagAt(p, cx + 7, ty); if (i === now) p.move('climb', () => marker(p, cx - .5, ty, 12.5, i === x.targetStep)) })
  }
  const nowLine = (x: FGoal): string => { const c = x.now.tries < 10 ? countText(x.now, x.g) : `${nowTenths(x)} of 10 times`; if (x.now.value === null) return 'Not counted in the last 4 weeks.'; if (isPct(x.g)) { const h = hz(x.now.help); return `Now: ${c}${h ? `. Help: ${h.word.toLowerCase()}` : ''}.` } return `Now: ${hz(x.now.value)!.word.toLowerCase()}. Goal: ${hz(x.targetStep)!.word.toLowerCase()}.` }
  const gapTo = (x: FGoal) => x.now.value === null ? 999 : isPct(x.g) ? x.g.target - x.now.value : (x.g.target - x.now.value) * 25
  const noText = (p: Pen, s: string, y: number) => { card(p, M, y, CW, 20, '#F4F6FA'); disc(p, 'circle-dashed', M + 11, y + 10, 5.5, '#526077'); p.text(s, M + 22, y + 6.6, 14, { w: CW - 28, c: SOFT }); return y + 25 }

  /* At a glance */
  {
    const line = headline(f), p = page('sum', '', true)
    p.rect(0, 0, W, 86, 0, { f: '#EADFFF' }); p.circle(198, 8, 30, { f: '#C8B6FF' }); p.circle(182, 62, 13, { f: '#FFD6FF' }); p.circle(8, 84, 17, { f: '#BBD0FF' }); p.rect(0, 86, W, 20, 0, { f: '#FFFFFF' })
    disc(p, 'sparkles', M + 4, 14, 4.4, BRAND); p.text(f.centre.name, M + 12, 11.4, 13, { b: 800 })
    p.circle(36, 52, 23, { f: '#FFFFFF' }); p.move('bob', () => f.kind === 2 ? pic(p, f.reached.length ? 'trophy' : 'climb', 18, 35, 36) : f.kind === 3 ? pic(p, 'check', 19, 35, 34) : pic(p, 'child', 15, 31, 42))
    p.text(KINDS[f.kind].short, 66, 25.5, 14, { b: 800, c: BRAND }); p.text(KINDS[f.kind].name, 66, 31.5, 23, { b: 800, w: 126, max: 1 }); p.text(f.child.name, 66, 43, 20, { b: 600, w: 110, max: 1 }); p.text(`${f.age} years old`, 66, 52.5, 14); p.text(period(f), 66, 60, 14)
    p.text('Therapy: ' + nameList([...new Set(f.team.map(t => t.cat.name))]), 66, 67.5, 13, { w: 104, max: 2 })
    let y = 92; const lead: StatusKey = f.reached.length ? 'reached' : f.open[0]?.status ?? 'early'; const hl = p.wrap(line, 20, CW - 34, 800).length, hh = Math.max(24, hl * 9.3 + 9)
    card(p, M, y, CW, hh, STATUS[lead].bg); p.move('pop', () => f.reached.length ? starAt(p, M + 15, y + hh / 2, 9.5) : disc(p, STATUS[lead].g, M + 15, y + hh / 2, 8.5, STATUS[lead].c)); p.text(line, M + 30, y + (hh - hl * 9.03) / 2, 20, { w: CW - 34, b: 800 }); y += hh + 7
    p.text('Goals', M, y, 17, { b: 800 }); y += 9.5
    const list = [...f.reached, ...f.open].slice(0, 8), half = (CW - 5) / 2
    list.forEach((x, i) => { const cx = M + (i % 2) * (half + 5), cy = y + Math.floor(i / 2) * 20.5, S = STATUS[x.status]; card(p, cx, cy, half, 18); topic(p, x, cx + 9.5, cy + 9, 6.6); p.text(x.g.title, cx + 19, cy + 2.4, 14, { b: 800, w: half - 21, max: 1 }); glyph(p, S.g, cx + 21.4, cy + 13, 4.8, S.c, 2.6); p.text(S.word, cx + 25.6, cy + 10.2, 13, { b: 600, c: S.c }) })
    y += Math.ceil(list.length / 2) * 20.5 + 4
    const at = f.att.completed + f.att.missed, fit = (y: number) => y < END - 34
    if (fit(y)) { const bw = (CW - 5) / 2, act = n.home[0]; card(p, M, y, bw, 29, '#DDE6FF'); pic(p, 'visits', M + 5, y + 5.5, 18); p.text('Visits', M + 28, y + 4, 14, { b: 800 }); p.text(at ? `${f.att.completed} of ${at}` : 'None yet', M + 28, y + 11, 20, { b: 800 }); card(p, M + bw + 5, y, bw, 29, '#FBE0FA'); pic(p, 'home', M + bw + 10, y + 5, 18); p.text('Try at home', M + bw + 33, y + 4, 14, { b: 800 }); p.text(act?.title ?? 'Ask us', M + bw + 33, y + 11.5, 15, { b: 600, w: bw - 36, max: 2, lh: 1.15 }); y += 34 }
    if (y < END - 22) { p.text('What the pictures mean', M, y, 13, { b: 800 }); y += 7.5; const ks: StatusKey[] = ['reached', 'growing', 'same', 'help', 'early']; let x = M; for (const k of ks) { const w = p.width(STATUS[k].word, 12, 600) + 13; if (x + w > W - M) { x = M; y += 8.5 } disc(p, STATUS[k].g, x + 3.2, y + 3.2, 3.2, STATUS[k].c); p.text(STATUS[k].word, x + 8, y + .9, 12, { b: 600 }); x += w } }
    out.at(-1)!.say = `${KINDS[f.kind].name} for ${f.child.name}. ${line} ${list.map(x => `${x.g.title}: ${STATUS[x.status].word}`).join('. ')}. ${at ? `${f.first} came to ${f.att.completed} of ${at} visits.` : ''} ${n.home[0] ? `Try this at home: ${n.home[0].title}. ${n.home[0].how}` : ''}`
  }

  /* Strong points and voices */
  if (secs.includes('voice')) {
    const strong = [...f.reached, ...f.open.filter(x => x.status === 'growing')].slice(0, 4), p = page('voice', `${f.first}'s strong points: ${strong.map(x => x.g.title).join(', ')}. ${n.childVoice && `${f.first} says: ${n.childVoice}`} ${n.familyVoice && `You told us: ${n.familyVoice}`} ${n.health && `Health: ${n.health}`}`)
    let y = TOP; pic(p, 'sun', M, y - 1, 14); p.text(`${f.first}’s strong points`, M + 18, y + 2, 19, { b: 800 }); y += 18
    if (!strong.length) y = noText(p, 'We are still finding out. Tell us what you see at home.', y)
    else { const w = (CW - 5 * (strong.length - 1)) / strong.length; strong.forEach((x, i) => { const cx = M + i * (w + 5); card(p, cx, y, w, 47, '#FFF6DC'); topic(p, x, cx + w / 2, y + 14, 9.5); p.text(x.g.title, cx + w / 2, y + 27, 14, { b: 800, w: w - 5, al: 'center', max: 2, lh: 1.15 }) }); y += 54 }
    const say = (t: string, body: string, art: Pic, bg: string) => { const b = body || 'Not recorded yet. Please tell us.', ls = p.wrap(b, 16, CW - 42).length, h = Math.max(33, 17 + ls * 7.3); card(p, M, y, CW, h, bg); p.circle(M + 17, y + h / 2, 11.5, { f: '#FFFFFF' }); pic(p, art, M + 9, y + h / 2 - 8, 16); p.text(t, M + 35, y + 5, 15, { b: 800 }); p.text(b, M + 35, y + 13, 16, { w: CW - 42, c: body ? INK : SOFT }); y += h + 6 }
    say(`${f.first} says`, n.childVoice && `“${n.childVoice}”`, 'child', '#EADFFF'); say('You told us', n.familyVoice && `“${n.familyVoice}”`, 'home', '#FBE0FA'); say('Health', n.health, 'sun', '#D9F1EC')
  }

  /* Assessment: the same check, repeated */
  if (secs.includes('check')) {
    const scored = f.checks.filter(c => c.t.kind !== 'licensed' && c.runs.some(r => r.scores.some(s => s.score !== null))), other = f.checks.filter(c => !scored.includes(c))
    const word = (v: number, max: number) => max ? answerText('rating', Math.round(v / max * 4)).split('– ')[1] : ''
    let p = page('check', ''), y = TOP; const said: string[] = []
    p.text(`We ask the same questions again to see what has changed for ${f.first}. More filled boxes means more skills.`, M, y, 14.5, { w: CW }); y += 17
    for (const c of scored) {
      const runs = c.runs.slice(-3), first = runs[0], last = runs.at(-1)!, rows = first.scores.map((s, i) => ({ s, i })).filter(r => r.s.max), one = runs.length === 1, need = one ? 26 + rows.length * 11 : 15 + rows.length * (12 + runs.length * 11.2) + (last.a.strengths ? 38 : 0)
      if (y + Math.min(need, 150) > END) { p = page('check', ''); y = TOP }
      disc(p, 'check', M + 5, y + 5, 5, BRAND); p.text(c.t.title, M + 14, y + 1.6, 17, { b: 800, w: CW - 14, max: 1 }); y += 14
      if (one) { for (const { s, i } of rows) { const sc = first.scores[i], cell = Math.min(6.6, 80 / sc.max); p.text(s.title, M + 14, y + 1, 14, { b: 600, w: 62, max: 1 }); if (sc.score === null) p.text('Not scored', M + 78, y + 1, 14, { c: SOFT }); else { for (let k = 0; k < sc.max; k++) p.rect(M + 78 + k * cell, y, cell - 1, 7, 1.4, k < sc.score ? { f: '#A79BEA' } : { f: '#FFFFFF', s: '#9AA6B8', sw: .5 }); p.text(`${sc.score} of ${sc.max}`, M + 81 + sc.max * cell, y + .8, 14, { b: 800 }) } said.push(`${s.title}: ${sc.score ?? 'not scored'} of ${s.max}, checked once`); y += 10 } y = p.text(`Checked once, ${fmt(first.a.date)}. Nothing to compare yet.`, M + 14, y, 13, { c: SOFT }) + 6; continue }
      for (const { s, i } of rows) {
        const h = 11.5 + runs.length * 11.2; if (y + h > END) { p = page('check', ''); y = TOP } card(p, M, y, CW, h); p.text(s.title, M + 6, y + 3.6, 16, { b: 800 })
        const a = first.scores[i]?.score, b = last.scores[i]?.score; if (runs.length > 1 && a !== null && b !== null) status(p, b / last.scores[i].max > a / first.scores[i].max ? 'growing' : b / last.scores[i].max === a / first.scores[i].max ? 'same' : 'help', W - M - 4, y + 2.6)
        runs.forEach((r, j) => { const yy = y + 12.4 + j * 11.2, sc = r.scores[i], cell = Math.min(8, 96 / sc.max), now = j === runs.length - 1; p.text(j ? `${fmtS(r.a.date)}` : `First, ${monthShort(r.a.date!)} ${r.a.date!.slice(0, 4)}`, M + 6, yy + 1.4, 13.5, { b: now ? 800 : 400 }); if (sc.score === null) return void p.text('Not scored', M + 50, yy + 1.4, 13.5, { c: SOFT }); for (let k = 0; k < sc.max; k++) p.rect(M + 50 + k * cell, yy, cell - 1.1, 8.4, 1.6, k < sc.score ? { f: now ? BRAND : '#A79BEA' } : { f: '#FFFFFF', s: '#9AA6B8', sw: .5 }); p.text(`${sc.score} of ${sc.max}`, M + 53 + sc.max * cell, yy + 1.4, 14, { b: 800 }) })
        said.push(`${s.title}: ${runs.map(r => r.scores[i].score === null ? 'not scored' : `${r.scores[i].score} of ${r.scores[i].max}`).join(', then ')}${b !== null && b !== undefined ? `. Now: ${word(b, last.scores[i].max)}` : ''}`); y += h + 4
      }
      if (last.a.strengths) { const ls = p.wrap(`${last.a.strengths} ${last.a.needs}`, 14, CW - 12).length, h = 15 + ls * 6.4; if (y + h > END) { p = page('check', ''); y = TOP } card(p, M, y, CW, h, '#FFF3E8'); tag(p, 'think', M + 5, y + 3.5); p.text(`${last.a.strengths} ${last.a.needs}`, M + 6, y + 13, 14, { w: CW - 12 }); y += h + 7 }
    }
    for (const c of other) { if (y > END - 30) { p = page('check', ''); y = TOP } const r = c.runs.at(-1)!; disc(p, 'check', M + 5, y + 5, 5, BRAND); y = p.text(`${c.t.title}: done on ${fmt(r.a.date)}. ${c.t.kind === 'licensed' ? 'Your therapist will explain the result in person.' : 'This check uses words, not scores.'}`, M + 14, y + 1, 14.5, { w: CW - 14 }) + 6 }
    if (!f.checks.length) noText(p, 'No check has been completed yet.', y)
    out.filter(o => o.sec === 'check').forEach(o => { o.say = `Checks. ${said.join('. ')}` })
  }

  /* Goals reached, one page each */
  if (secs.includes('done')) {
    for (const x of [...f.reached, ...f.keptOnly]) {
      const before = f.keptOnly.includes(x), upc = n.upcoming.find(u => u.after === x.g.id), used = n.used[x.g.id] ?? [], kept = n.kept[x.g.id], wk = weeksBetween(x.g.created, x.reached!), p = page('done', `Goal reached on ${fmt(x.reached)}. ${x.g.title}: ${x.g.desc}. Before: ${isPct(x.g) ? `${tenths(x.g.baseline)} of 10 times` : hz(x.g.baseline)?.word}. Now: ${isPct(x.g) ? countText(x.now, x.g) : hz(x.now.value)?.word}. ${kept ? `Checked again on ${fmt(kept.date)}: ${kept.ok ? 'still strong' : 'needs practice'}.` : 'We will check again to see that it lasts.'}`)
      let y = TOP - 1; p.circle(M + 17, y + 17, 17, { f: '#FFF0CC' }); topic(p, x, M + 17, y + 17, 13); p.move('pop', () => starAt(p, M + 30, y + 6, 7.5)); p.text(x.g.title, M + 41, y + 1, 24, { b: 800, w: CW - 42, max: 1 }); p.text(x.g.desc, M + 41, y + 12.5, 16, { w: CW - 42, max: 2 }); p.text(`Reached on ${fmt(x.reached)}${before ? ', before this report' : ''}`, M + 41, y + 27, 14, { b: 800, c: BRAND }); y += 40
      const bw = (CW - 16) / 2, box = (bx: number, t: string, sub: string, r: Reading, now: boolean) => { card(p, bx, y, bw, 58, now ? '#EDE8FF' : '#F4F6FA'); p.text(t, bx + 6, y + 4, 17, { b: 800 }); p.text(sub, bx + bw - 6, y + 5, 12.5, { al: 'right', c: SOFT }); if (isPct(x.g)) { dots(p, r.value, bx + 6, y + 16, 2.95, now ? BRAND : '#8E9AAE'); p.text(countText(r, x.g), bx + 6, y + 25, 17, { b: 800 }); const h = hz(r.help); if (h) { disc(p, h.g, bx + 11, y + 45, 5, '#4A3CB0'); p.text('Help', bx + 19, y + 38.6, 12.5, { c: SOFT }); p.text(h.word, bx + 19, y + 43.8, 15, { b: 800 }) } } else helpBox(p, r.value, bx + bw / 2 - 22, y + 15, 44, 37) }
      box(M, 'Before', monthShort(x.g.created) + ' ' + x.g.created.slice(0, 4), x.start, false); box(M + bw + 16, 'Now', monthShort(x.reached!) + ' ' + x.reached!.slice(0, 4), x.now, true); glyph(p, 'arrow-right', W / 2, y + 29, 12, BRAND, 2.6); y += 64
      p.text(`The journey: ${num(wk, 'week')}`, M, y, 15, { b: 800 }); y += 8; chart(p, x, M, y, CW, 47, x.g.created, x.reached!, x.all); y += 54
      const w3 = (CW - 5) / 2; card(p, M, y, w3, 36, '#FFFFFF'); p.text(`Where ${f.first} uses it`, M + 5, y + 3.5, 14, { b: 800, w: w3 - 8, max: 1 }); if (!used.length) p.text('Not recorded yet. Tell us where you see it.', M + 5, y + 13, 14, { w: w3 - 10, c: SOFT }); else (['Centre', 'Home', 'School'] as const).forEach((k, i) => { const cx = M + 15 + i * (w3 - 26) / 2, on = used.includes(k); if (on) disc(p, (['map-pin', 'house', 'school'] as const)[i], cx, y + 18, 6, '#0F766E'); else { p.circle(cx, y + 18, 5.8, { f: '#FFFFFF', s: '#9AA6B8', sw: .6, dash: [1.4, 1.1] }); glyph(p, (['map-pin', 'house', 'school'] as const)[i], cx, y + 18, 6.4, '#7B879A') } if (on) disc(p, 'check', cx + 5.2, y + 13.2, 2.6, BRAND); p.text(on ? k : 'Not yet', cx, y + 26.5, 13, { al: 'center', b: on ? 800 : 400, c: on ? INK : SOFT }) })
      const kx = M + w3 + 5; card(p, kx, y, w3, 36, kept?.ok ? '#DDF5F0' : '#F4F6FA'); disc(p, kept ? kept.ok ? 'shield-check' : 'refresh-cw' : 'refresh-cw', kx + 12, y + 18, 7, kept?.ok ? '#0F766E' : '#526077'); p.text(kept ? kept.ok ? 'Still strong' : 'Practising again' : 'Check again soon', kx + 23, y + 7, 15, { b: 800 }); p.text(kept ? `Checked ${fmt(kept.date)}` : 'We look again after some weeks to see that it lasts.', kx + 23, y + 14.5, 13, { w: w3 - 27, max: 3 }); y += 41
      if (upc && y < END - 14) { disc(p, 'arrow-right', M + 6, y + 6, 5.5, BRAND); p.text('Next step', M + 16, y, 13, { b: 800, c: BRAND }); p.text(upc.title, M + 16, y + 5.6, 15, { b: 800, w: CW - 18, max: 1 }) }
    }
    if (!f.reached.length && !f.keptOnly.length) {
      const p = page('done', `No goal was reached in this period. ${f.first} is working on smaller steps.`), y = TOP
      card(p, M, y, CW, 44, '#EDE8FF'); pic(p, 'climb', M + 6, y + 6, 31); p.text('No goal finished in this period', M + 44, y + 7, 18, { b: 800, w: CW - 50 }); p.text(`${f.first} is working on small steps. The next pages show each one.`, M + 44, y + 21, 15, { w: CW - 50 })
      const best = f.open.filter(x => x.now.value !== null).sort((a, b) => gapTo(a) - gapTo(b)).slice(0, 4); if (best.length) p.text('Closest to the goal', M, y + 54, 17, { b: 800 }); best.forEach((x, i) => { const yy = y + 66 + i * 32; card(p, M, yy, CW, 28); topic(p, x, M + 14, yy + 14, 9); p.text(x.g.title, M + 28, yy + 4, 17, { b: 800, w: 84, max: 1 }); p.text(nowLine(x), M + 28, yy + 14, 14, { w: CW - 34, max: 1 }); status(p, x.status, W - M - 4, yy + 3.6) })
    }
  }

  /* Goal cards */
  for (const [i, set] of chunk(f.open, 4).entries()) {
    const p = page('goals', set.map(x => `${x.g.title}. ${x.g.desc}. ${STATUS[x.status].word}. ${isPct(x.g) ? `At the start, ${tenths(x.g.baseline)} of 10 times.` : `At the start, ${hz(x.g.baseline)!.word.toLowerCase()}.`} ${nowLine(x)}`).join(' ')); let y = TOP - 1
    if (!i) { p.circle(M + 2.4, y + 3, 2, { f: '#FFFFFF', s: SOFT, sw: .9 }); p.text('Start', M + 7, y, 13, { b: 600 }); marker(p, M + 29, y + 7, 9); p.text('Now', M + 35, y, 13, { b: 600 }); flagAt(p, M + 54, y + 6.6, .9); p.text('Goal', M + 61, y, 13, { b: 600 }); p.text('10 dots are 10 tries. Filled is a good try.', W - M, y, 13, { al: 'right', c: SOFT }) } y += 10
    for (const x of set) {
      card(p, M, y, CW, 49); topic(p, x, M + 13, y + 12.5, 8.5); p.text(x.g.title, M + 26, y + 2.6, 17, { b: 800, w: 86, max: 1 }); p.text(x.g.desc, M + 26, y + 11, 14, { w: CW - 30, max: 1 }); status(p, x.status, W - M - 4, y + 2.6)
      if (isPct(x.g)) {
        const t = Math.round(x.g.target / 10), h = hz(x.now.help), rx = M + 137; p.text('Start', M + 6, y + 23.4, 14, { c: SOFT }); dots(p, x.g.baseline, M + 22, y + 22.6, 3.4, '#8E9AAE'); p.text(`${tenths(x.g.baseline)} of 10`, M + 109, y + 23, 14, { b: 600, c: SOFT })
        const shown = nowTenths(x); p.text('Now', M + 6, y + 38, 15, { b: 800 }); dots(p, shown === null ? null : shown * 10, M + 22, y + 37.4, 3.4, BRAND, t); p.text(shown === null ? 'No count' : x.now.tries < 10 ? `${x.now.good} of ${x.now.tries}` : `${shown} of 10`, M + 109, y + 37, 17, { b: 800, c: shown === null ? SOFT : INK })
        flagAt(p, rx + 2.4, y + 30, 1); p.text(`Goal: ${t} of 10`, rx + 10, y + 23.4, 13.5, { b: 600 }); if (h) { disc(p, h.g, rx + 4.4, y + 40.4, 4.2, '#4A3CB0'); p.text(h.word, rx + 11.5, y + 37.8, 14, { b: 600 }) }
      } else stairs(p, x, M + 6, y + 15, CW - 12, 32)
      y += 53
    }
  }

  /* Progress graphs */
  function chart(p: Pen, x: FGoal, x0: number, y0: number, w: number, h: number, a: string, b: string, pts: { date: string; value: number }[], from?: string) {
    const pct = isPct(x.g), L = x0 + (pct ? 13 : 29), R = x0 + w - 24, T = y0 + 3, B = y0 + h - 8, max = pct ? 100 : 4, X = (d: string) => L + 3 + (R - L - 6) * diffDays(a, d) / Math.max(1, diffDays(a, b)), Y = (v: number) => B - (B - T) * v / max
    for (const v of pct ? [0, 50, 100] : [0, 1, 2, 3, 4]) { p.line([[L, Y(v)], [R, Y(v)]], { s: LINE, sw: .35 }); p.text(pct ? String(v / 10) : HELP[v].word, L - 2, Y(v) - 2.5, pct ? 12 : 10.5, { al: 'right', c: SOFT }) }
    const months = [...new Set(pts.map(q => q.date.slice(0, 7)))]; let lx = -9; for (const m of months) { const px = Math.max(L + 5, X(m + '-01' < a ? a : m + '-01')); if (px - lx > 11 && px < R - 3) { p.text(monthShort(m + '-01'), px, B + 1.8, 12, { al: 'center', c: SOFT }); lx = px } }
    p.line([[L, Y(x.g.target)], [R, Y(x.g.target)]], { s: '#B97A05', sw: .6, dash: [2.2, 1.5] }); p.text('Goal', R + 7.5, Y(x.g.target) - 2.8, 13, { b: 800 }); flagAt(p, R + 3, Y(x.g.target) + 2.2, .8)
    if (from) { const px = X(from); p.rect(px, T - 1, R - px, B - T + 1, 1.5, { f: '#F3F0FF' }); for (const v of pct ? [0, 50, 100] : [0, 1, 2, 3, 4]) p.line([[px, Y(v)], [R, Y(v)]], { s: '#D9D3F3', sw: .35 }); p.line([[px, Y(x.g.target)], [R, Y(x.g.target)]], { s: '#B97A05', sw: .6, dash: [2.2, 1.5] }) }
    // A gap of more than two weeks breaks the line: we do not guess what happened in between.
    let seg: [number, number][] = [], prev = ''; const flush = () => { p.line(seg, { s: BRAND, sw: .9 }); seg = [] }
    for (const q of pts) { if (prev && diffDays(prev, q.date) > 14) flush(); seg.push([X(q.date), Y(q.value)]); prev = q.date } flush()
    pts.forEach((q, i) => { const last = i === pts.length - 1; if (last && x.reached && b === x.reached) p.move('pop', () => starAt(p, X(q.date), Y(q.value), 4.4)); else p.circle(X(q.date), Y(q.value), last ? 2 : 1.45, { f: from && q.date < from ? '#8E9AAE' : BRAND, s: '#FFFFFF', sw: .45 }) })
    if (!pts.length) p.text('No counts in this period', (L + R) / 2, (T + B) / 2 - 3, 14, { al: 'center', c: SOFT })
  }
  if (secs.includes('graph')) {
    const a = f.kind === 1 ? addDays(f.end, -55) : f.start, pts = (x: FGoal) => x.all.filter(q => q.date >= a && q.date <= f.end)
    const cap = (x: FGoal) => x.status === 'growing' ? 'Better than the 4 weeks before.' : x.status === 'same' ? 'About the same as the 4 weeks before. See our plan.' : x.status === 'help' ? 'Lower than the 4 weeks before. See our plan.' : x.status === 'paused' ? 'Resting for now.' : `${pts(x).length ? num(pts(x).length, 'count') : 'No counts'} so far. Too early to say.`
    for (const set of chunk(f.open, 4)) {
      const p = page('graph', `Progress graphs. Each dot is one visit. Higher is better. ${set.map(x => `${x.g.title}: ${cap(x)}`).join(' ')}`); let y = TOP - 1
      p.circle(M + 2.4, y + 3, 2, { f: BRAND }); p.text(`One dot is one visit. Higher is better.${f.kind === 1 ? ' This month is shaded.' : ''}`, M + 8, y, 14, { b: 600 }); y += 10
      for (const x of set) { card(p, M, y, CW, 50); disc(p, goalGlyph(x.g.title), M + 8.5, y + 6.2, 4.6, BRAND); p.text(x.g.title, M + 17, y + 2.4, 16, { b: 800, w: 90, max: 1 }); status(p, x.status, W - M - 4, y + 2.2, 13); chart(p, x, M + 4, y + 11.5, CW - 8, 31, a, f.end, pts(x), f.kind === 1 ? f.start : undefined); p.text(cap(x), M + 17, y + 43, 14, { b: 600, w: CW - 22, max: 1 }); y += 53.5 }
    }
  }

  /* Help needed each month */
  if (secs.includes('help')) {
    const list = [...f.open, ...f.reached].slice(0, 7), p = page('help', `Help needed, month by month. ${list.map(x => `${x.g.title}: ${x.helpBy.map(h => hz(h)?.word ?? 'no count').join(', then ')}`).join('. ')}`); let y = TOP
    p.text('Darker means less help. Our aim is “By self”.', M, y, 15, { b: 600 }); y += 9; const kw = CW / 5; HELP.forEach((_, i) => { helpBox(p, i * (f.levels.length - 1) / 4, M + i * kw, y, kw - 2.5, 20) }); y += 26
    const cw = 38, x0 = W - M - 3 * cw, rh = Math.min(24, (END - y - 9) / list.length); f.months.forEach(([a, b], i) => p.text(a.slice(0, 7) === b.slice(0, 7) ? monthShort(b) : `${monthShort(a)}–${monthShort(b)}`, x0 + i * cw + cw / 2 - 1, y, 14, { al: 'center', b: 800 })); y += 8
    for (const x of list) { disc(p, goalGlyph(x.g.title), M + 6.5, y + rh / 2 - 1, 6, BRAND); p.text(x.g.title, M + 16, y + rh / 2 - 5.5 + (p.wrap(x.g.title, 14, 47, 800).length > 1 ? -2 : 2), 14, { b: 800, w: 47, max: 2, lh: 1.15 }); x.helpBy.forEach((h, i) => x.reached && f.months[i][0] > x.reached ? (p.rect(x0 + i * cw, y, cw - 2.5, rh - 2.5, 3, { f: '#FFF0CC' }), starAt(p, x0 + i * cw + cw / 2 - 1.2, y + rh / 2 - 1.2, 5.5)) : helpBox(p, h, x0 + i * cw, y, cw - 2.5, rh - 2.5, rh > 18)); y += rh }
  }

  /* Visits */
  if (secs.includes('visits')) {
    const at = f.att.completed + f.att.missed, p = page('visits', `${f.first} came to ${f.att.completed} of ${at} visits. That is ${f.hours} hours of therapy. ${f.att.missed ? `${num(f.att.missed, 'visit')} missed.` : ''} ${f.seen.map(s => `We saw: ${s.text}`).join(' ')}`); let y = TOP - 1
    card(p, M, y, (CW - 5) / 2, 25, '#DDE6FF'); p.text(at ? `${f.att.completed} of ${at}` : 'None', M + 7, y + 2.5, 26, { b: 800 }); p.text('visits came to', M + 7, y + 15, 14); const hx = M + (CW + 5) / 2; card(p, hx, y, (CW - 5) / 2, 25, '#EADFFF'); p.text(`${f.hours} hours`, hx + 7, y + 2.5, 26, { b: 800 }); p.text('of therapy', hx + 7, y + 15, 14); y += 31
    const cols = f.kind === 3 ? 2 : 1, d0 = weekStart(f.start), weeks = Math.ceil((diffDays(d0, f.end) + 1) / 7), per = Math.ceil(weeks / cols), gw = (CW - (cols - 1) * 8) / cols, lab = 23, cw = (gw - lab) / 6, rh = Math.min(15, 118 / per)
    for (let c = 0; c < cols; c++) { const x0 = M + c * (gw + 8); ['M', 'T', 'W', 'T', 'F', 'S'].forEach((d, i) => p.text(d, x0 + lab + i * cw + cw / 2, y, 13, { al: 'center', b: 800, c: SOFT }))
      for (let r = 0; r < per && c * per + r < weeks; r++) { const wk = addDays(d0, (c * per + r) * 7), yy = y + 7 + r * rh; if (r % 2 === 0) p.rect(x0, yy, gw, rh, 2, { f: '#F6F8FC' }); p.text(fmtS(wk), x0 + 2, yy + rh / 2 - 2.6, 12.5, { c: SOFT })
        for (let i = 0; i < 6; i++) { const d = addDays(wk, i), cx = x0 + lab + i * cw + cw / 2, cy = yy + rh / 2, s = f.days.filter(q => q.date === d), R = Math.min(rh, cw) * .38; if (d < f.start || d > f.end || !s.length) { p.circle(cx, cy, .6, { f: '#B9C2CF' }); continue } if (s.some(q => q.status === 'completed')) disc(p, 'check', cx, cy, R, '#0F766E'); else if (s.some(q => q.status === 'missed')) p.circle(cx, cy, R - .4, { f: '#FFFFFF', s: '#526077', sw: .9 }); else { p.circle(cx, cy, R - .3, { f: '#EDF1F6' }); glyph(p, s.some(q => q.status === 'cancelled' || q.status === 'rescheduled') ? 'arrow-right' : 'hourglass', cx, cy, R * 1.1, SOFT, 2.4) } } } }
    y += 11 + per * rh; const key: [string, (x: number) => void][] = [['Came', x => disc(p, 'check', x, y + 3, 3.2, '#0F766E')], ['Missed', x => p.circle(x, y + 3, 2.8, { f: '#FFFFFF', s: SOFT, sw: .8 })], ['Moved or cancelled', x => { p.circle(x, y + 3, 3.2, { f: '#EDF1F6' }); glyph(p, 'arrow-right', x, y + 3, 4, SOFT, 2.4) }]]; if (f.att.unknown) key.push(['Not recorded', x => { p.circle(x, y + 3, 3.2, { f: '#EDF1F6' }); glyph(p, 'hourglass', x, y + 3, 4, SOFT, 2.4) }]); let kx = M; for (const [t, d] of key) { d(kx + 3.4); p.text(t, kx + 9, y + .3, 13, { b: 600 }); kx += p.width(t, 13, 600) + 17 } y += 13
    if (y < END - 24 && f.seen.length) { tag(p, 'saw', M, y); y += 11.5; for (const s of f.seen) { if (y > END - 13) break; y = p.text(`“${s.text}”`, M + 11, y, 14.5, { w: CW - 12, max: 2 }); y = p.text(`${s.who}, ${fmtDay(s.date)}`, M + 11, y, 12, { c: SOFT }) + 2.5 } }
  }

  /* What is hard */
  if (secs.includes('hard')) {
    const rate = (x: FGoal) => ({ help: 0, same: 1, early: 2, paused: 3, growing: 4, reached: 5 })[x.status] * 1000 + (x.now.value === null ? 999 : isPct(x.g) ? x.now.value - x.g.target : (x.now.value - x.g.target) * 25), list = [...f.open].sort((a, b) => rate(a) - rate(b)).slice(0, 3)
    const p = page('hard', `Still hard. ${list.map(x => `${x.g.title}: ${nowLine(x)} Our plan: ${x.plan?.text ?? 'to be agreed'}`).join(' ')} Being slower at some things is no one's fault.`); let y = TOP
    if (!list.length) y = noText(p, 'No open goals right now. We will choose new ones together.', y)
    for (const x of list) { card(p, M, y, CW, 60); topic(p, x, M + 15, y + 14, 9.5); p.text(x.g.title, M + 29, y + 4, 18, { b: 800, w: 82, max: 1 }); status(p, x.status, W - M - 4, y + 3.6); p.text(nowLine(x), M + 29, y + 13.4, 14, { w: CW - 34, max: 1 }); p.rect(M + 5, y + 27, CW - 10, 28, 4, { f: '#FFF3E8' }); disc(p, 'lightbulb', M + 15, y + 41, 5.8, '#A8480A'); p.text('Our plan', M + 26, y + 30.5, 14, { b: 800, c: '#A8480A' }); p.text(x.plan?.text ?? 'We will agree the next step with you.', M + 26, y + 37.5, 15, { w: CW - 38, max: 2 }); y += 65 }
    if (y < END - 14) { glyph(p, 'heart', M + 6, y + 6, 9, '#A2348F', 2.4); p.text('Every child learns at a different speed. This is no one’s fault.', M + 16, y + 3, 14.5, { b: 600, w: CW - 18 }) }
  }

  /* Next goals: a path of small steps */
  {
    const list = f.open.filter(x => x.status !== 'paused'), ups = n.upcoming, sets = list.length ? chunk(list, 4) : [[]]; let p!: Pen, y = 0
    sets.forEach((set, i) => {
      p = page('next', `Next goals. ${set.map(x => `${x.g.title}: the goal is ${isPct(x.g) ? `${Math.round(x.g.target / 10)} of 10 times` : hz(x.targetStep)!.word.toLowerCase()}`).join('. ')}. ${i ? '' : ups.map(u => `After that: ${u.title}. ${u.why}`).join(' ')}`); y = TOP - 1
      if (set.length) { p.text('Small steps on the way to each goal', M, y, 15, { b: 600 }); y += 10 }
      for (const x of set) {
        const pct = isPct(x.g), T = pct ? Math.round(x.g.target / 10) : x.targetStep, S = pct ? tenths(x.g.baseline)! : Math.round(x.g.baseline), N = x.now.value === null ? S : pct ? nowTenths(x)! : Math.round(x.now.value), at = Math.max(Math.min(S, N), Math.min(N, T)); let steps = Array.from({ length: T - Math.min(S, N) + 1 }, (_, k) => Math.min(S, N) + k); if (steps.length > 6) steps = steps.filter(v => v === steps[0] || v === at || v > at || v === at - 1).slice(-6)
        disc(p, goalGlyph(x.g.title), M + 6.5, y + 6.5, 6.5, BRAND); p.text(x.g.title, M + 17, y + .6, 16, { b: 800 }); const x0 = M + 24, x1 = W - M - 12, sx = (k: number) => steps.length < 2 ? x1 : x0 + k * (x1 - x0) / (steps.length - 1), ly = y + 24, ai = steps.indexOf(at), last = steps.length - 1
        p.line([[x0, ly], [x1, ly]], { s: '#DDD6FB', sw: 3 }); if (ai > 0) p.line([[x0, ly], [sx(ai), ly]], { s: BRAND, sw: 3 })
        steps.forEach((v, k) => { const cx = sx(k); if (k <= ai) disc(p, 'check', cx, ly, 3.6, BRAND); else p.circle(cx, ly, 3.5, { f: k === ai + 1 ? '#FFF0CC' : '#FFFFFF', s: k === ai + 1 ? '#B97A05' : '#9AA6B8', sw: .8 }); p.text(pct ? `${v} of 10` : HELP[v].word, cx, ly + 5, 12, { al: 'center', b: k === ai || k === last ? 800 : 400, c: k > ai + 1 && k !== last ? SOFT : INK }); if (k === ai) p.move('climb', () => marker(p, cx, ly - 3.6, 11.5)); if (k === ai + 1 && k !== last) p.text('Next step', cx, ly - 9.6, 12, { al: 'center', b: 800, c: '#8A5A00' }); if (k === last) flagAt(p, cx + (k === ai ? 7 : 0), ly - 3.6, 1.3) })
        y += 34
      }
    })
    const uh = ups.slice(0, 3).reduce((t, u) => t + 20 + p.wrap(u.why, 13.5, CW - 34).length * 6.1, 10)
    if (y + (ups.length ? uh : 32) > END + 8) { p = page('next', `New goals after these. ${ups.map(u => `${u.title}. ${u.why}`).join(' ')}`); y = TOP }
    p.text('New goals after these', M, y, 17, { b: 800 }); y += 9; if (!ups.length) noText(p, 'We will choose the next goals with you at our meeting.', y)
    for (const u of ups.slice(0, 3)) { const from = f.goals.concat(f.keptOnly).find(x => x.g.id === u.after), ls = p.wrap(u.why, 13.5, CW - 34).length, h = 16 + ls * 6.1; if (y + h > END + 6) { p = page('next', `New goals. ${u.title}. ${u.why}`); y = TOP } card(p, M, y, CW, h, '#F1EDFF'); disc(p, from ? goalGlyph(from.g.title) : 'target', M + 14, y + h / 2, 7.5, '#8A7BE0'); p.text(u.title, M + 28, y + 3.6, 15.5, { b: 800, w: CW - 32, max: 1 }); p.text(u.why, M + 28, y + 11.6, 13.5, { w: CW - 34 }); y += h + 4 }
  }

  /* At home */
  {
    const p = page('home', `At home. ${n.home.map((h, i) => `${i + 1}. ${h.title}. ${h.how}`).join(' ')} ${n.meeting ? `We meet next on ${n.meeting}.` : ''} Questions? Call ${f.centre.phone}.`), art: Glyph[] = ['apple', 'ear', 'book-open'], open = f.open.filter(x => x.series.length); let y = TOP
    if (f.homeDraft && n.home.length) { p.text('Games we play at the centre. Ask us to show you how.', M, y, 14.5, { b: 600 }); y += 11 }
    if (!n.home.length) y = noText(p, 'Your therapist will show you what to try at home.', y)
    n.home.slice(0, 3).forEach((h, i) => { const ls = p.wrap(h.how, 16, CW - 46).length, ht = Math.max(39, 18 + ls * 7.3); card(p, M, y, CW, ht, i % 2 ? '#F1EDFF' : '#FDEEFC'); disc(p, f.homeDraft ? goalGlyph(open[i]?.g.title ?? '') : pickHome(h.title + ' ' + h.how, art[i]), M + 19, y + ht / 2, 12, '#A2348F'); p.circle(M + 8.5, y + ht / 2 - 10.5, 4.3, { f: '#FFFFFF', s: '#A2348F', sw: .7 }); p.text(String(i + 1), M + 8.5, y + ht / 2 - 13.4, 14, { al: 'center', b: 800, c: '#A2348F' }); p.text(h.title, M + 39, y + 5, 19, { b: 800, w: CW - 44, max: 1 }); p.text(h.how, M + 39, y + 15, 16, { w: CW - 46 }); y += ht + 6 })
    y = Math.max(y + 2, 190); const bw = (CW - 5) / 2; card(p, M, y, bw, 44, '#DDE6FF'); disc(p, 'calendar-days', M + 14, y + 13, 8, '#2F5FB3'); p.text('We meet next', M + 27, y + 8.5, 15, { b: 800 }); p.text(n.meeting || 'Ask us for a date', M + 7, y + 25, 15, { w: bw - 12, max: 2 }); const qx = M + bw + 5; card(p, qx, y, bw, 44, '#D9F1EC'); disc(p, 'phone', qx + 14, y + 13, 8, '#0F766E'); p.text('Questions? Call us', qx + 27, y + 8.5, 15, { b: 800, w: bw - 29 }); p.text(f.centre.phone, qx + 7, y + 25, 18, { b: 800 }); y += 50
    if (y < END - 12) { glyph(p, 'heart', M + 6, y + 5, 9, '#A2348F', 2.4); p.text('Stop if your child is upset. Try again another day.', M + 16, y + 2, 14.5, { b: 600 }) }
  }

  /* Decide together */
  if (secs.includes('meet')) {
    const p = page('meet', `Decide together. ${n.suggestion ? `Our suggestion is: ${n.suggestion}.` : ''} We talk about it and agree with you.`), opts: [Family['notes']['suggestion'], Glyph, string][] = [['Continue', 'arrow-right', 'Same plan, new steps'], ['Change the plan', 'refresh-cw', 'Try another way'], ['Fewer visits', 'calendar-days', 'Less help is needed'], ['Take a break', 'clock', 'Stop for a while'], ['Finish', 'flag', 'Goals are done']]; let y = TOP
    p.text('Tick one together at the meeting', M, y, 15, { b: 600 }); y += 11
    for (const [t, g, d] of opts) { const on = n.suggestion === t; p.rect(M, y, CW, 19, 5, { f: on ? '#EDE8FF' : '#FFFFFF', s: on ? BRAND : LINE, sw: on ? 1 : .5 }); p.rect(M + 6, y + 5, 9, 9, 2, { f: '#FFFFFF', s: SOFT, sw: .8 }); disc(p, g, M + 28, y + 9.5, 6.3, on ? BRAND : '#7B879A'); p.text(t, M + 40, y + 2.8, 16, { b: 800 }); p.text(d, M + 40, y + 10.4, 13.5, { c: SOFT }); if (on) { const w = p.width('We suggest this', 13, 800); glyph(p, 'lightbulb', W - M - w - 13, y + 9.5, 6.5, BRAND, 2.4); p.text('We suggest this', W - M - 6, y + 6.6, 13, { al: 'right', b: 800, c: BRAND }) } y += 22.5 }
    y += 3; tag(p, 'told', M, y); p.text('Your questions and wishes', M + 48, y + 1.4, 14); y += 13; for (let i = 0; i < 3; i++) { p.line([[M, y + 8], [W - M, y + 8]], { s: '#9AA6B8', sw: .4 }); y += 10.5 }
    y += 12; const sw = (CW - 12) / 3; ['Parent', 'Therapist', 'Date'].forEach((t, i) => { const x = M + i * (sw + 6); p.line([[x, y], [x + sw, y]], { s: INK, sw: .5 }); disc(p, (['user', 'users', 'calendar-days'] as const)[i], x + 3.5, y + 6, 3.4, SOFT); p.text(t, x + 9, y + 3.2, 14, { b: 600 }) })
  }

  /* Professional detail */
  {
    let p = page('pro', 'Details for therapists, schools and doctors.'), y = TOP - 2
    const room = (h: number) => { if (y + h > END) { p = page('pro', 'Details for therapists, schools and doctors, continued.'); y = TOP - 2 } }, h2 = (t: string) => { room(16); p.text(t, M, y, 12, { b: 800, c: BRAND }); y += 6 }
    const table = (hd: string[], rows: string[][], u: number[]) => { const tot = u.reduce((a, b) => a + b), ws = u.map(v => v / tot * CW), row = (r: string[], hh: boolean) => { const z = 9, ls = r.map((c, i) => p.wrap(c, z, ws[i] - 3, hh ? 800 : 400)), h = Math.max(...ls.map(l => l.length)) * 4.1 + 2.4; room(h); if (hh) p.rect(M, y, CW, h, 1, { f: '#F1EFFC' }); let x = M; r.forEach((c, i) => { p.text(c, x + 1.5, y + 1.1, z, { w: ws[i] - 3, b: hh ? 800 : 400 }); x += ws[i] }); y += h; if (!hh) p.line([[M, y], [W - M, y]], { s: LINE, sw: .25 }) }; row(hd, true); rows.forEach(r => row(r, false)); y += 4 }
    h2('Child'); y = p.text(`${f.child.name}, ${f.child.id}. Born ${fmt(f.child.dob)}. Enrolled ${fmt(f.child.enrolled)}. Languages: ${f.child.languages}. School: ${f.child.school}. Guardian: ${f.child.guardian.name} (${f.child.guardian.relation}).`, M, y, 9.5, { w: CW }) + 3
    h2('Goals and measures'); const L = f.levels, all = [...f.reached, ...f.open, ...f.keptOnly], cnt = (r: Reading, x: FGoal) => r.value === null ? 'No data' : isPct(x.g) ? `${r.value}% (${r.good} of ${r.tries})` : goalFmt(x.g, r.value, L)
    table(['Goal', 'Therapy', 'Baseline', 'First 4 weeks of period', 'Latest 4 weeks', 'Target', 'Usual help', 'Visits', 'Status'], all.map(x => [x.g.title, x.cat.short, goalFmt(x.g, x.g.baseline, L), cnt(x.first, x), cnt(x.now, x), goalFmt(x.g, x.g.target, L), hz(x.now.help)?.word ?? 'No data', String(x.visits), x.reached ? `Reached ${fmtS(x.reached)}` : f.keptOnly.includes(x) ? `Reached ${fmtS(x.g.closed)}` : STATUS[x.status].word]), [2.6, 1.35, 1.15, 2.2, 2.2, 1.1, 1.4, .85, 2])
    h2('How to read these figures'); y = p.text(`Baselines were recorded when each goal was set. Percentages pool all successful tries over all tries recorded in session notes. Help is rated by the therapist from 0 (${L[0].toLowerCase()}) to ${L.length - 1} (${L.at(-1)!.toLowerCase()}). Status compares the last four weeks with the four before; it needs two recorded visits in each. For goals already reached, "latest" means the four weeks up to that day. Changes happened during therapy; these figures do not prove what caused them. Goals are not combined into one score.`, M, y, 9.5, { w: CW }) + 3
    if (f.checks.length && f.kind === 3) { h2('Assessments on record'); table(['Form', 'Date', 'Assessor', 'Result'], f.checks.flatMap(c => c.runs.map(r => [`${c.t.title} (${r.a.label.toLowerCase()})`, fmt(r.a.date), r.who, r.scores.some(s => s.score !== null) ? r.scores.filter(s => s.max).map(s => `${s.title} ${s.score ?? 'not scored'}/${s.max}`).join('; ') : c.t.kind === 'licensed' ? 'See source record form' : 'Qualitative form, no score'])), [3.9, 1.3, 1.5, 3.6]); y = p.text('Totals add therapist ratings on centre-made forms. They are not standardised scores.', M, y - 2, 9, { w: CW, c: SOFT }) + 3 }
    h2('Visits'); y = p.text(`${f.att.total} planned, ${f.att.completed} completed, ${f.att.missed} missed, ${f.att.cancelled} cancelled, ${f.att.rescheduled} moved. ${f.hours} hours of therapy.${f.att.undocumented ? ` ${num(f.att.undocumented, 'completed visit')} without finished notes.` : ''}${f.att.unknown ? ` ${num(f.att.unknown, 'visit')} with no outcome recorded.` : ''}`, M, y, 9.5, { w: CW }) + 3
    h2('Care team'); table(['Therapist', 'Qualification', 'Therapy', 'Role'], f.team.map(t => [t.t.name, t.t.qualifications, t.cat.name, t.lead ? 'Lead therapist' : 'Therapist']), [2, 3, 2, 1.4])
    const gaps = familyGaps(f), rel = `${n.checkedBy ? `Checked by ${n.checkedBy} on ${fmt(n.checkedOn)}.` : 'Not yet checked by a reviewer.'} ${gaps.length ? `Not included or incomplete: ${gaps.map(g => g.charAt(0).toLowerCase() + g.slice(1)).join('; ')}.` : ''} ${f.child.consent.data ? `Data consent on record from ${f.child.consent.by ?? 'the guardian'}, ${fmt(f.child.consent.date)}.` : 'No data consent on record.'} ${f.centre.reportFooter}`; room(8 + p.wrap(rel, 9.5, CW).length * 4.4); h2('Release'); y = p.text(rel, M, y, 9.5, { w: CW })
  }

  /* Certificate for the child */
  if (f.kind === 2 && f.reached.length) {
    const p = page('done', `Well done, ${f.first}! You reached ${num(f.reached.length, 'goal')}: ${nameList(f.reached.map(x => x.g.title))}.`, true), col = ['#FFD6FF', '#C8B6FF', '#BBD0FF', '#F4B62B', '#B8C0FF', '#9BE0D1']
    p.rect(0, 0, W, 297, 0, { f: '#F4EFFF' }); p.rect(11, 11, W - 22, 275, 9, { f: '#FFFFFF', s: '#C8B6FF', sw: 2 })
    p.move('pop', () => { for (let i = 0; i < 46; i++) { const a = i * 2.4, x = 22 + (i * 47) % 166, y = 22 + (i * 29) % 92; if (Math.hypot(x - 105, y - 80) < 38) continue; if (i % 3) p.circle(x, y, 1.4 + i % 4 * .5, { f: col[i % 6] }); else p.path('M0 0l4 1.4l-1 2.6l-4-1.4Z', { f: col[i % 6] }, x + Math.cos(a), y) } })
    p.move('bob', () => pic(p, 'trophy', 71, 42, 68)); p.text('Well done,', W / 2, 122, 30, { al: 'center', b: 600 }); p.text(`${f.first}!`, W / 2, 134, 46, { al: 'center', b: 800, c: BRAND }); let y = 160
    for (const x of f.reached.slice(0, 3)) { topic(p, x, 42, y + 10, 10); p.text(x.g.title, 60, y + 1, 21, { b: 800, w: 124, max: 1 }); p.text(x.g.desc, 60, y + 11.5, 15, { w: 124, max: 2 }); starAt(p, 180, y + 9, 7); y += 29 }
    p.text(fmt(f.end), 34, 256, 14, { b: 600 }); p.line([[34, 264], [88, 264]], { s: INK, sw: .5 }); p.text('Date', 34, 266, 13, { c: SOFT }); p.line([[118, 264], [176, 264]], { s: INK, sw: .5 }); p.text('Your therapist', 118, 266, 13, { c: SOFT })
  }

  /* Footer and the "you are here" strip, once the page count is known */
  return out.map(({ sec, p, say, plain }, i) => {
    const cert = plain && i > 0
    if (!cert) {
      const gap = Math.min(15, CW / secs.length), x0 = W / 2 - gap * (secs.length - 1) / 2, y = 275; p.line([[x0, y], [x0 + gap * (secs.length - 1), y]], { s: '#D5CCFA', sw: .8 })
      secs.forEach((s, k) => { const on = s === sec, r = on ? 6.6 : 4.3; p.circle(x0 + k * gap, y, r, { f: on ? '#FFFFFF' : '#F4F2FD', s: on ? BRAND : '#C9BFF6', sw: on ? 1.1 : .5 }); pic(p, SEC[s][2], x0 + k * gap - r * .66, y - r * .66, r * 1.32) })
    }
    const fy = cert ? 278.5 : 285.5, m = cert ? 18 : M
    p.text(`Sample data. ${n.checkedBy ? '' : 'DRAFT, not checked. '}${f.centre.name}`, m, fy, 9, { c: SOFT }); p.text(`${f.child.id}   Page ${i + 1} of ${out.length}`, W - m, fy, 9, { al: 'right', c: SOFT })
    return { key: `${sec}-${i}`, title: cert ? 'Certificate' : SEC[sec][0], ops: p.ops, say: say.replace(/\s+/g, ' ').trim() }
  })
}
/** A picture that fits what the activity says, so the drawing never contradicts the words. */
const pickHome = (s: string, d: Glyph): Glyph => { const t = s.toLowerCase(); for (const [re, g] of [[/word|read|book|letter/, 'book-open'], [/count|shop|number/, 'apple'], [/name|listen|call/, 'ear'], [/dress|button|shirt/, 'shirt'], [/cut|scissor/, 'scissors'], [/draw|pencil|write|trace/, 'pencil'], [/ball|catch|throw/, 'volleyball'], [/eat|spoon|food|meal/, 'soup'], [/stair|step|walk/, 'footprints'], [/say|talk|tell|ask/, 'message-circle'], [/sort|match|find/, 'shapes'], [/play|game|turn/, 'blocks']] as [RegExp, Glyph][]) if (re.test(t)) return g; return d }
export const SECTION_NAMES = SEC
