// The other therapists of a child: a coloured mark beside the child’s name, and a small box that can only be read.
import { Award, CalendarDays, Eye, Lightbulb, Target, TrendingUp, X } from 'lucide-react'
import { Avatar, IconButton, Pop, cx, type Icon } from './ui/kit'
import { useApp } from './lib/store'
import { NOW, TODAY, fmtDay, fmtS, time12 } from './lib/date'
import { goalFmt, goalNow, whatWorks } from './lib/logic'
import { useLook } from './common'
import { GoalDots, KEY, seen } from './ui/visual'
import { STATUS } from './lib/family/art'
import { Ico } from './ui/visual'
import type { ReactNode } from 'react'

/** Therapists who work with the child now, without the person who is looking. */
export function usePeers(childId: string, not?: string) {
  const { db, user } = useApp(), by = new Map<string, string[]>()
  for (const a of db.assignments) if (a.childId === childId && a.active && a.therapistId !== user.therapistId && a.therapistId !== not) by.set(a.therapistId, [...by.get(a.therapistId) ?? [], a.catId])
  return [...by].map(([id, cats]) => ({ id, cats: [...new Set(cats)] }))
}
/** One mark for each other therapist, in the colour of their therapy. */
export function Peers({ id, names, not, small }: { id: string; /** The therapist already shown in this row. */ not?: string; /** Only the face, in tight places. */ small?: boolean; /** Shows the name too, where there is room. */ names?: boolean }) {
  const L = useLook(), list = usePeers(id, not); if (!list.length) return null
  return <span className="relative z-10 inline-flex flex-wrap items-center gap-1.5">{list.map(p => { const c = L.cat(p.cats[0]), who = L.th(p.id); return <Pop key={p.id} label={`${who}, ${c?.name}`} width={328} button={b => <button type="button" {...b} data-peer={p.id} title={`${who}, ${c?.name}`} aria-label={`${who}, ${c?.name}, also works with ${L.ch(id)}. View only`} className={cx('inline-flex items-center gap-1.5 rounded-full border-2 bg-white text-[13px] font-semibold hover:shadow-pop', small ? 'p-0' : 'min-h-8 py-0.5 pr-2.5 pl-0.5')} style={{ borderColor: c?.color, background: (c?.color ?? '#94A3B8') + '14' }}><Avatar name={who} size={24} />{names ? who : small ? null : c?.short}</button>}>{close => <PeerBox childId={id} tid={p.id} cats={p.cats} close={close} />}</Pop> })}</span>
}
const Line = ({ icon: I, title, children }: { icon: Icon; title: string; children: ReactNode }) => <li className="flex gap-3 py-2.5"><I size={17} aria-hidden className="mt-0.5 shrink-0 text-brand" /><div className="min-w-0 flex-1"><p className="text-[13px] text-soft">{title}</p>{children}</div></li>
/** Short on purpose: goals, reached, working, progress and sessions. Nothing here can be changed. */
function PeerBox({ childId, tid, cats, close }: { childId: string; tid: string; cats: string[]; close: () => void }) {
  const app = useApp(), L = useLook(), lv = app.settings.levels, all = app.byChild.get(childId) ?? [], mine = all.filter(s => s.therapistId === tid), c = L.cat(cats[0]), rec = app.can('records')
  const gs = seen(app.db.goals.filter(g => g.childId === childId && g.therapistId === tid), app.byChild), now = gs.filter(x => x.g.status === 'active'), won = gs.filter(x => x.t === 'Achieved').sort((a, b) => (b.g.closed ?? '').localeCompare(a.g.closed ?? ''))
  const best = now.map(x => ({ g: x.g, w: whatWorks(all, x.g)[0] })).filter(x => x.w)[0], next = mine.find(s => s.status === 'scheduled' && s.date + s.start > TODAY + NOW), last = mine.filter(s => s.status === 'completed').at(-1)
  return <div><header className="flex items-center gap-3 rounded-t-2xl p-4 pr-2" style={{ background: (c?.color ?? '#94A3B8') + '1F' }}><Avatar name={L.th(tid)} size={44} ring={c?.color} /><div className="min-w-0 flex-1 leading-tight"><b className="block font-semibold">{L.th(tid)}</b><span className="block text-[13px]">{cats.map(k => L.cat(k)?.name).join(', ')}</span><span className="mt-0.5 flex items-center gap-1 text-[13px] text-slate-600"><Eye size={13} aria-hidden />View only</span></div><IconButton icon={X} label="Close" onClick={close} /></header>
    <ul className="divide-y divide-line px-4 pb-2">{rec && <>
      <Line icon={Target} title="Goals now">{now.length ? <ul className="mt-1 space-y-1.5">{now.slice(0, 3).map(({ g, t }) => { const k = STATUS[KEY[t]]; return <li key={g.id} className="flex items-center gap-2"><span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full" style={{ background: k.bg }}><Ico g={k.g} size={13} color={k.c} /></span><span className="min-w-0 flex-1 leading-tight">{g.title}</span><span className="num text-[13px] whitespace-nowrap text-soft">{goalFmt(g, goalNow(all, g), lv)}</span></li> })}</ul> : <p>No goals yet</p>}</Line>
      <Line icon={Award} title="Achieved">{won.length ? <p className="font-medium">{won[0].g.title}<span className="block text-[13px] font-normal text-soft">{fmtS(won[0].g.closed)}{won.length > 1 && `, and ${won.length - 1} more`}</span></p> : <p>None closed yet</p>}</Line>
      <Line icon={Lightbulb} title="What is working">{best ? <p className="font-medium">{best.w.name}<span className="block text-[13px] font-normal text-soft">For {best.g.title.toLowerCase()}</span></p> : <p>Too early to say</p>}</Line>
      {gs.length > 0 && <Line icon={TrendingUp} title="Progress, one mark for each goal"><span className="mt-1 block"><GoalDots list={gs} /></span></Line>}</>}
      <Line icon={CalendarDays} title="Sessions"><p className={cx(next && 'font-medium')}>{next ? `Next: ${fmtDay(next.date)}, ${time12(next.start)}` : 'Nothing booked'}</p>{last && <p className="text-[13px] text-soft">Last: {fmtDay(last.date)}</p>}</Line></ul></div>
}
