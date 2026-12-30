// Daily reports are kept as drafts and submitted together, once a week.
import { useMemo, useState } from 'react'
import { CalendarCheck2, NotebookPen, Send, Users } from 'lucide-react'
import { Badge, Button, Card, Chips, Empty, Note, Person, Select, Table, confirmDo, toast } from '../ui/kit'
import { get, log, patch, stamp, useApp } from '../lib/store'
import { TODAY, addDays, fmtDay, fmtS, range, weekStart } from '../lib/date'
import { needsNotes, reportName, weekDue } from '../lib/logic'
import type { Report } from '../lib/types'
import { A } from '../router'
import { useLook } from '../common'

const open = (r: Report) => r.status === 'draft' || r.status === 'needs revision'
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
const weekName = (w: string) => w === weekStart(TODAY) ? 'This week' : w === addDays(weekStart(TODAY), -7) ? 'Last week' : range(w, addDays(w, 6))

/** One therapist's week: a line for each day, a tile for each child. */
function Days({ who, week, own }: { who: string; week: string; own?: boolean }) {
  const app = useApp(), L = useLook(), end = addDays(week, 6), list = app.db.reports.filter(r => r.type === 'daily' && r.therapistId === who && r.start >= week && r.start <= end), miss = app.db.sessions.filter(s => s.therapistId === who && s.date >= week && s.date <= end && s.date <= TODAY && needsNotes(s))
  const days = [...new Set([...list.map(r => r.start), ...miss.map(s => s.date)])].sort().reverse()
  if (!days.length) return <Empty icon={NotebookPen} title="No daily reports this week" text="A draft is made each time session notes are submitted." />
  return <ul className="divide-y divide-line">{days.map(d => { const m = miss.filter(s => s.date === d); return <li key={d} className="grid gap-3 py-4 first:pt-0 last:pb-0 sm:grid-cols-[120px_minmax(0,1fr)]"><div><p className="font-semibold">{fmtDay(d)}</p>{d === TODAY && <p className="text-[13px] font-medium text-brand">Today</p>}</div>
    <ul className="grid gap-2 md:grid-cols-2 2xl:grid-cols-3">{list.filter(r => r.start === d).map(r => <li key={r.id}><A to={['submitted', 'under review'].includes(r.status) && app.can('approve') && !own ? `report-approval--${r.id}` : `report--${r.id}`} aria-label={`${L.ch(r.childId)}, ${reportName(r)}, ${r.status}`} className="flex h-full items-center justify-between gap-2 rounded-xl border border-line bg-canvas px-3 py-2 hover:border-peri hover:bg-white"><Person size={30} name={L.ch(r.childId)} sub={r.catIds.map(k => L.cat(k)?.name).join(', ')} /><Badge>{r.status}</Badge></A></li>)}
      {m.map(s => <li key={s.id} className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-amber-400 bg-amber-50 px-3 py-2"><Person size={30} name={L.ch(s.childId)} sub="Session notes missing" />{own && <Button sm to={`session-notes--${s.id}`}>Write notes</Button>}</li>)}</ul></li> })}</ul>
}

export function WeekDrafts() {
  const app = useApp(), { db } = app, L = useLook(), me = app.user.therapistId, now = weekStart(TODAY), daily = useMemo(() => db.reports.filter(r => r.type === 'daily'), [db.reports]), [week, setWeek] = useState(now), [who, setWho] = useState('')
  const weeks = [...new Set([now, addDays(now, -7), ...daily.map(r => weekStart(r.start))])].sort().reverse(), inWeek = daily.filter(r => weekStart(r.start) === week), due = weekDue(week)
  const mine = inWeek.filter(r => !!me && r.therapistId === me), ready = mine.filter(open), others = app.can('allChildren')
  const gaps = (t: string) => db.sessions.filter(s => s.therapistId === t && weekStart(s.date) === week && s.date <= TODAY && needsNotes(s)).length, left = me ? gaps(me) : 0
  const send = () => confirmDo({ title: `Submit ${many(ready.length, 'daily report')}?`, text: `${weekName(week)}, ${range(week, addDays(week, 6))}. A reviewer will read them.${left ? ` ${many(left, 'session')} without notes will not be included.` : ''}${due > TODAY ? ` The week is open until ${fmtDay(due)}. Later reports can be submitted then.` : ''}`, yes: 'Submit week', run: () => {
    for (const r of ready) { const x = get().db.reports.find(y => y.id === r.id); if (x && open(x)) patch('reports', r.id, { status: 'submitted', ...(x.status === 'needs revision' ? { version: x.version + 1, comments: [...x.comments, { at: stamp(), by: app.user.name, text: 'Revised and submitted again.' }] } : {}) }) }
    log('report', `Submitted ${many(ready.length, 'daily report')} for ${range(week, addDays(week, 6))}`, 'report-history'); toast(`${many(ready.length, 'daily report')} submitted for review`) } })
  const rows = others ? db.therapists.filter(t => t.status === 'active' || inWeek.some(r => r.therapistId === t.id)).map(t => { const l = inWeek.filter(r => r.therapistId === t.id); return { id: t.id, name: t.name, draft: l.filter(open).length, sent: l.filter(r => r.status === 'submitted' || r.status === 'under review').length, done: l.filter(r => r.status === 'approved' || r.status === 'finalized').length, gaps: gaps(t.id) } }) : []
  const pick = weeks.length > 6 ? <Select aria-label="Week" className="!w-64" value={week} onChange={e => { setWeek(e.target.value); setWho('') }} options={weeks.map(w => [w, weekName(w)])} /> : <Chips label="Week" options={weeks.map(w => [w, weekName(w)])} value={[week]} set={v => { setWeek(v[0]); setWho('') }} />
  return <>{me && <Card title="My daily reports" sub={`Kept as drafts. Submit once a week, by ${fmtDay(due)}.`} action={app.can('contribute') && <Button v="primary" icon={Send} disabled={!ready.length} onClick={send}>{ready.length ? `Submit week (${ready.length})` : 'Submit week'}</Button>}><div className="space-y-4">{pick}{due < TODAY && ready.length > 0 && <Note tone="warn">These drafts were due on {fmtS(due)}. Check them, then submit the week.</Note>}{!ready.length && mine.length > 0 && <Note tone="ok" icon={CalendarCheck2}>This week is submitted. Nothing is waiting for you.</Note>}<Days who={me} week={week} own /></div></Card>}
    {others && <Card title="Daily reports by therapist" sub={`${range(week, addDays(week, 6))}, due ${fmtDay(due)}`} pad={false}>{!me && <div className="p-4">{pick}</div>}<Table key={week} rows={rows} size={12} empty={<Empty icon={Users} title="No therapists yet" />} cols={[{ key: 'n', label: 'Therapist', sort: r => r.name, cell: r => <Person size={30} name={r.name} to={app.isAdmin ? `therapist--${r.id}` : undefined} /> }, { key: 'd', label: 'Drafts', sort: r => r.draft, cell: r => r.draft }, { key: 's', label: 'Waiting for review', sort: r => r.sent, cell: r => r.sent }, { key: 'a', label: 'Approved', sort: r => r.done, cell: r => r.done }, { key: 'g', label: 'Notes missing', sort: r => r.gaps, cell: r => r.gaps ? <span className="font-medium text-warn">{r.gaps}</span> : 0 }, { key: 'x', label: '', cell: r => <Button sm aria-expanded={who === r.id} aria-label={`${who === r.id ? 'Hide' : 'See'} reports by ${r.name}`} onClick={() => setWho(who === r.id ? '' : r.id)}>{who === r.id ? 'Hide' : 'See'}</Button> }]} />{who && <div className="border-t border-line p-5"><h3 className="mb-4 font-semibold">{L.th(who)}, {weekName(week).toLowerCase()}</h3><Days who={who} week={week} /></div>}</Card>}</>
}
