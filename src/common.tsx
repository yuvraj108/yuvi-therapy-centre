// Pieces shared by several modules: lookups, tags, child header, scheduling dialog, file saving.
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { CalendarPlus, Eye, FilePlus2, Lock, MessageCircle, MessageCircleWarning, Pencil, Play, ShieldX, X } from 'lucide-react'
import { RequiredNote, Avatar, Badge, Button, Card, Chips, Dot, Empty, Field, Input, Modal, Note, Page, Select, cx, toast, type FilterGroup } from './ui/kit'
import { currentApp, get, log, newId, patch, put, useApp, type Perm } from './lib/store'
import { save } from './lib/export'
import { DAYS, NOW, TODAY, relDay, addDays, age, dow, fmt, fmtDay, mins, time12, toTime } from './lib/date'
import { LEVEL, conflictsFor } from './lib/logic'
import type { Child, Level, Session } from './lib/types'
import { A } from './router'
import { Peers } from './peers'

export const useLook = () => { const { db } = useApp(); return useMemo(() => {
  const m = <T extends { id: string }>(l: T[]) => new Map(l.map(x => [x.id, x])), th = m(db.therapists), ch = m(db.children), ca = m(db.categories), go_ = m(db.goals), tp = m(db.templates)
  return { th: (id: string) => th.get(id)?.name ?? 'Unassigned', therapist: (id: string) => th.get(id), child: (id: string) => ch.get(id), ch: (id: string) => ch.get(id)?.name ?? 'Child', cat: (id: string) => ca.get(id), goal: (id: string) => go_.get(id), tpl: (id: string) => tp.get(id) }
}, [db]) }
export function CatTag({ id, short }: { id: string; short?: boolean }) { const c = useLook().cat(id); return c ? <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><Dot color={c.color} />{short ? c.short : c.name}</span> : null }
export const CatTags = ({ ids }: { ids: string[] }) => <span className="flex flex-wrap gap-x-3 gap-y-0.5 max-md:justify-end">{ids.map(i => <CatTag key={i} id={i} short />)}</span>

/** The choices most lists share: therapy, therapist and support level. */
export function useGroups(o: { who?: boolean; cats?: string[] } = {}) {
  const app = useApp(); return [
    { key: 'cat', label: 'Therapy', options: app.db.categories.filter(c => o.cats ? o.cats.includes(c.id) : c.active || app.db.assignments.some(a => a.catId === c.id)).map(c => [c.id, c.name] as [string, string]) },
    ...(app.can('records') ? [{ key: 'lv', label: 'Support level', options: [['high', LEVEL.high], ['medium', LEVEL.medium], ['mild', LEVEL.mild], ['none', 'Not set']] as [string, string][] }] : []),
    ...(o.who ? [{ key: 'th', label: 'Therapist', options: app.db.therapists.map(t => [t.id, t.name] as [string, string]) }] : [])] satisfies FilterGroup[]
}
export const levelOf = (c?: Child) => c?.level?.v ?? 'none'
const BARS: Record<Level, number> = { mild: 1, medium: 2, high: 3 }
/** The level in words, with one to three bars. Words carry the meaning; the bars only make it quick to scan. */
export const LevelTag = ({ v }: { v?: Level }) => v ? <span className="inline-flex items-center gap-1.5 text-[13px] font-medium whitespace-nowrap"><span aria-hidden className="flex items-end gap-0.5">{[1, 2, 3].map(i => <span key={i} className="w-1 rounded-sm" style={{ height: 4 + i * 3, background: i <= BARS[v] ? '#6356C7' : '#CBD5E1' }} />)}</span>{LEVEL[v]}</span> : <span className="text-[13px] text-soft">Level not set</span>
/** Therapists who work with the child, and the administrator or program manager, choose the level. */
export const maySetLevel = (app: ReturnType<typeof useApp>, id: string) => app.can('records') && (app.can('lead') || app.can('assess') && app.db.assignments.some(a => a.childId === id && a.active && a.therapistId === app.user.therapistId))
export function LevelModal({ c, onClose }: { c: Child; onClose: () => void }) {
  const app = useApp(), [v, set] = useState<string>(c.level?.v ?? ''), save = () => { if (v && v !== c.level?.v) { patch('children', c.id, { level: { v: v as Level, by: app.user.name, at: `${TODAY}T${NOW}`, old: c.level ? [{ v: c.level.v, by: c.level.by, at: c.level.at }, ...c.level.old] : [] } }); log('record change', `Set ${c.name} to ${LEVEL[v as Level].toLowerCase()}`, `child--${c.id}`); toast(`${c.name.split(' ')[0]}: ${LEVEL[v as Level].toLowerCase()}`) } onClose() }
  return <Modal title={`Support level for ${c.name.split(' ')[0]}`} onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button v="primary" disabled={!v} onClick={save}>Save</Button></>}><div className="space-y-4"><p>How much help does this child need in most activities?</p><div role="radiogroup" aria-label="Support level" className="grid gap-2">{([['mild', 'Needs a little help, or a reminder now and then'], ['medium', 'Needs help in several activities'], ['high', 'Needs an adult close by for most activities']] as const).map(([k, h]) => <button key={k} type="button" role="radio" aria-checked={v === k} onClick={() => set(k)} className={cx('min-h-14 rounded-xl border-2 px-4 py-2.5 text-left', v === k ? 'border-brand bg-peri/15' : 'border-border-input hover:bg-canvas')}><LevelTag v={k} /><span className="block text-[13px] text-soft">{h}</span></button>)}</div><Note>This is your own judgement, used to sort and plan. It is not a diagnosis, and parents do not see it.</Note>{c.level && <p className="text-[13px] text-soft">Now: {LEVEL[c.level.v].toLowerCase()}, set by {c.level.by} on {fmt(c.level.at.slice(0, 10))}.{c.level.old[0] && ` Before: ${LEVEL[c.level.old[0].v].toLowerCase()}, ${c.level.old[0].by}, ${fmt(c.level.old[0].at.slice(0, 10))}.`}</p>}</div></Modal>
}
/** Shown next to a child’s name everywhere while an important message about them is open. */
export function Flag({ id }: { id: string }) {
  const app = useApp(), l = app.flags.get(id); if (!l) return null
  return <A to={`messages--${id}`} onClick={e => e.stopPropagation()} title={l.map(m => m.text).join('\n')} aria-label={`Important message about ${app.db.children.find(c => c.id === id)?.name}`} className="relative inline-grid size-8 shrink-0 place-items-center rounded-full bg-red-50 text-bad hover:bg-red-100"><MessageCircleWarning size={17} aria-hidden />{l.length > 1 && <span className="num absolute -top-1 -right-1 min-w-4 rounded-full bg-bad px-1 text-center text-xs leading-4 text-white">{l.length}</span>}</A>
}
/** The open important messages about one child, in full, at the top of the child’s page. */
export function FlagNotes({ id }: { id: string }) {
  const app = useApp(), l = app.flags.get(id); if (!l) return null
  return <div className="space-y-2">{l.map(m => <Note key={m.id} tone="bad" icon={MessageCircleWarning} action={<Button sm to={`messages--${id}`}>Open chat</Button>}><b className="font-semibold">{m.text}</b><span className="block text-soft">{app.people.find(u => u.id === m.by)?.name ?? 'A colleague'}, {relDay(m.at.slice(0, 10)).toLowerCase()} {time12(m.at.slice(11))}</span></Note>)}</div>
}
export async function saveAs(name: string, make: () => Blob, what: string, ref?: string) {
  if (!currentApp()?.can('download')) return toast('Downloads are turned off for your account.', 'bad')
  let b: Blob; try { b = make() } catch (e) { console.error(e); return toast(`${name} could not be created. Nothing was saved.`, 'bad') }
  if (await save(name, b)) { log('export', `Downloaded ${what}`, ref); toast(`${name} is ready`) } else toast('The download was declined or is not available here.', 'bad')
}
export const Denied = ({ text }: { text?: string }) => <Page title="No access"><Card><Empty icon={ShieldX} title="You do not have access to this page" text={text ?? 'Your centre administrator controls access. Ask them if you need it.'} action={<Button to="home">Go to my dashboard</Button>} /></Card></Page>
export const Missing = ({ what }: { what: string }) => <Page title={`${what} not found`}><Card><Empty title={`This ${what.toLowerCase()} is not available`} text="It may belong to another centre, be assigned to someone else, or have been removed." action={<Button to="home">Go to my dashboard</Button>} /></Card></Page>
export const Need = ({ p, children }: { p: Perm; children: ReactNode }) => useApp().can(p) ? <>{children}</> : <Denied />

/* Child header and tabs, shared by every page about one child */
export const childCrumbs = (c: Child, last?: string): [string, string?][] => { const a = currentApp()!; return [[a.isAdmin ? 'Children' : 'My children', a.isAdmin ? 'children' : 'my-children'], [c.name, last ? `child--${c.id}` : undefined], ...(last ? [[last] as [string]] : [])] }
export function ChildHead({ c }: { c: Child }) {
  const app = useApp(), team = app.db.assignments.filter(a => a.childId === c.id && a.active), next = app.mine.find(s => s.childId === c.id && s.status === 'scheduled' && s.date === TODAY && app.user.therapistId), [sch, setSch] = useState(false), [lev, setLev] = useState(false)
  return <><FlagNotes id={c.id} /><Card pad={false} className="overflow-hidden">
    <div className="flex flex-wrap items-center gap-4 bg-lavender/18 p-5"><Avatar name={c.name} src={c.photo} size={80} />
      <div className="min-w-0 flex-1 basis-64"><div className="flex flex-wrap items-center gap-2"><h1 className="text-[22px] leading-tight font-semibold tracking-tight">{c.name}</h1><Badge>{c.status}</Badge></div><div className="mt-0.5 text-soft">{c.id} · {age(c.dob)} years · Enrolled {fmt(c.enrolled)}</div>{app.can('records') && <div className="mt-1 flex items-center gap-1"><LevelTag v={c.level?.v} />{maySetLevel(app, c.id) && <button type="button" onClick={() => setLev(true)} className="min-h-8 rounded-lg px-2 text-[13px] font-medium text-brand hover:underline">{c.level ? 'Change' : 'Set'}<span className="sr-only"> support level</span></button>}</div>}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5"><Peers id={c.id} names />{!team.length && <span className="text-soft">No therapist assigned</span>}<A to={`child-team--${c.id}`} className="font-medium text-brand hover:underline">{app.isAdmin && app.can('team') ? 'Change care team' : 'Care team'}</A></div></div>
      <div className="flex flex-wrap gap-2">{next ? <Button v="primary" icon={Play} to={`session--${next.id}`}>Start {time12(next.start)} session</Button> : c.status === 'active' && (!app.isAdmin || app.can('schedule')) && <Button v="primary" icon={CalendarPlus} onClick={() => setSch(true)}>Schedule</Button>}{app.can('records') && app.can('contribute') && <Button icon={Eye} to={`parent-view--${c.id}`}>Show to parents</Button>}{app.can('records') && <Button icon={MessageCircle} to={`messages--${c.id}`}>Chat</Button>}{app.can('contribute') && <Button icon={FilePlus2} to={`report-new--${c.id}`}>Report</Button>}{app.isAdmin && app.can('team') && <Button icon={Pencil} to={`child-edit--${c.id}`}>Edit</Button>}</div>
    </div>
    {sch && <ScheduleModal init={{ childId: c.id }} onClose={() => setSch(false)} />}{lev && <LevelModal c={c} onClose={() => setLev(false)} />}
  </Card></>
}

/* Scheduling with conflict checks before saving.
   Office staff with calendar access can book anyone, several people at once, and overlap on purpose with a reason.
   Therapists book their own children and cannot overlap. */
type Init = Partial<Pick<Session, 'childId' | 'therapistId' | 'catId' | 'date' | 'start' | 'dur'>>
export const OVERLAPS = ['Group session', 'Two therapists together', 'Covering for someone', 'Short overlap is fine', 'Other']
const Picked = ({ ids, name, drop }: { ids: string[]; name: (id: string) => string; drop: (id: string) => void }) => ids.length ? <span className="mt-2 flex flex-wrap gap-1.5">{ids.map(i => <span key={i} className="inline-flex min-h-8 items-center gap-1 rounded-full bg-peri/22 pl-3 text-[13px] font-medium">{name(i)}<button type="button" aria-label={`Take out ${name(i)}`} onClick={() => drop(i)} className="grid size-8 place-items-center rounded-full hover:bg-peri/40"><X size={13} aria-hidden /></button></span>)}</span> : null
export function ScheduleModal({ init = {}, edit, to, onClose }: { init?: Init; edit?: Session; /** A new day and time to start from, for a move. */ to?: { date: string; start: string }; onClose: () => void }) {
  const app = useApp(), { db, settings: st, user } = app, L = useLook(), from = edit ?? init, boss = app.isAdmin && app.can('schedule'), canTeam = app.can('team')
  const kids = db.children.filter(c => c.status === 'active' && (boss || db.assignments.some(a => a.childId === c.id && a.active && a.therapistId === user.therapistId)))
  const [kidIds, setKids] = useState<string[]>(from.childId ? [from.childId] : []), team = db.assignments.filter(a => a.active && kidIds.includes(a.childId) && (boss || a.therapistId === user.therapistId))
  const first = team.find(a => a.therapistId === from.therapistId && a.catId === from.catId) ?? team.find(a => a.primary) ?? team[0]
  const [cat0, setCat] = useState(from.catId ?? ''), cat = cat0 || (init.therapistId && L.therapist(init.therapistId)?.catIds[0]) || first?.catId || db.categories.find(c => c.active)?.id || ''
  const [ths0, setThs] = useState<string[] | null>(from.therapistId ? [from.therapistId] : null), auto = team.find(a => a.catId === cat)?.therapistId, ths = boss ? ths0 ?? (auto ? [auto] : []) : user.therapistId ? [user.therapistId] : []
  const [date, setDate] = useState(to?.date ?? from.date ?? addDays(TODAY, 1)), [start, setStart] = useState(to?.start ?? from.start ?? '10:00'), [dur, setDur] = useState(from.dur ?? st.duration), [rep, setRep] = useState(1), [days, setDays] = useState<string[]>([]), [tried, setTried] = useState(false), [ok, setOk] = useState(edit?.overlap ?? ''), [join, setJoin] = useState('team'), [later, setLater] = useState('one'), [why, setWhy] = useState('')
  const times: string[] = []; for (let m = boss ? 6 * 60 : mins(st.open); m + dur <= (boss ? 21 * 60 : mins(st.close)); m += 15) times.push(toTime(m))
  // Every chosen weekday, for every chosen week. The first date always counts.
  const dates = [...new Set(Array.from({ length: rep }, (_, i) => [addDays(date, i * 7), ...days.filter(d => +d !== dow(date)).map(d => addDays(date, i * 7 + (+d - dow(date) + 7) % 7))]).flat())].sort()
  const hol = (d: string) => st.holidays.find(h => h.date === d)?.name ?? (st.workDays.includes(dow(d)) ? null : `Closed on ${DAYS[dow(d)]}`)
  // Conflicts look at the whole centre, including children this therapist cannot open.
  const all = get().db.sessions.filter(s => s.centreId === st.id), written = !!edit && edit.doc !== 'none', settled = !!edit && edit.status !== 'scheduled'
  const series = edit && !settled ? all.filter(s => s.id !== edit.id && s.status === 'scheduled' && s.childId === edit.childId && s.therapistId === edit.therapistId && s.catId === edit.catId && s.start === edit.start && dow(s.date) === dow(edit.date) && s.date > edit.date) : [], targets = edit ? [edit, ...(later === 'all' ? series : [])] : [], shift = edit ? Math.round((Date.parse(date) - Date.parse(edit.date)) / 864e5) : 0
  const slots = edit ? targets.map(s => ({ id: s.id, date: addDays(s.date, shift), childId: s.childId, therapistId: ths[0] ?? '' })) : dates.flatMap(d => kidIds.flatMap(childId => ths.map(therapistId => ({ id: undefined, date: d, childId, therapistId }))))
  const clash = [...new Map(slots.flatMap(x => conflictsFor(all, { ...x, start, dur }).filter(s => !targets.some(t => t.id === s.id))).map(s => [s.id, s])).values()], self = !edit && (kidIds.length > 1 || ths.length > 1), selfWhy = kidIds.length > 1 ? 'Group session' : 'Two therapists together'
  const pairs = kidIds.flatMap(childId => ths.map(therapistId => ({ childId, therapistId }))), fresh = boss ? pairs.filter(x => !db.assignments.some(a => a.active && a.childId === x.childId && a.therapistId === x.therapistId && a.catId === cat)) : []
  const wrong = ths.filter(t => !L.therapist(t)?.catIds.includes(cat)), offs = ths.filter(t => dates.some(d => L.therapist(t)?.offDay === dow(d))), brk = mins(start) < mins(st.breakAt) + 60 && mins(st.breakAt) < mins(start) + dur, closed = dates.map(hol).filter(Boolean)[0], past = date < TODAY, outside = mins(start) < mins(st.open) || mins(start) + dur > mins(st.close)
  const eChild = !kidIds.length && 'Choose a child', eTh = !ths.length ? 'Choose a therapist' : !boss && !team.length ? 'Assign a therapist to this child first' : fresh.length > 0 && !canTeam && !written && `${L.th(fresh[0].therapistId)} is not on this child’s team. Ask an administrator or program manager to add them.`, eDate = !boss && (past ? 'Choose today or a later date' : closed || false), eClash = clash.length > 0 && (boss ? !ok && 'Choose a reason to book anyway' : 'This time is taken'), dup = slots.some(x => all.some(s => s.id !== x.id && !targets.some(t => t.id === s.id) && ['scheduled', 'in progress', 'completed'].includes(s.status) && s.childId === x.childId && s.therapistId === x.therapistId && s.date === x.date && s.start === start)), eWhy = settled && !why.trim() && 'Say why this record is changing'
  const bad = !!(eChild || eTh || eDate || eClash || eWhy || dup)
  const submit = () => {
    setTried(true); if (bad) return
    const overlap = clash.length ? ok : self ? selfWhy : undefined
    for (const x of fresh) { const a = { id: newId('A'), centreId: st.id, childId: x.childId, therapistId: x.therapistId, catId: cat, since: TODAY }; if (join === 'team') { put('assignments', { ...a, primary: !db.assignments.some(y => y.childId === x.childId && y.active), active: true }); log('access', `Added ${L.th(x.therapistId)} to ${L.ch(x.childId)}’s team while booking`, `child-team--${x.childId}`) } else { const end = slots.map(s => s.date).sort().at(-1)!; put('assignments', { ...a, primary: false, active: false, until: end, readUntil: end < TODAY ? TODAY : end, handover: 'Cover only' }); log('access', `${L.th(x.therapistId)} covers ${L.ch(x.childId)} until ${fmt(end)}`, `child-team--${x.childId}`) } }
    if (edit && settled) { patch('sessions', edit.id, { date, start, dur, therapistId: ths[0], catId: cat, overlap }); log('record change', `Corrected ${L.ch(edit.childId)}’s session of ${fmt(edit.date)}: ${why.trim()}`, `session--${edit.id}`); toast('Session corrected') }
    else if (edit && (shift || edit.start !== start)) {
      const moved = targets.map((s, i) => ({ s, n: { ...s, id: newId('S') + i, date: addDays(s.date, shift), start, dur, therapistId: ths[0], catId: cat, overlap, status: 'scheduled' as const, reason: undefined } }))
      put('sessions', ...moved.map(m => m.n), ...moved.map(({ s, n }) => ({ ...s, status: 'rescheduled' as const, movedTo: n.id, reason: `Moved to ${fmt(n.date)}, ${time12(start)}` })))
      log('record change', `Moved ${moved.length > 1 ? moved.length + ' sessions' : 'a session'} for ${L.ch(edit.childId)} from ${fmt(edit.date)} to ${fmt(date)}${overlap ? ` (overlap: ${overlap.toLowerCase()})` : ''}`, `session--${moved[0].n.id}`); toast(`Moved to ${fmtDay(date)}, ${time12(start)}`)
    } else if (edit) { put('sessions', ...targets.map(s => ({ ...s, dur, therapistId: ths[0], catId: cat, overlap }))); log('record change', `Edited ${targets.length > 1 ? targets.length + ' sessions' : 'session'} for ${L.ch(edit.childId)}${ths[0] !== edit.therapistId ? `, now with ${L.th(ths[0])}` : ''}`, `session--${edit.id}`); toast(targets.length > 1 ? `${targets.length} sessions updated` : 'Session updated') }
    else { put('sessions', ...slots.map((x, i) => ({ id: newId('S') + i, centreId: st.id, childId: x.childId, therapistId: x.therapistId, catId: cat, date: x.date, start, dur, status: 'scheduled' as const, doc: 'none' as const, plan: [], soap: { s: '', o: '', a: '', p: '' }, response: '', prompts: '', extra: {}, activities: [], attachments: [], version: 1, versions: [], overlap }))); for (const k of kidIds) log('record change', `Scheduled ${slots.length / kidIds.length > 1 ? slots.length / kidIds.length + ' sessions' : 'a session'} for ${L.ch(k)}${overlap ? ` (overlap: ${overlap.toLowerCase()})` : ''}`, `child--${k}--sessions`); toast(slots.length > 1 ? `${slots.length} sessions scheduled` : `Scheduled for ${fmtDay(date)}, ${time12(start)}`) }
    onClose()
  }
  const offer = db.therapists.filter(t => t.status !== 'inactive'), byFit = [...offer.filter(t => t.catIds.includes(cat)), ...offer.filter(t => !t.catIds.includes(cat))].map(t => [t.id, `${t.name}${t.catIds.includes(cat) ? '' : `, ${L.cat(t.catIds[0])?.short}`}`] as [string, string])
  return <Modal wide={boss} title={settled ? 'Correct session details' : edit ? 'Edit or move session' : 'Schedule session'} onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button v="primary" onClick={submit} disabled={tried && bad}>{edit ? 'Save changes' : clash.length && boss ? 'Book anyway' : slots.length > 1 ? `Schedule ${slots.length} sessions` : 'Schedule'}</Button></>}>
    <div className="grid gap-4 sm:grid-cols-2">
      <RequiredNote className="sm:col-span-2" />
      <Field label={boss && !edit ? 'Children' : 'Child'} req error={tried && eChild} hint={boss && !edit && kidIds.length === 1 ? 'Add more children for a group session' : undefined}>{edit ? <Input disabled value={L.ch(edit.childId)} /> : <span className="block"><Select aria-label="Child" blank={kidIds.length ? boss ? 'Add another child' : 'Change child' : 'Choose a child'} value="" onChange={e => e.target.value && (setKids(boss ? [...kidIds, e.target.value] : [e.target.value]), setCat(cat0))} options={kids.filter(c => !kidIds.includes(c.id)).map(c => [c.id, `${c.name} (${c.id})`])} /><Picked ids={kidIds} name={L.ch} drop={i => setKids(kidIds.filter(x => x !== i))} /></span>}</Field>
      <Field label="Therapy"><Select aria-label="Therapy" disabled={written} value={cat} onChange={e => { setCat(e.target.value); if (!edit && !init.therapistId) setThs(null) }} options={db.categories.filter(c => boss ? c.active || c.id === cat : team.some(a => a.catId === c.id) || c.id === cat).map(c => [c.id, c.name])} /></Field>
      {boss && <Field label={edit ? 'Therapist' : 'Therapists'} req className="sm:col-span-2" error={(tried || fresh.length > 0) && eTh} hint={written ? 'Locked, because this therapist wrote the notes' : undefined}>{edit ? <Select aria-label="Therapist" disabled={written} value={ths[0] ?? ''} onChange={e => setThs([e.target.value])} options={byFit} /> : <span className="block"><Select aria-label="Therapist" blank={ths.length ? 'Add another therapist' : 'Choose a therapist'} value="" onChange={e => e.target.value && setThs([...ths, e.target.value])} options={byFit.filter(o => !ths.includes(o[0]))} /><Picked ids={ths} name={L.th} drop={i => setThs(ths.filter(x => x !== i))} /></span>}</Field>}
      <Field label="Date" req error={eDate}><Input aria-label="Date" type="date" value={date} onChange={e => e.target.value && setDate(e.target.value)} /></Field>
      <Field label="Start time"><Select aria-label="Start time" value={start} onChange={e => setStart(e.target.value)} options={[...new Set([start, ...times])].sort().map(t => [t, time12(t)])} /></Field>
      <Field label="Duration"><Select aria-label="Duration" value={String(dur)} onChange={e => setDur(+e.target.value)} options={[...new Set([dur, 30, 45, 60, 90, 120])].sort((x, y) => x - y).map(d => [String(d), `${d} minutes`])} /></Field>
      {!edit && <Field label="Repeat"><Select aria-label="Repeat" value={String(rep)} onChange={e => setRep(+e.target.value)} options={[...new Set([1, 2, 4, 8, 12, st.recurringWeeks])].sort((x, y) => x - y).map(n => [String(n), n === 1 ? 'This week only' : `Weekly, ${n} weeks`])} /></Field>}
      {boss && !edit && <Field label="Also on these days" className="sm:col-span-2"><Chips multi label="Also on these days" options={[1, 2, 3, 4, 5, 6, 0].filter(d => d !== dow(date)).map(d => [String(d), DAYS[d]])} value={days} set={setDays} /></Field>}
      {series.length > 0 && <Field label="Change" className="sm:col-span-2"><Chips label="Change" options={[['one', 'Only this session'], ['all', `This and ${series.length} later one${series.length > 1 ? 's' : ''}`]]} value={[later]} set={v => setLater(v[0])} /></Field>}
      {settled && <Field label="Reason for the change" req className="sm:col-span-2" error={tried && eWhy}><Input aria-label="Reason for the change" value={why} onChange={e => setWhy(e.target.value)} /></Field>}
      {fresh.length > 0 && canTeam && !written && <div className="rounded-xl border border-line p-3 sm:col-span-2"><p className="mb-2">{[...new Set(fresh.map(x => L.th(x.therapistId)))].join(' and ')} {new Set(fresh.map(x => x.therapistId)).size > 1 ? 'are' : 'is'} not on the {L.cat(cat)?.name.toLowerCase()} team for {[...new Set(fresh.map(x => L.ch(x.childId)))].join(', ')}.</p><Chips label="Access" options={[['team', 'Add to the care team'], ['cover', 'Cover only, access ends after the last session']]} value={[join]} set={v => setJoin(v[0])} /></div>}
    </div>
    <div className="mt-4 space-y-2">{dup && <Note tone="bad">This exact session is already booked: same child, therapist and time.</Note>}{clash.slice(0, 5).map(s => <Note key={s.id} tone={boss ? 'warn' : 'bad'}>{kidIds.includes(s.childId) ? L.ch(s.childId) : L.th(s.therapistId)} is already booked on {fmtDay(s.date)} at {time12(s.start)}{boss && (kidIds.includes(s.childId) ? `, with ${L.th(s.therapistId)}` : `, with ${L.ch(s.childId)}`)}.</Note>)}{clash.length > 5 && <p className="text-[13px] text-soft">And {clash.length - 5} more.</p>}
      {boss && clash.length > 0 && <Field label="Overlap on purpose? Choose the reason" req error={tried && eClash}><Chips label="Reason for the overlap" options={OVERLAPS} value={[ok]} set={v => setOk(v[0])} /></Field>}
      {wrong.map(t => <Note key={t} tone="warn">{L.th(t)} does not offer {L.cat(cat)?.name.toLowerCase()}. Check that they are qualified for it.</Note>)}
      {[offs.length > 0 && `${offs.map(L.th).join(', ')} is usually off on one of these days.`, boss && closed && `${closed}. The centre is closed that day.`, boss && past && !settled && 'This date has passed. Record attendance after you save.', boss && outside && 'This is outside opening hours.', brk && 'This overlaps the centre’s lunch break.'].filter(Boolean).map(t => <Note key={String(t)} tone="warn">{t}</Note>)}
      {self && !clash.length && <Note tone="info">{kidIds.length > 1 ? `${kidIds.length} children together.` : ''} {ths.length > 1 ? `${ths.length} therapists together.` : ''} Each child gets their own record with each therapist.</Note>}
      {!clash.length && !self && !eChild && !eTh && !eDate && !offs.length && !brk && !closed && !past && !outside && <Note tone="ok">No conflicts for this time.</Note>}</div>
  </Modal>
}
export const Secure = ({ children }: { children: ReactNode }) => <p className="flex items-center gap-1.5 text-[13px] text-soft"><Lock size={13} aria-hidden />{children}</p>
/** Records a view in the audit log once per visit. */
export function useViewed(text: string, ref: string) { useEffect(() => { log('document', text, ref) }, [ref]) } // eslint-disable-line
export const Legend = ({ ids }: { ids: string[] }) => <div className={cx('flex flex-wrap gap-x-4 gap-y-1 text-[13px]')}>{ids.map(i => <CatTag key={i} id={i} />)}</div>
