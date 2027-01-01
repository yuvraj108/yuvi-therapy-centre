// Screen 12: one page for a child. Every section has its own Edit button, and a jump menu replaces the old tabs.
// Also: the view a parent can be shown, and the at-a-glance cards an administrator sees for each therapist.
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, Eye, History, Lock, Pencil, Phone, Plus, Target, Trash2 } from 'lucide-react'
import { Avatar, Badge, Bar, Button, Card, Check, Chips, Empty, Field, IconButton, Input, Modal, Note, cap, cx, toast } from '../ui/kit'
import { get, log, patch, put, stamp, touchChild, useApp } from '../lib/store'
import { TODAY, addDays, addMonths, age, fmt, fmtDay, fmtS, monthShort, quarterStart, stampFmt } from '../lib/date'
import { attendance, between, documented, goalNow, goalPct, goalPoints, goalValue, needsNotes, noOutcome, reportsDue } from '../lib/logic'
import { A, back, go } from '../router'
import { ChildHead, Missing, useLook } from '../common'
import { EMAIL } from './auth'
import { GoalList } from './goals'

import { ChildAssess, ChildReports, ChildSessions, Docs } from './children'
import { AreaChange, Fact, Feelings, GoalIcon, HelpMonths, Ico, NextIdeas, NoteTiles, Picture, SessionPicture, VisitDots, Works, step, useSeen, type Seen } from '../ui/visual'
import { FamilyAttendance } from './attendance'
import type { Glyph } from '../lib/family/glyphs'
import type { Child, Goal, PartKey, ProfilePart, Session } from '../lib/types'

/* Sections people write */
type Words = { title: string; g: Glyph; ink: string; bg: string; hint: string; none: string }
const WORDS: Record<Exclude<PartKey, 'must' | 'contact'>, Words> = {
  strengths: { title: 'Good at', g: 'star', ink: '#0F766E', bg: '#E6F7F3', hint: 'What the child can do, and where. Example: Asks for water with two words at snack time.', none: 'Nobody has written what this child is good at yet.' },
  needs: { title: 'Needs help with', g: 'hand-heart', ink: '#A8480A', bg: '#FFF1E6', hint: 'One skill in each line, in kind words. Example: Moving from play to table work.', none: 'Nobody has written what needs help yet.' },
  next: { title: 'Plan for the next 3 months', g: 'milestone', ink: '#5144B5', bg: '#F1ECFF', hint: 'The next small steps. Example: Cut along a thick line first.', none: 'No plan written yet.' },
  likes: { title: 'Loves, and calms with', g: 'heart', ink: '#A0357B', bg: '#FDEFFA', hint: 'Toys, songs, places and people. Also what helps on a hard day.', none: 'Ask the family what the child loves.' },
  family: { title: 'What the family wants', g: 'house', ink: '#2F5FB3', bg: '#EAF1FF', hint: 'Use the family’s own words.', none: 'Ask the family what matters most to them.' },
  home: { title: 'Practise at home', g: 'sun', ink: '#8A5200', bg: '#FFF6DD', hint: 'One to three small things, with how long and how often.', none: 'No home practice written yet.' },
}
const partOf = (l: ProfilePart[], id: string, p: PartKey) => l.find(x => x.childId === id && x.part === p)
/** Saves one section and keeps the wording it replaces. */
function savePart(c: Child, part: PartKey, items: string[], by: string, before?: ProfilePart['old'][number]) {
  const was = partOf(get().db.profileParts, c.id, part), at = stamp()
  put('profileParts', { id: `${c.id}-${part}`, centreId: c.centreId, childId: c.id, part, items, by, at, old: was ? [{ items: was.items, by: was.by, at: was.at }, ...was.old] : before ? [before] : [] })
}
/** Office logins with the switch, or a therapist who works with this child now. Reading more children does not allow writing about them. */
export function useCanEdit(c: Child) { const app = useApp(); return app.can('childProfile') && app.can('records') && (app.isAdmin || app.db.assignments.some(a => a.childId === c.id && a.active && a.therapistId === app.user.therapistId)) }

/** One section is open at a time. Typing is kept until it is saved or cancelled, also when another section is opened. */
const kept = new Map<string, unknown>()
type Ed = { at: string; open: (k: string) => void; close: () => void; can: boolean }
function useKept<T>(key: string, init: T) { const k = `${get().userId}-${key}`, [v, set] = useState<T>(() => (kept.get(k) as T | undefined) ?? init); return [v, (x: T) => { kept.set(k, x); set(x) }, () => { kept.delete(k) }] as const }
const unsaved = (key: string) => kept.has(`${get().userId}-${key}`)
const EditBtn = ({ ed, k, id, label }: { ed: Ed; k: string; id: string; label: string }) => ed.can && ed.at !== k ? <Button sm v="ghost" icon={Pencil} aria-label={`Edit ${label}`} onClick={() => ed.open(k)}>{unsaved(`${id}-${k}`) ? 'Continue' : 'Edit'}</Button> : null
function Saved({ p, title }: { p?: ProfilePart; title: string }) {
  const [o, set] = useState(false); if (!p) return null
  return <p className="mt-3 flex flex-wrap items-center gap-x-2 text-[13px] text-soft"><span>{p.by}, {fmt(p.at.slice(0, 10))}</span>{p.old.length > 0 && <button type="button" className="inline-flex min-h-6 items-center gap-1 font-medium text-brand-on-tint hover:underline" onClick={() => set(true)}><History size={13} aria-hidden />Earlier ({p.old.length})</button>}
    {o && <Modal title={`${title}: earlier versions`} onClose={() => set(false)}><ol className="space-y-4">{[{ items: p.items, by: p.by, at: p.at }, ...p.old].map((v, i) => <li key={i} className={cx('rounded-xl p-4', i ? 'bg-canvas' : 'bg-[#F1ECFF]')}><p className="mb-2 text-[13px] text-soft"><b className="font-semibold text-ink">{i ? 'Earlier' : 'Now'}</b> · {v.by}, {stampFmt(v.at)}</p><ul className="list-disc space-y-1 pl-5">{v.items.map((x, j) => <li key={j}>{x}</li>)}</ul></li>)}</ol></Modal>}</p>
}
function LinesForm({ c, k, w, init, ed }: { c: Child; k: PartKey; w: Words; init: string[]; ed: Ed }) {
  const app = useApp(), id = useId(), [l, set, drop] = useKept<string[]>(`${c.id}-${k}`, init.length ? init : ['']), [bad, setBad] = useState(false), box = useRef<HTMLFormElement>(null)
  useEffect(() => { box.current?.querySelector('input')?.focus() }, [])
  const clean = l.map(x => x.trim()).filter(Boolean), done = () => { drop(); ed.close() }
  const save = () => { if (!clean.length) { setBad(true); return } if (JSON.stringify(clean) !== JSON.stringify(init)) { savePart(c, k, clean, app.user.name); log('record change', `Edited “${w.title}” for ${c.name}`, `child--${c.id}`) } toast('Saved. The earlier wording is kept.'); done() }
  return <form ref={box} onSubmit={e => { e.preventDefault(); save() }} className="space-y-3"><p id={id} className="text-[13px]">{w.hint}</p>
    <ul className="space-y-2">{l.map((x, i) => <li key={i} className="flex gap-1.5"><Input aria-label={`${w.title}, line ${i + 1}`} aria-describedby={id} maxLength={140} bad={bad && !clean.length} value={x} onChange={e => set(l.map((y, j) => j === i ? e.target.value : y))} />{l.length > 1 && <IconButton icon={Trash2} label={`Remove line ${i + 1}`} onClick={() => set(l.filter((_, j) => j !== i))} />}</li>)}</ul>
    {bad && !clean.length && <p role="alert" className="text-[13px] text-bad">Write at least one line, or cancel.</p>}
    <p className="flex items-center gap-1.5 text-[13px]"><Eye size={14} aria-hidden />Parents can be shown this. Keep private notes in the session.</p>
    <div className="flex flex-wrap items-center gap-2">{l.length < 6 && <Button sm icon={Plus} onClick={() => set([...l, ''])}>Add line</Button>}<span className="ml-auto flex gap-2"><Button sm onClick={done}>Cancel</Button><Button sm v="primary" type="submit">Save</Button></span></div></form>
}
const Lines = ({ items, w }: { items: string[]; w: Words }) => <ul className="space-y-2">{items.map((x, i) => <li key={i} className="flex gap-2.5"><span className="mt-0.5 shrink-0"><Ico g={w.g} size={17} color={w.ink} /></span><span className="min-w-0 break-words">{x}</span></li>)}</ul>
const Tile = ({ w, sub, action, children }: { w: Pick<Words, 'title' | 'g' | 'ink' | 'bg'>; sub?: string; action?: ReactNode; children: ReactNode }) => <section className="min-w-0 rounded-2xl p-4 sm:p-5" style={{ background: w.bg }}><header className="mb-3 flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-white"><Ico g={w.g} size={21} color={w.ink} /></span><span className="min-w-0 flex-1 leading-tight"><h3 className="text-[15px] font-semibold" style={{ color: w.ink }}>{w.title}</h3>{sub && <span className="text-[13px]">{sub}</span>}</span>{action}</header>{children}</section>
/** A written section. The goals and results it rests on are lower on the page, once. */
function PartTile({ c, k, ed }: { c: Child; k: keyof typeof WORDS; ed: Ed }) {
  const app = useApp(), w = WORDS[k], p = partOf(app.db.profileParts, c.id, k), on = ed.at === k
  return <Tile w={w} action={<EditBtn ed={ed} k={k} id={c.id} label={w.title} />}>{on ? <LinesForm c={c} k={k} w={w} init={p?.items ?? []} ed={ed} /> : <>{p ? <Lines items={p.items} w={w} /> : <div className="flex flex-wrap items-center gap-2"><p>{w.none}</p>{ed.can && <Button sm icon={Plus} onClick={() => ed.open(k)}>Write it</Button>}</div>}
    <Saved p={p} title={w.title} /></>}</Tile>
}

/* Facts that must be seen first */
type Safe = { allergies: string; health: string; languages: string; school: string; talk: string }
const safeOf = (c: Child): Safe => ({ allergies: c.allergies, health: c.health, languages: c.languages, school: c.school, talk: c.dev.communication ?? '' })
const SAFE: [keyof Safe, string, Glyph][] = [['allergies', 'Allergies', 'apple'], ['health', 'Health', 'stethoscope'], ['talk', 'How the child communicates', 'message-circle'], ['languages', 'Languages at home', 'messages-square'], ['school', 'School', 'school']]
const alarm = (c: Child) => c.allergies && c.allergies !== 'None reported'
function MustKnow({ c, ed }: { c: Child; ed: Ed }) {
  const app = useApp(), on = ed.at === 'must', p = partOf(app.db.profileParts, c.id, 'must'), v = safeOf(c)
  return <section className={cx('rounded-2xl border p-4 sm:p-5', alarm(c) ? 'border-[#F3B4B4] bg-[#FFF5F5]' : 'border-line bg-white')}><header className="mb-3 flex items-center justify-between gap-3"><h3 className="flex items-center gap-2 text-[15px] font-semibold"><Ico g="shield-check" size={19} color={alarm(c) ? '#B91C1C' : '#6356C7'} />Must know first</h3><EditBtn ed={ed} k="must" id={c.id} label="Must know first" /></header>
    {on ? <SafeForm c={c} ed={ed} /> : <><ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{SAFE.map(([k, l, g]) => <Fact key={k} g={g} label={l} value={k === 'allergies' && alarm(c) ? <span className="text-bad">{v[k]}</span> : v[k] || 'Not recorded'} />)}</ul><Saved p={p} title="Must know first" /></>}</section>
}
function SafeForm({ c, ed }: { c: Child; ed: Ed }) {
  const app = useApp(), was = safeOf(c), [f, set, drop] = useKept<Safe>(`${c.id}-must`, { ...was, allergies: alarm(c) ? c.allergies : '' }), done = () => { drop(); ed.close() }, line = (s: Safe) => SAFE.map(([k, l]) => `${l}: ${s[k] || 'Not recorded'}`)
  const save = () => { const n: Safe = { allergies: f.allergies.trim() || 'None reported', health: f.health.trim() || 'No current concerns reported', languages: f.languages.trim() || 'Not recorded', school: f.school.trim() || 'Not recorded', talk: f.talk.trim() }
    if (JSON.stringify(n) !== JSON.stringify(was)) { patch('children', c.id, { allergies: n.allergies, health: n.health, languages: n.languages, school: n.school, dev: { ...c.dev, communication: n.talk || undefined } }); savePart(c, 'must', line(n), app.user.name, { items: line(was), by: 'Intake form', at: `${c.enrolled}T09:00` }); log('record change', `Edited “Must know first” for ${c.name}`, `child--${c.id}`) } toast('Saved. The earlier wording is kept.'); done() }
  return <form onSubmit={e => { e.preventDefault(); save() }}><div className="grid gap-4 sm:grid-cols-2">{SAFE.map(([k, l]) => <Field key={k} label={l} hint={k === 'allergies' ? 'Leave empty only if the family says there are none' : undefined}><Input value={f[k]} onChange={e => set({ ...f, [k]: e.target.value })} /></Field>)}</div><div className="mt-4 flex justify-end gap-2"><Button sm onClick={done}>Cancel</Button><Button sm v="primary" type="submit">Save</Button></div></form>
}
function Contacts({ c, ed }: { c: Child; ed: Ed }) {
  const app = useApp(), p = partOf(app.db.profileParts, c.id, 'contact'), tel = (n: string) => <a className="text-brand-on-tint hover:underline" href={`tel:${n.replace(/\s/g, '')}`}>{n}</a>
  return <Card title="Guardian and emergency contact" action={<EditBtn ed={ed} k="contact" id={c.id} label="contacts" />}>{ed.at === 'contact' ? <ContactForm c={c} ed={ed} /> : <><ul className="grid gap-3 sm:grid-cols-2"><Fact g="user" label={`Guardian (${c.guardian.relation.toLowerCase()})`} value={c.guardian.name} sub={<>{tel(c.guardian.phone)}<span className="block break-all">{c.guardian.email}</span></>} /><Fact g="phone" label="Emergency contact" value={c.emergency.name} sub={tel(c.emergency.phone)} /></ul><Saved p={p} title="Contacts" /></>}</Card>
}
function ContactForm({ c, ed }: { c: Child; ed: Ed }) {
  type F = { phone: string; email: string; en: string; ep: string }
  const app = useApp(), was: F = { phone: c.guardian.phone, email: c.guardian.email, en: c.emergency.name, ep: c.emergency.phone }, [f, set, drop] = useKept<F>(`${c.id}-contact`, was), [tried, setT] = useState(false), done = () => { drop(); ed.close() }, up = (k: keyof F) => ({ value: f[k], onChange: (e: { target: { value: string } }) => set({ ...f, [k]: e.target.value }) })
  const phone = (v: string) => v.replace(/\D/g, '').length < 8 && 'Enter a full phone number', err = { phone: phone(f.phone), ep: phone(f.ep), en: !f.en.trim() && 'Enter a name', email: !!f.email.trim() && !EMAIL.test(f.email.trim()) && 'Check the email address' }, line = (x: F) => [`Guardian phone: ${x.phone}`, `Guardian email: ${x.email || 'Not recorded'}`, `Emergency contact: ${x.en}, ${x.ep}`]
  const save = () => { if (Object.values(err).some(Boolean)) return setT(true); const n: F = { phone: f.phone.trim(), email: f.email.trim(), en: f.en.trim(), ep: f.ep.trim() }
    if (JSON.stringify(n) !== JSON.stringify(was)) { patch('children', c.id, { guardian: { ...c.guardian, phone: n.phone, email: n.email }, emergency: { name: n.en, phone: n.ep } }); savePart(c, 'contact', line(n), app.user.name, { items: line(was), by: 'Intake form', at: `${c.enrolled}T09:00` }); log('record change', `Edited contacts for ${c.name}`, `child--${c.id}--family`) } toast('Saved. The earlier wording is kept.'); done() }
  return <form onSubmit={e => { e.preventDefault(); save() }}><div className="grid gap-4 sm:grid-cols-2"><Field label="Guardian phone" error={tried && err.phone}><Input inputMode="tel" {...up('phone')} /></Field><Field label="Guardian email" error={tried && err.email}><Input inputMode="email" {...up('email')} /></Field><Field label="Emergency contact" error={tried && err.en}><Input {...up('en')} /></Field><Field label="Emergency phone" error={tried && err.ep}><Input inputMode="tel" {...up('ep')} /></Field></div><p className="mt-3 text-[13px] text-soft">The guardian’s name and consent are changed by the office.</p><div className="mt-4 flex justify-end gap-2"><Button sm onClick={done}>Cancel</Button><Button sm v="primary" type="submit">Save</Button></div></form>
}

/* Goals, short */
const useSay = () => { const lv = useApp().settings.levels; return (g: Goal, v: number | null) => v === null ? 'No count' : g.method === 'percent' ? `${v}%` : step(lv, Math.max(0, Math.min(lv.length - 1, Math.round(v)))).word } // eslint-disable-line
function GoalLine({ g, l, plain }: { g: Goal; l: Session[]; plain?: boolean }) {
  const say = useSay(), lv = useApp().settings.levels, L = useLook(), now = goalNow(l, g), body = <><span className="flex items-center gap-2.5"><GoalIcon title={g.title} color={L.cat(g.catId)?.color} size={34} /><span className="min-w-0 leading-snug"><b className="block font-semibold">{plain ? g.desc : g.title}</b>{!plain && <span className="block text-[13px]">{g.desc}</span>}</span></span><span className="mt-2 block"><Bar pct={goalPct(g, now, lv)} mark={goalPct(g, g.target, lv)} color="#6356C7" h={10} label={`Start ${say(g, g.baseline)}, now ${say(g, now)}, goal ${say(g, g.target)}`} /></span><span className="num mt-1.5 flex justify-between gap-2 text-[13px]"><span>Start: {say(g, g.baseline)}</span><b className="font-semibold">Now: {say(g, now)}</b><span>Goal: {say(g, g.target)}</span></span></>
  return plain ? <div>{body}</div> : <A to={`goals--${g.id}`} className="block rounded-xl bg-white p-3 hover:ring-2 hover:ring-peri">{body}</A>
}

/* Three months */
export function periods(): [string, string, string][] { const q = quarterStart(TODAY), p = addMonths(q, -3), nm = (d: string) => `${monthShort(d)} to ${monthShort(addMonths(d, 2))}`; return [['Last 3 months', addDays(TODAY, -90), TODAY], [`${nm(q)} (so far)`, q, TODAY], [nm(p), p, addDays(q, -1)]] }
type Move = { g: Goal; was: number | null; now: number | null; way: 'up' | 'same' | 'down' | 'none'; won: boolean }
/** First four weeks of the period against its latest four weeks. When the two would overlap, nothing is compared. */
export function moves(gs: Goal[], l: Session[], a: string, b: string): Move[] {
  return gs.filter(g => g.created <= b && (!g.closed || g.closed >= a) && g.status !== 'paused' && g.status !== 'revised').map(g => { const s = g.created > a ? g.created : a, e = g.closed && g.closed < b ? g.closed : b, won = g.status === 'achieved' && !!g.closed && g.closed <= b, now = goalValue(goalPoints(l, g, addDays(e, -27) < s ? s : addDays(e, -27), e), g), was = addDays(s, 27) < addDays(e, -27) ? goalValue(goalPoints(l, g, s, addDays(s, 27)), g) : null, d = was === null || now === null ? null : now - was, min = g.method === 'percent' ? 4 : .25; return { g, was, now, won, way: d === null ? 'none' : d >= min ? 'up' : d <= -min ? 'down' : 'same' } })
}
const WAY = { up: ['Going up', '#0F766E', 'trending-up'], same: ['About the same', '#5144B5', 'equal'], down: ['Needs more help now', '#A8480A', 'hand-helping'], none: ['Too early to compare', '#475569', 'hourglass'] } as const
export function Moves({ list, plain }: { list: Move[]; plain?: boolean }) {
  const say = useSay(), lv = useApp().settings.levels
  return <ul className="divide-y divide-line">{list.map(({ g, was, now, way, won }) => { const [w, ink, gl] = won ? ['Reached', '#8A5A00', 'star'] as const : WAY[way], row = (t: string, v: number | null, c: string) => <span className="num grid grid-cols-[3.5rem_minmax(0,1fr)_6.5rem] items-center gap-2 text-[13px]"><span className="text-soft">{t}</span>{v === null ? <span className="h-px bg-line" /> : <Bar pct={goalPct(g, v, lv)} color={c} h={10} label={`${t}: ${say(g, v)}`} />}<b className="font-semibold">{say(g, v)}</b></span>
    return <li key={g.id} className="grid items-center gap-x-5 gap-y-2 py-3 first:pt-0 last:pb-0 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_11rem]"><span className="flex min-w-0 items-center gap-2.5"><GoalIcon title={g.title} size={34} />{plain ? <b className="min-w-0 leading-snug font-semibold">{g.desc}</b> : <A to={`goals--${g.id}`} className="min-w-0 font-semibold hover:text-brand hover:underline">{g.title}</A>}</span><span className="space-y-1">{row('Then', was, '#C8B6FF')}{row('Now', now, '#6356C7')}</span><span className="flex items-center gap-1.5 text-[13px] font-semibold" style={{ color: ink }}><Ico g={gl} size={17} />{w}</span></li> })}</ul>
}
function Quarter({ c, gs, l }: { c: Child; gs: Goal[]; l: Session[] }) {
  const app = useApp(), P = periods(), [at, setAt] = useState(P[0][0]), [, a, b] = P.find(p => p[0] === at)!, list = useMemo(() => moves(gs, l, a, b), [gs, l, a, b])
  return <Card title="The last 3 months" sub={`${fmt(a)} to ${fmt(b)}`} action={app.can('analytics') && <Button sm v="ghost" to={`progress-quarterly--${c.id}`}>Full quarter</Button>}><div className="space-y-5"><Chips label="Period" options={P.map(p => p[0])} value={[at]} set={x => setAt(x[0])} />
    {list.length ? <Moves list={list} /> : <Empty icon={Target} title="No goals in this period" />}<p className="text-[13px] text-soft">“Then” is the first four weeks of the period. “Now” is its latest four weeks.</p></div></Card>
}

/* The page */
const MENU: [string, string, Glyph][] = [['overview', 'Overview', 'house'], ['goals', 'Goals', 'target'], ['progress', 'Progress', 'trending-up'], ['sessions', 'Sessions', 'calendar-days'], ['assessments', 'Assessments', 'list-checks'], ['reports', 'Reports', 'book-open'], ['documents', 'Documents', 'shield-check'], ['family', 'Family', 'users']]
/** Moves only the page area, so the header and side menu stay where they are. */
const jump = (k: string) => { const e = document.getElementById('sec-' + k), m = document.getElementById('main'); if (!e || !m) return; m.scrollTo(0, m.scrollTop + e.getBoundingClientRect().top - m.getBoundingClientRect().top - 64); e.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }) }
const Sec = ({ k, sub, children }: { k: string; sub?: string; children: ReactNode }) => { const [, t, g] = MENU.find(m => m[0] === k)!; return <section id={'sec-' + k} aria-labelledby={'h-' + k} className="space-y-4 pt-3"><div className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-peri/30 text-brand-on-tint"><Ico g={g} size={20} /></span><div className="leading-tight"><h2 id={'h-' + k} tabIndex={-1} className="text-lg font-semibold tracking-tight outline-none">{t}</h2>{sub && <p className="text-[13px] text-soft">{sub}</p>}</div></div>{children}</section> }
export function ChildPage({ id, tab }: { id: string; tab?: string }) {
  const app = useApp(), c = app.db.children.find(x => x.id === id)
  if (!c) return <Missing what="Child" />
  if (app.recent[0] !== id) queueMicrotask(() => touchChild(id))
  return <OnePage c={c} tab={tab} />
}
function OnePage({ c, tab }: { c: Child; tab?: string }) {
  const app = useApp(), full = app.can('records'), menu = full ? MENU : MENU.filter(m => m[0] === 'sessions' || m[0] === 'family'), can = useCanEdit(c), [at, setAt] = useState(''), ed: Ed = { at, open: setAt, close: () => setAt(''), can }, [here, setHere] = useState(menu[0][0]), bar = useRef<HTMLElement>(null)
  useEffect(() => {
    const m = document.getElementById('main'); if (!m) return
    const see = () => { const top = m.getBoundingClientRect().top + 140, k = menu.filter(x => (document.getElementById('sec-' + x[0])?.getBoundingClientRect().top ?? 1e9) <= top).at(-1)?.[0] ?? menu[0][0]; setHere(m.scrollTop + m.clientHeight >= m.scrollHeight - 4 ? menu.at(-1)![0] : k) }
    m.addEventListener('scroll', see, { passive: true }); const t = tab && tab !== 'overview' ? setTimeout(() => jump(tab), 60) : undefined; return () => { m.removeEventListener('scroll', see); clearTimeout(t) }
  }, [c.id, tab, full]) // eslint-disable-line
  // Keep the current name visible in the menu on a phone, without moving the page.
  useEffect(() => { const b = bar.current, x = b?.querySelector<HTMLElement>('[aria-current]'); if (b && x) b.scrollTo({ left: x.offsetLeft - b.clientWidth / 2 + x.offsetWidth / 2 }) }, [here])
  return <div className="mx-auto max-w-[1440px] space-y-5"><ChildHead c={c} />
    <div className="sticky -top-4 z-20 -mx-4 border-b border-line bg-canvas/95 px-4 pt-2 backdrop-blur sm:-top-6 sm:-mx-6 sm:px-6 lg:-top-7 lg:-mx-7 lg:px-7"><div className="flex items-center gap-3"><nav ref={bar} aria-label={`Sections for ${c.name}`} className="scroll relative flex min-w-0 flex-1 gap-1">{menu.map(([k, t, g]) => <button key={k} type="button" aria-current={here === k ? 'true' : undefined} onClick={() => jump(k)} className={cx('flex h-11 shrink-0 items-center gap-1.5 border-b-2 px-3 font-medium transition-colors', here === k ? 'border-brand text-brand-on-tint' : 'border-transparent text-soft hover:text-ink')}><Ico g={g} size={16} />{t}</button>)}</nav>{alarm(c) && <span className="shrink-0 rounded-full bg-[#FBD5D5] px-3 py-1 text-[13px] font-semibold text-[#9B1C1C] max-md:hidden">Allergy: {c.allergies}</span>}</div></div>
    {full && !can && <Note icon={Lock}>{app.isAdmin ? 'You can read every section. The child’s own therapists write them.' : 'You can read this page. Only therapists who work with this child now can edit it.'}</Note>}
    {full ? <Clinical c={c} ed={ed} /> : <Sec k="sessions"><ChildSessions c={c} /></Sec>}<Sec k="family"><FamilyPart c={c} ed={ed} full={full} /></Sec></div>
}
function Clinical({ c, ed }: { c: Child; ed: Ed }) {
  const app = useApp(), { db, byChild } = app, L = useLook(), l = byChild.get(c.id) ?? [], gs = useMemo(() => db.goals.filter(g => g.childId === c.id), [db.goals, c.id]), list = useSeen(gs), act = list.filter(x => x.g.status === 'active'), won = list.filter(x => x.t === 'Achieved'), up = list.filter(x => x.t === 'Improving'), name = c.name.split(' ')[0]
  const last = l.filter(documented).at(-1), notes = l.filter(needsNotes).length, todo = db.assessments.filter(a => a.childId === c.id && a.status !== 'completed').length, blank = l.filter(noOutcome).length, open = [notes && `${notes} session${notes > 1 ? 's' : ''} to write up`, blank && `${blank} without attendance`, todo && `${todo} assessment${todo > 1 ? 's' : ''}`].filter(Boolean).join(', '), due = reportsDue(db).find(d => d.child.id === c.id && d.type === 'quarterly')
  const s = (n: number) => `${n} goal${n > 1 ? 's' : ''}`
  return <><Sec k="overview" sub="Each box has its own Edit button">
    <section className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl bg-[#F1ECFF] p-5"><Picture name={won.length ? 'trophy' : up.length ? 'climb' : 'road'} size={88} /><h3 className="min-w-0 flex-1 basis-72 text-[22px] leading-snug font-semibold tracking-tight">{won.length && up.length ? `${name} reached ${s(won.length)} and is improving at ${up.length} more` : won.length ? `${name} has reached ${s(won.length)}` : up.length ? `${name} is improving at ${s(up.length)}` : act.length ? `${name} is working on ${s(act.length)}` : `${name} has no active goals yet`}</h3><Button onClick={() => jump('goals')}>See goals</Button></section>
    <MustKnow c={c} ed={ed} />
    <div className="grid items-start gap-4 md:grid-cols-2">{(['strengths', 'needs', 'next', 'home', 'family', 'likes'] as const).map(k => <PartTile key={k} c={c} k={k} ed={ed} />)}</div>
    <Card title="Staff check" sub="Not shown to parents"><ul className="grid gap-3 md:grid-cols-2"><Fact g="calendar-days" label="Next review" value={fmt(c.reviewDue)} sub={c.reviewDue < TODAY ? <span className="font-medium text-bad">Overdue</span> : due?.report ? <A to={`report--${due.report.id}`} className="text-brand-on-tint hover:underline">Report {cap(due.report.status).toLowerCase()}</A> : app.can('contribute') ? <A to={`report-new--${c.id}--quarterly`} className="text-brand-on-tint hover:underline">Write the quarterly report</A> : 'Quarterly report not started'} /><Fact g="list-checks" label="Pending tasks" value={open || 'Nothing waiting'} /></ul></Card>
  </Sec>
    <Sec k="goals" sub="Select a goal to see it in full, or to change it"><GoalList childId={c.id} /></Sec>
    <Sec k="progress" sub="What changed, what works and what to try next"><Quarter c={c} gs={gs} l={l} /><div className="grid items-start gap-5 xl:grid-cols-2"><Works goals={gs} byChild={byChild} /><NextIdeas list={act} byChild={byChild} /><Card title="Help needed, month by month" sub="All goals. More dark blocks means less help."><HelpMonths l={l} /></Card><Card title="Look closer" sub="Results and the therapy timeline"><div className="flex flex-wrap gap-2">{([['progress', 'Timeline and results'], ['progress-daily', 'Daily'], ['progress-weekly', 'Weekly'], ['progress-monthly', 'Monthly']] as const).map(([k, t]) => <Button key={k} to={`${k}--${c.id}`}>{t}</Button>)}</div></Card></div></Sec>
    <Sec k="sessions"><div className="grid items-start gap-5 xl:grid-cols-3"><Card className="xl:col-span-2" title="Visits, week by week" action={<Button sm v="ghost" to={`child-attendance--${c.id}`}>Attendance</Button>}><VisitDots l={l} /></Card><Card title={`How ${name} was in sessions`} sub="Latest sessions, newest last"><Feelings l={l} /></Card></div>
      <Card title="Latest session" sub={last && <>{fmtDay(last.date)} · {L.cat(last.catId)?.name} · {L.th(last.therapistId)}</>} action={last && <Button sm v="ghost" to={`session-review--${last.id}`}>Open</Button>}>{last ? <div className="space-y-3"><SessionPicture s={last} /><NoteTiles s={last} /></div> : <Empty title="No documented sessions yet" />}</Card><ChildSessions c={c} size={5} /></Sec>
    <Sec k="assessments"><ChildAssess c={c} /><AreaChange childId={c.id} /></Sec><Sec k="reports"><ChildReports c={c} /></Sec><Sec k="documents"><Docs c={c} /></Sec></>
}
function FamilyPart({ c, ed, full }: { c: Child; ed: Ed; full: boolean }) {
  const app = useApp(), office = app.isAdmin && app.can('team')
  return <div className="grid items-start gap-5 lg:grid-cols-2"><Contacts c={c} ed={ed} />
    <Card title="Consent" action={office && <Button sm v="ghost" icon={Pencil} to={`child-edit--${c.id}`}>Edit</Button>}><ul className="space-y-3">{([['Assessment and therapy', c.consent.care], ['Keeping records', c.consent.data], ['Photos and video', c.consent.photos]] as const).map(([t, v]) => <li key={t} className="flex items-center justify-between gap-3">{t}<Badge tone={v ? 'ok' : 'grey'}>{v ? 'Given' : 'Not given'}</Badge></li>)}</ul><p className="mt-4 text-[13px] text-soft">Recorded {fmt(c.consent.date)}, by {c.consent.by}</p></Card>
    {full ? <Card title="Background" action={<Button sm v="ghost" to={`child-history--${c.id}`}>Full history</Button>}><ul className="grid gap-3 sm:grid-cols-2"><Fact g="utensils" label="Daily living" value={c.dev.adaptive ?? 'Not recorded'} /><Fact g="school" label="Learning" value={c.dev.education ?? 'Not recorded'} /><Fact g="refresh-cw" label="Earlier therapy" value={c.dev.previous ?? 'None recorded'} /></ul></Card> : <Card title="Emergency details"><p className="flex items-center gap-2"><Phone size={16} className="text-bad" aria-hidden />Allergies: <b className="font-semibold">{c.allergies}</b></p></Card>}</div>
}

/* A parent asks to see */
export function ParentView({ id }: { id: string }) {
  const app = useApp(), c = app.db.children.find(x => x.id === id), [ok, setOk] = useState<boolean[]>([false, false, false]), [on, setOn] = useState(false), leave = () => { setOn(false); go(`child--${id}`) }
  if (!c || !app.can('records') || !app.can('contribute')) return <div className="grid h-full place-items-center p-4"><Card className="max-w-md"><Empty icon={Lock} title="This page is not available to you" text="A therapist who works with this child, or an administrator, can show it." action={<Button v="primary" to="home">Go back</Button>} /></Card></div>
  const missing = (Object.keys(WORDS) as (keyof typeof WORDS)[]).filter(k => !partOf(app.db.profileParts, id, k))
  if (!on) return <div className="h-full overflow-y-auto p-4 sm:p-8"><div className="mx-auto max-w-2xl space-y-5"><Button v="ghost" icon={ArrowLeft} onClick={back}>Back</Button><Card><div className="space-y-5"><div className="flex items-center gap-4"><Picture name="meet" size={72} /><div><h1 className="text-[22px] leading-tight font-semibold">Show {c.name.split(' ')[0]}’s page to a parent</h1><p className="mt-1 text-soft">The parent sees only this child. Staff notes, scores, other children and contacts are left out.</p></div></div>
    <div className="rounded-xl bg-canvas p-4"><p className="text-[13px] text-soft">Guardian on record</p><p className="text-base font-semibold">{c.guardian.name} <span className="font-normal text-soft">({c.guardian.relation.toLowerCase()})</span></p><p className="mt-1 text-[13px]">Someone else is asking? Do not open it. Ask the office first.</p></div>
    <fieldset><legend className="mb-1 font-semibold">Check before you turn the screen</legend>{[`This person is ${c.guardian.name}`, 'I know of no court order or safety worry that stops us sharing', 'I have read the page, and we are in a private place'].map((t, i) => <Check key={t} on={ok[i]} set={v => setOk(ok.map((x, j) => j === i ? v : x))}>{t}</Check>)}</fieldset>
    {missing.length > 0 && <Note tone="warn">Not written yet, so the parent will not see: {missing.map(k => WORDS[k].title).join('; ')}.</Note>}
    <Button v="primary" icon={Eye} disabled={!ok.every(Boolean)} onClick={() => { log('access', `Showed the parent view of ${c.name} to ${c.guardian.name}`, `child--${id}`); setOn(true) }}>Open parent view</Button></div></Card></div></div>
  return <ForParents c={c} leave={leave} />
}
function ForParents({ c, leave }: { c: Child; leave: () => void }) {
  const app = useApp(), L = useLook(), l = app.byChild.get(c.id) ?? [], gs = useMemo(() => app.db.goals.filter(g => g.childId === c.id), [app.db.goals, c.id]), act = gs.filter(g => g.status === 'active'), won = gs.filter(g => g.status === 'achieved'), [, a, b] = periods()[0], m = useMemo(() => moves(gs, l, a, b), [gs, l, a, b]), v = attendance(between(l, a, b)), name = c.name.split(' ')[0], top = useRef<HTMLHeadingElement>(null)
  useEffect(() => top.current?.focus(), [])
  const P = ({ k, title }: { k: keyof typeof WORDS; title?: string }) => { const p = partOf(app.db.profileParts, c.id, k); return p ? <Tile w={{ ...WORDS[k], title: title ?? WORDS[k].title }}><Lines items={p.items} w={WORDS[k]} /></Tile> : null }
  const team = app.db.assignments.filter(x => x.childId === c.id && x.active)
  return <div id="parent-view" className="h-full overflow-y-auto bg-white text-base"><div className="mx-auto max-w-4xl space-y-6 p-4 pb-16 sm:p-8">
    <header className="flex flex-wrap items-center gap-4"><Avatar name={c.name} src={c.photo} size={72} /><div className="min-w-0 flex-1"><h1 ref={top} tabIndex={-1} className="text-[28px] leading-tight font-semibold tracking-tight outline-none">{name}’s progress</h1><p className="text-soft">{age(c.dob)} years old · {fmt(TODAY)}</p></div><Button onClick={leave}>Close</Button></header>
    <section className="flex flex-wrap items-center gap-5 rounded-2xl bg-[#F1ECFF] p-5"><Picture name={won.length ? 'trophy' : 'climb'} size={92} /><p className="min-w-0 flex-1 basis-60 text-xl leading-snug font-semibold">{won.length ? `${name} has reached ${won.length} goal${won.length > 1 ? 's' : ''}` : `${name} is working on ${act.length} goal${act.length === 1 ? '' : 's'}`}{v.completed > 0 && ` and came to ${v.completed} session${v.completed > 1 ? 's' : ''} in the last 3 months`}.</p></section>
    <P k="likes" title={`${name} loves, and calms with`} /><P k="strengths" title={`${name} is good at`} />
    {won.length > 0 && <Tile w={{ title: 'Goals reached', g: 'flag', ink: '#8A5A00', bg: '#FBF7EC' }}><ul className="space-y-2">{won.map(g => <li key={g.id} className="flex items-center gap-3 rounded-xl bg-white p-3"><GoalIcon title={g.title} color="#8A5A00" size={40} /><span className="leading-snug"><b className="block font-semibold">{g.desc}</b><span className="text-sm text-soft">{fmt(g.closed)}</span></span></li>)}</ul></Tile>}
    {m.length > 0 && <section className="rounded-2xl border border-line p-5"><h2 className="text-lg font-semibold">What changed in 3 months</h2><p className="mb-4 text-sm text-soft">A longer bar means more tries work, or the child needs less help. “Pointing” and “Reminding” say how we help.</p><Moves list={m} plain /></section>}
    {act.length > 0 && <section className="rounded-2xl border border-line p-5"><h2 className="mb-4 text-lg font-semibold">What we are working on now</h2><ul className="space-y-6">{act.map(g => <li key={g.id}><GoalLine g={g} l={l} plain /></li>)}</ul></section>}
    <FamilyAttendance id={c.id} />
    <P k="needs" title={`${name} still needs help with`} /><P k="home" title="Try this at home" /><P k="family" title="What you told us matters" /><P k="next" />
    <section className="grid gap-4 sm:grid-cols-2"><div className="rounded-2xl bg-canvas p-5"><h2 className="font-semibold">Next review</h2><p className="mt-1 text-xl font-semibold">{fmt(c.reviewDue)}</p></div><div className="rounded-2xl bg-canvas p-5"><h2 className="font-semibold">Ask us anything</h2><ul className="mt-1">{team.map(x => <li key={x.id}>{L.th(x.therapistId)}, {L.cat(x.catId)?.name.toLowerCase()}</li>)}</ul></div></section></div></div>
}

/* For administrators: what each child of one therapist is working on */
export function ChildBoard({ ids }: { ids: string[] }) {
  const app = useApp(), L = useLook(), goals = useMemo(() => app.db.goals.filter(g => ids.includes(g.childId)), [app.db.goals, ids.join()]), seen = useSeen(goals) // eslint-disable-line
  const row = (g: Glyph, t: string, ink: string, l: Seen[], none: string) => <li className="flex gap-2.5"><span className="mt-0.5"><Ico g={g} size={16} color={ink} /></span><span className="min-w-0"><b className="font-semibold" style={{ color: ink }}>{t}: </b>{l.length ? l.map(x => x.g.title).join(', ') : <span className="text-soft">{none}</span>}</span></li>
  return <section><h2 className="text-base font-semibold">Each child at a glance</h2><p className="mb-3 text-[13px] text-soft">Every goal taken, what is going well and what needs help. All therapies are included.</p><ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{ids.map(i => { const c = L.child(i); if (!c) return null; const l = seen.filter(x => x.g.childId === i), is = (...t: string[]) => l.filter(x => t.includes(x.t)); return <li key={i} className="flex flex-col rounded-2xl border border-line bg-white p-4 shadow-card"><span className="flex items-center gap-3"><Avatar name={c.name} src={c.photo} size={42} /><span className="min-w-0 flex-1 leading-tight"><A to={`child--${i}`} className="font-semibold hover:text-brand hover:underline">{c.name}</A><span className="block text-[13px] text-soft">{l.length} goal{l.length === 1 ? '' : 's'} taken</span></span></span>
    <ul className="mt-3 flex-1 space-y-1.5">{row('flag', 'Achieved', '#8A5A00', is('Achieved'), 'none yet')}{row('trending-up', 'Going well', '#0F766E', is('Improving'), 'none now')}{row('hand-heart', 'Needs help', '#A8480A', is('Needs attention'), 'none now')}{row('equal', 'Steady', '#5144B5', is('Steady'), 'none')}</ul>
    <span className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-[13px]"><span className={c.reviewDue < TODAY ? 'font-semibold text-bad' : 'text-soft'}>{c.reviewDue < TODAY ? 'Review was due' : 'Review'} {fmtS(c.reviewDue)}</span><span className="flex gap-1">{app.can('contribute') && <Button sm v="ghost" icon={Eye} to={`parent-view--${i}`}>For parents</Button>}<Button sm v="soft" to={`child--${i}`}>Open</Button></span></span></li> })}</ul></section>
}
