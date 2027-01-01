// Moving children between therapists: add, share, hand over or remove, for one child or many.
import { useState } from 'react'
import { ArrowRight, Undo2 } from 'lucide-react'
import { RequiredNote, Area, Button, Check, Chips, Field, Modal, Note, SearchBox, Select, toast } from './ui/kit'
import { get, log, newId, patch, put, set, useApp } from './lib/store'
import { TODAY, addDays, fmt, time12 } from './lib/date'
import { conflictsFor, needsNotes } from './lib/logic'
import { weekLoad } from './pages/admin'
import { CatTag, useLook } from './common'

/** Puts a therapist on a child's team. Safe to call twice. */
export function joinTeam(childId: string, therapistId: string, catId: string, primary = false) {
  const { db } = get(), c = db.children.find(x => x.id === childId)!, act = db.assignments.filter(a => a.childId === childId && a.active)
  if (!act.some(a => a.therapistId === therapistId && a.catId === catId)) put('assignments', { id: newId('A'), centreId: c.centreId, childId, therapistId, catId, primary: primary || !act.length, since: TODAY, active: true })
  if (!c.catIds.includes(catId)) patch('children', childId, { catIds: [...c.catIds, catId] })
  for (const a of get().db.assessments.filter(a => a.childId === childId && a.catId === catId && !a.therapistId)) patch('assessments', a.id, { therapistId })
}
const undoable = () => { const { assignments, sessions, goals, assessments, children } = get().db; return (what: string) => { set({ db: { ...get().db, assignments, sessions, goals, assessments, children } }); log('access', `Undid: ${what}`); toast('Change undone', 'info') } }

/** `ids` are assignment ids to start with. `from` lists every child of that therapist. */
export function MoveChildren({ ids, from, start = 'move', single, onClose }: { ids: string[]; from: string; start?: 'move' | 'share' | 'remove'; /** Only these children, with no list to pick from. */ single?: boolean; onClose: () => void }) {
  const app = useApp(), { db } = app, L = useLook(), mine = db.assignments.filter(a => a.active && a.therapistId === from), one = !!single
  const [sel, setSel] = useState(ids), [act, setAct] = useState<string>(start), [to, setTo] = useState(''), [ses, setSes] = useState('give'), pick = mine.filter(a => sel.includes(a.id)), cats = [...new Set(pick.map(a => a.catId))]
  const owned = (a: typeof mine[number], s: { childId: string; therapistId: string; catId: string }) => s.childId === a.childId && s.therapistId === from && s.catId === a.catId
  const up = db.sessions.filter(s => s.status === 'scheduled' && s.date >= TODAY && pick.some(a => owned(a, s))), notes = db.sessions.filter(s => pick.some(a => owned(a, s)) && (needsNotes(s) || s.status === 'in progress'))
  const [keep, setKeep] = useState(''), days = keep || (notes.length ? '7' : '0'), [text, setText] = useState(''), [tried, setT] = useState(false)
  const clash = act === 'move' && ses === 'give' && to ? up.filter(s => conflictsFor(db.sessions, { ...s, therapistId: to }).some(x => x.childId !== s.childId || x.therapistId === to)) : []
  const th = db.therapists.filter(t => t.id !== from && t.status !== 'inactive').map(t => { const w = weekLoad(t, db.sessions), fit = cats.every(c => t.catIds.includes(c)); return { t, fit, label: `${t.name}, ${fit ? '' : L.cat(t.catIds[0])?.short + ' only, '}${w.n} of ${t.capacity} sessions this week` } }).sort((a, b) => +b.fit - +a.fit), chosen = th.find(x => x.t.id === to), need = act !== 'remove' && !to, names = pick.map(a => L.ch(a.childId))
  const save = () => {
    setT(true); if (!pick.length || need) return
    const undo = undoable(), readUntil = days === '0' ? undefined : addDays(TODAY, +days), who = names.length > 3 ? `${names.length} children` : names.join(', ')
    for (const a of pick) {
      if (act !== 'remove') joinTeam(a.childId, to, a.catId)
      if (act === 'share') { log('access', `${L.th(to)} now also works with ${L.ch(a.childId)}`, `child-team--${a.childId}`); continue }
      patch('assignments', a.id, { active: false, until: TODAY, primary: false, readUntil, handover: text.trim() || undefined })
      const heir = get().db.assignments.find(x => x.childId === a.childId && x.active && (act === 'move' ? x.therapistId === to && x.catId === a.catId : true)); if (a.primary && heir) patch('assignments', heir.id, { primary: true })
      const list = get().db.sessions.filter(s => s.status === 'scheduled' && s.date >= TODAY && owned(a, s)); if (list.length) put('sessions', ...list.map(s => act === 'move' && ses === 'give' ? { ...s, therapistId: to } : { ...s, status: 'cancelled' as const, reason: 'Change of therapist' }))
      if (act === 'move') {
        const g = get().db.goals.filter(x => x.childId === a.childId && x.therapistId === from && x.catId === a.catId && (x.status === 'active' || x.status === 'paused')); if (g.length) put('goals', ...g.map(x => ({ ...x, therapistId: to, history: [...x.history, { date: TODAY, by: app.user.name, text: `Handed from ${L.th(from)} to ${L.th(to)}` }] })))
        const e = get().db.assessments.filter(x => x.childId === a.childId && x.therapistId === from && x.catId === a.catId && x.status !== 'completed'); if (e.length) put('assessments', ...e.map(x => ({ ...x, therapistId: to })))
      }
      log('access', act === 'move' ? `Moved ${L.ch(a.childId)} from ${L.th(from)} to ${L.th(to)}${list.length ? `, ${list.length} upcoming session${list.length > 1 ? 's' : ''} ${ses === 'give' ? 'moved too' : 'cancelled'}` : ''}` : `Removed ${L.th(from)} from ${L.ch(a.childId)}`, `child-team--${a.childId}`)
    }
    const what = act === 'move' ? `${who} moved to ${L.th(to)}` : act === 'share' ? `${who} shared with ${L.th(to)}` : `${L.th(from)} removed from ${who}`
    toast(what, 'ok', ['Undo', () => undo(what)]); onClose()
  }
  const [q, setQ] = useState('')
  return <Modal wide title={`Change therapist: ${L.th(from)}`} onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button v={act === 'remove' ? 'danger' : 'primary'} icon={act === 'remove' ? undefined : ArrowRight} onClick={save}>{act === 'move' ? 'Move' : act === 'share' ? 'Share' : 'Remove'}{pick.length > 1 ? ` ${pick.length} children` : ''}</Button></>}><div className="space-y-5">
    {one ? <p className="font-medium">{names.join(', ')} <span className="font-normal text-soft">for {cats.map(c => L.cat(c)?.name.toLowerCase()).join(', ')}</span></p> : <Field label={`Children (${pick.length} chosen)`} error={tried && !pick.length && 'Choose at least one child'}><div className="rounded-xl border border-line"><div className="flex items-center justify-between gap-2 border-b border-line p-2"><SearchBox value={q} set={setQ} placeholder="Search child" className="flex-1" /><Button sm onClick={() => setSel(sel.length === mine.length ? [] : mine.map(a => a.id))}>{sel.length === mine.length ? 'Clear' : 'Choose all'}</Button></div><div className="max-h-48 overflow-y-auto px-3">{mine.filter(a => L.ch(a.childId).toLowerCase().includes(q.toLowerCase())).map(a => <Check key={a.id} on={sel.includes(a.id)} set={v => setSel(v ? [...sel, a.id] : sel.filter(x => x !== a.id))}><span className="flex flex-wrap gap-x-3">{L.ch(a.childId)}<CatTag id={a.catId} short /></span></Check>)}</div></div></Field>}
    <Field label="What should happen?"><Chips label="What should happen?" options={[['move', 'Move to another therapist'], ['share', 'Keep both therapists'], ['remove', 'Remove only']]} value={[act]} set={v => setAct(v[0])} /></Field>
    {act !== 'remove' && <RequiredNote />}{act !== 'remove' && <Field label={act === 'move' ? 'New therapist' : 'Second therapist'} req error={tried && need && 'Choose a therapist'}><Select aria-label={act === 'move' ? 'New therapist' : 'Second therapist'} blank="Choose" value={to} onChange={e => setTo(e.target.value)} options={th.map(x => [x.t.id, x.label])} /></Field>}
    {chosen && !chosen.fit && <Note tone="warn">{chosen.t.name} does not offer {cats.map(c => L.cat(c)?.name.toLowerCase()).join(' or ')}. Check that they are qualified for it.</Note>}
    {act === 'move' && up.length > 0 && <Field label={`${up.length} upcoming session${up.length > 1 ? 's' : ''}`}><Chips label="Upcoming sessions" options={[['give', 'Give to the new therapist'], ['cancel', 'Cancel them']]} value={[ses]} set={v => setSes(v[0])} /></Field>}
    {act === 'remove' && <Note tone="warn">{up.length ? `${up.length} upcoming session${up.length > 1 ? 's' : ''} will be cancelled. ` : ''}The child stays registered and no record is deleted.{pick.some(a => !db.assignments.some(x => x.active && x.childId === a.childId && x.id !== a.id)) ? ' At least one child will have no therapist.' : ''}</Note>}
    {clash.length > 0 && <Note tone="warn">{clash.length} of these overlap with {L.th(to)}’s other sessions, first on {fmt(clash[0].date)} at {time12(clash[0].start)}. They will move and show as conflicts in the calendar until you change the time.</Note>}
    {act !== 'share' && <Field label={`How long can ${L.th(from)} still open the record?`} hint={notes.length ? `${notes.length} session${notes.length > 1 ? 's' : ''} still need${notes.length > 1 ? '' : 's'} notes from ${L.th(from)}` : undefined}><Chips label="Access" options={[['0', 'Stops now'], ['7', '7 days'], ['14', '14 days'], ['30', '30 days']]} value={[days]} set={v => setKeep(v[0])} /></Field>}
    {act === 'move' && <Field label="Handover note" hint="What works, what to avoid, and what comes next. The new therapist sees it on the care team page."><Area aria-label="Handover note" value={text} onChange={e => setText(e.target.value)} /></Field>}
    <p className="flex items-center gap-1.5 text-[13px] text-soft"><Undo2 size={13} aria-hidden />Past notes keep their author. You can undo right after saving.</p></div></Modal>
}

/** Adds children to one therapist. */
export function AddChildren({ therapistId, onClose }: { therapistId: string; onClose: () => void }) {
  const { db } = useApp(), L = useLook(), t = L.therapist(therapistId)!, [cat, setCat] = useState(t.catIds[0]), [sel, setSel] = useState<string[]>([]), [q, setQ] = useState(''), free = db.children.filter(c => c.status === 'active' && !db.assignments.some(a => a.active && a.childId === c.id && a.therapistId === therapistId && a.catId === cat)), list = free.filter(c => c.name.toLowerCase().includes(q.toLowerCase())).sort((a, b) => +b.catIds.includes(cat) - +a.catIds.includes(cat)), w = weekLoad(t, db.sessions)
  const save = () => { const undo = undoable(); for (const id of sel) { joinTeam(id, therapistId, cat); log('access', `Assigned ${t.name} to ${L.ch(id)} for ${L.cat(cat)?.name}`, `child-team--${id}`) } const what = `${sel.length === 1 ? L.ch(sel[0]) : sel.length + ' children'} added to ${t.name}`; toast(what, 'ok', ['Undo', () => undo(what)]); onClose() }
  return <Modal title={`Add children to ${t.name}`} onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button v="primary" disabled={!sel.length} onClick={save}>Add{sel.length ? ` ${sel.length}` : ''}</Button></>}><div className="space-y-4"><Field label="Therapy"><Select aria-label="Therapy" value={cat} onChange={e => { setCat(e.target.value); setSel([]) }} options={db.categories.filter(c => c.active).map(c => [c.id, c.name])} /></Field>{!t.catIds.includes(cat) && <Note tone="warn">{t.name} does not offer {L.cat(cat)?.name.toLowerCase()}. Check that they are qualified for it.</Note>}<p className="text-[13px] text-soft">{w.n} of {t.capacity} sessions this week{w.over ? ', overbooked' : ''}</p><SearchBox value={q} set={setQ} placeholder="Search child" /><div className="max-h-64 overflow-y-auto rounded-xl border border-line px-3">{list.map(c => { const now = db.assignments.filter(a => a.active && a.childId === c.id && a.catId === cat); return <Check key={c.id} on={sel.includes(c.id)} set={v => setSel(v ? [...sel, c.id] : sel.filter(x => x !== c.id))}>{c.name}<span className="block text-[13px] text-soft">{now.length ? `Now with ${now.map(a => L.th(a.therapistId)).join(', ')}` : c.catIds.includes(cat) ? 'Waiting for a therapist' : 'New therapy for this child'}</span></Check> })}</div></div></Modal>
}
