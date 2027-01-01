// The shared pieces of every dashboard and overview: greeting, number tiles, ring with its key, small month, quick actions.
import { useId, type ReactNode } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { Avatar, Card, Empty, IconButton, cx, type Icon } from './kit'
import { A } from '../router'
import { useApp } from '../lib/store'
import { TODAY, addDays, addMonths, diffDays, dow, fmtDay, monthEnd, monthName, monthStart } from '../lib/date'

/** Background, solid square and dark ink. White on the solid and the ink on the background both pass 4.5:1. */
export const TINT = { brand: ['#F1ECFF', '#6356C7', '#43389A'], pink: ['#FDEFFB', '#A13D82', '#7C2C64'], blue: ['#EAF0FF', '#3B5FC0', '#2B478F'], mint: ['#E6F5F0', '#0F766E', '#0B5750'], sand: ['#FFF4E0', '#A85B08', '#7C4306'], rose: ['#FDECEC', '#B4332F', '#8A2421'], grey: ['#F1F5F9', '#64748B', '#475569'] } as const
export type Tint = keyof typeof TINT
export const Tile = ({ icon: I, tint, size = 40 }: { icon: Icon; tint: Tint; size?: number }) => <span aria-hidden className="grid shrink-0 place-items-center rounded-xl text-white" style={{ width: size, height: size, background: TINT[tint][1] }}><I size={size * .5} /></span>

/** One number with its picture. */
export function Stat({ icon, tint, label, value, note, to }: { icon: Icon; tint: Tint; label: string; value: ReactNode; note?: ReactNode; to?: string }) {
  const body = <><Tile icon={icon} tint={tint} /><span className="min-w-0"><b className="num block text-[26px] leading-none font-semibold tracking-tight max-sm:text-[22px]">{value}</b><span className="mt-1 block leading-tight font-medium max-sm:mt-0.5 max-sm:text-[13px]">{label}</span>{note && <span className="mt-0.5 block text-[13px] leading-tight text-slate-600 max-sm:hidden">{note}</span>}</span></>, c = 'flex h-full min-w-0 items-start gap-3 rounded-2xl p-4 max-sm:items-center max-sm:gap-2.5 max-sm:p-3'
  return <li data-stat={label}>{to ? <A to={to} className={cx(c, 'transition-shadow hover:shadow-pop')} style={{ background: TINT[tint][0] }}>{body}</A> : <span className={c} style={{ background: TINT[tint][0] }}>{body}</span>}</li>
}
export const Stats = ({ children }: { children: ReactNode }) => <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">{children}</ul>

/** The greeting, with the day’s one most useful line and what to do next. */
export function Hello({ text, children }: { text: ReactNode; children?: ReactNode }) {
  const { user } = useApp()
  return <section className="flex flex-wrap items-center gap-x-5 gap-y-4 rounded-2xl bg-[#F1ECFF] p-5 max-sm:gap-x-4 max-sm:p-4"><Avatar name={user.name} size={72} /><div className="min-w-0 flex-1 basis-44"><p className="text-[13px] font-medium text-brand-on-tint">{fmtDay(TODAY)}</p><h1 className="text-[26px] max-sm:text-xl leading-tight font-semibold tracking-tight">Good morning, {user.name.split(' ')[0]}</h1><p className="mt-1 text-slate-600">{text}</p></div>{children}</section>
}

export interface Part { label: string; n: number; icon: Icon; tint: Tint }
/** A ring and its key. Every part has a picture, a word and a count, so colour is never the only sign. */
export function Split({ parts, total, word, size = 148, cols }: { parts: Part[]; total?: number; word: string; size?: number; cols?: boolean }) {
  const sum = parts.reduce((n, p) => n + p.n, 0), r = 42, c = 2 * Math.PI * r, gap = parts.filter(p => p.n).length > 1 ? 2.5 : 0; let at = 0
  return <div className="flex flex-wrap items-center gap-x-6 gap-y-4"><svg viewBox="0 0 108 108" width={size} height={size} role="img" aria-label={`${total ?? sum} ${word}: ${parts.map(p => `${p.label} ${p.n}`).join(', ')}`} className="mx-auto shrink-0"><circle cx={54} cy={54} r={r} fill="none" stroke="#EEF1F6" strokeWidth={13} />{sum > 0 && parts.filter(p => p.n).map(p => { const len = c * p.n / sum, from = at; at += len; return <circle key={p.label} cx={54} cy={54} r={r} fill="none" stroke={TINT[p.tint][1]} strokeWidth={13} strokeDasharray={`${Math.max(1, len - gap)} ${c}`} strokeDashoffset={-from} transform="rotate(-90 54 54)"><title>{`${p.label}: ${p.n}`}</title></circle> })}<text x={54} y={57} textAnchor="middle" fontSize={24} fontWeight={600} fill="#1E293B">{total ?? sum}</text><text x={54} y={70} textAnchor="middle" fontSize={9.5} fill="#586579">{word}</text></svg>
    <ul className={cx('min-w-44 flex-1 gap-x-4 gap-y-1.5', cols ? 'grid sm:grid-cols-2' : 'grid')}>{parts.map(p => <li key={p.label} className="flex items-center gap-2.5"><span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-[10px]" style={{ background: TINT[p.tint][0], color: TINT[p.tint][1] }}><p.icon size={16} /></span><span className="flex-1">{p.label}</span><b className="num font-semibold">{p.n}</b></li>)}</ul></div>
}

/** A small month. Dots mark days with sessions; a day opens when it is pressed. */
export function MiniMonth({ d, set, pick, marks }: { d: string; /** Shows another month. */ set: (d: string) => void; pick: (d: string) => void; marks: Map<string, number> }) {
  const m = monthStart(d), pad = (dow(m) + 6) % 7, days = Array.from({ length: diffDays(m, monthEnd(m)) + 1 }, (_, i) => addDays(m, i))
  return <div><div className="mb-1 flex items-center justify-between"><b className="pl-1 font-semibold" aria-live="polite">{monthName(m)}</b><span className="flex"><IconButton icon={ChevronLeft} label="Earlier month" onClick={() => set(addMonths(m, -1))} /><IconButton icon={ChevronRight} label="Later month" onClick={() => set(addMonths(m, 1))} /></span></div>
    <div className="num grid grid-cols-7 text-center text-[13px]">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => <span key={i} aria-hidden className="pb-1 text-xs text-soft">{x}</span>)}{Array.from({ length: pad }, (_, i) => <span key={'p' + i} />)}{days.map(x => { const n = marks.get(x) ?? 0, on = x === d && x !== TODAY; return <button key={x} type="button" onClick={() => pick(x)} aria-current={x === TODAY ? 'date' : undefined} aria-label={`${fmtDay(x)}, ${n} session${n === 1 ? '' : 's'}`} className={cx('relative mx-auto grid size-9 place-items-center rounded-full', x === TODAY ? 'bg-brand font-semibold text-white' : on ? 'bg-peri/40 font-semibold' : 'hover:bg-peri/22')}>{+x.slice(8)}{n > 0 && <span aria-hidden className={cx('absolute bottom-1 size-1 rounded-full', x === TODAY ? 'bg-white' : 'bg-brand')} />}</button> })}</div></div>
}

/** The few things this person starts most often. */
export function Quick({ items }: { items: [string, Icon, Tint, string | (() => void)][] }) {
  const id = useId(), c = 'flex min-h-20 w-full flex-col items-center justify-center gap-2 rounded-xl border border-line bg-white p-2 text-center text-[13px] leading-tight font-medium hover:border-peri hover:bg-canvas'
  return items.length ? <Card title="Quick actions"><ul aria-labelledby={id} className="grid grid-cols-3 gap-2">{items.map(([l, I, t, to]) => { const b = <><Tile icon={I} tint={t} size={34} />{l}</>; return <li key={l}>{typeof to === 'string' ? <A to={to} className={c}>{b}</A> : <button type="button" onClick={to} className={c}>{b}</button>}</li> })}</ul></Card> : null
}
/** A list that ends with one link to the page that holds all of it. */
export const More = ({ to, children }: { to: string; children: ReactNode }) => <A to={to} className="inline-flex min-h-9 items-center gap-1 text-[13px] font-medium text-brand hover:underline">{children}<ArrowRight size={14} aria-hidden /></A>
export const Nothing = ({ title, icon }: { title: string; icon?: Icon }) => <Empty title={title} icon={icon} />
