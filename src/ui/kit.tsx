import { cloneElement, isValidElement, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type AriaAttributes, type ButtonHTMLAttributes, type ComponentType, type InputHTMLAttributes, type KeyboardEvent as KE, type ReactNode, type Ref, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { AlertTriangle, ArrowDown, ArrowUp, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, FileUp, Inbox, Info, ListFilter, Minus, Search, TrendingDown, TrendingUp, X, type LucideProps } from 'lucide-react'
import { A, go } from '../router'
export type Icon = ComponentType<LucideProps>
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

/* Buttons */
const VAR = { primary: 'bg-brand text-white hover:bg-brandh', secondary: 'bg-white border border-line text-ink hover:bg-slate-50 hover:border-slate-300', outline: 'bg-white border border-brand text-brand hover:bg-peri/20 hover:text-brand-on-tint', ghost: 'text-brand hover:bg-peri/20 hover:text-brand-on-tint', danger: 'bg-white border border-red-200 text-bad hover:bg-red-50', soft: 'bg-peri/22 text-brand-on-tint hover:bg-peri/40' }
type Btn = { v?: keyof typeof VAR; sm?: boolean; icon?: Icon; busy?: boolean; to?: string } & ButtonHTMLAttributes<HTMLButtonElement>
export function Button({ v = 'secondary', sm, icon: I, busy, to, className, children, ...p }: Btn) {
  const c = cx('inline-flex items-center justify-center gap-2 rounded-[10px] font-medium whitespace-nowrap transition-colors disabled:opacity-55', sm ? 'h-9 px-3 text-[13px]' : 'h-11 px-4 text-sm', VAR[v], className)
  const body = <>{busy ? <span className="size-4 rounded-full border-2 border-current border-r-transparent animate-spin" /> : I && <I size={sm ? 15 : 17} aria-hidden />}{children}</>
  return to && !p.disabled ? <A to={to} className={c} title={p.title} aria-label={p['aria-label']}>{body}</A> : <button type="button" {...p} disabled={p.disabled || busy} onClick={to ? () => go(to) : p.onClick} className={c}>{body}</button>
}
export const IconButton = ({ icon: I, label, className, ...p }: { icon: Icon; label: string } & ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" title={label} aria-label={label} {...p} className={cx('inline-grid size-10 shrink-0 place-items-center rounded-[10px] text-soft transition-colors hover:bg-slate-100 hover:text-ink disabled:opacity-40', className)}><I size={18} aria-hidden /></button>

/* Surfaces */
export const Card = ({ title, sub, action, children, className, pad = true, tint }: { title?: ReactNode; sub?: ReactNode; action?: ReactNode; children?: ReactNode; className?: string; pad?: boolean; tint?: string }) =>
  <section className={cx('min-w-0 rounded-2xl border border-line shadow-card', tint ?? 'bg-white', className)}>
    {title && <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-5 pt-4"><div className="min-w-0"><h2 className="text-[15px] font-semibold">{title}</h2>{sub && <p className="text-[13px] text-soft">{sub}</p>}</div>{action}</header>}
    <div className={pad ? 'p-5 pt-4' : title ? 'pt-3' : ''}>{children}</div>
  </section>
export const Page = ({ title, sub, crumbs, actions, children }: { title: ReactNode; sub?: ReactNode; crumbs?: [string, string?][]; actions?: ReactNode; children: ReactNode }) =>
  <div className="anim-in mx-auto max-w-[1440px] space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {crumbs && <nav aria-label="Breadcrumb" className="mb-1 flex flex-wrap items-center gap-1 text-[13px] text-soft">{crumbs.map(([l, to], i) => <span key={i} className="flex items-center gap-1">{i > 0 && <ChevronRight size={13} aria-hidden />}{to ? <A to={to} className="hover:text-brand hover:underline">{l}</A> : l}</span>)}</nav>}
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight">{title}</h1>{sub && <div className="mt-0.5 text-soft">{sub}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
    {children}
  </div>
export const Grid = ({ children, min = 320, className }: { children: ReactNode; min?: number; className?: string }) => <div className={cx('grid gap-5', className)} style={{ gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${min}px), 1fr))` }}>{children}</div>

/* Badges: status always has words, and an icon where it carries urgency */
export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'brand' | 'grey'
const TONE: Record<Tone, string> = { ok: 'bg-green-50 text-green-800', warn: 'bg-amber-50 text-amber-800', bad: 'bg-red-50 text-red-800', info: 'bg-blue-50 text-blue-800', brand: 'bg-peri/25 text-brand-on-tint', grey: 'bg-slate-100 text-slate-600' }
const MAP: Record<string, Tone> = { active: 'ok', completed: 'ok', achieved: 'ok', improving: 'ok', approved: 'ok', finalized: 'ok', submitted: 'info', published: 'ok', success: 'ok', given: 'ok', available: 'ok', scheduled: 'info', 'in progress': 'brand', 'in session': 'brand', 'under review': 'brand', review: 'brand', steady: 'info', draft: 'grey', invited: 'warn', pending: 'warn', 'not documented': 'warn', 'needs revision': 'warn', 'needs attention': 'warn', 'on hold': 'warn', amending: 'warn', missed: 'bad', suspended: 'bad', failed: 'bad', overdue: 'bad', overbooked: 'bad', 'data unavailable': 'bad', urgent: 'bad', 'due soon': 'warn', 'not given': 'bad' }
const BI: Partial<Record<string, Icon>> = { improving: TrendingUp, 'needs attention': TrendingDown, steady: Minus, achieved: CheckCircle2, 'not documented': CircleAlert, 'data unavailable': CircleAlert, overbooked: AlertTriangle, overdue: AlertTriangle }
/** Status names are stored in lower case; screens use the British spelling. */
export const cap = (s: string) => (s.charAt(0).toUpperCase() + s.slice(1)).replace('inalized', 'inalised')
export function Badge({ children, tone, icon }: { children: string; tone?: Tone; icon?: Icon }) { const k = children.toLowerCase(), I = icon ?? BI[k]; return <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap', TONE[tone ?? MAP[k] ?? 'grey'])}>{I && <I size={12} aria-hidden />}{cap(children)}</span> }
export const Dot = ({ color }: { color: string }) => <span aria-hidden className="inline-block size-2.5 shrink-0 rounded-[3px]" style={{ background: color }} />

const PAST = ['#E7C6FF', '#C8B6FF', '#B8C0FF', '#BBD0FF', '#FFD6FF']
export function Avatar({ name, src, size = 36 }: { name: string; src?: string; size?: number }) {
  const h = [...name].reduce((n, c) => n + c.charCodeAt(0), 0), p = name.split(' ')
  return src ? <img src={src} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} /> : <span aria-hidden className="inline-grid shrink-0 place-items-center rounded-full font-semibold text-[#3B3378]" style={{ width: size, height: size, background: PAST[h % 5], fontSize: size * .36 }}>{p[0][0]}{p.length > 1 && p.at(-1)![0]}</span>
}
export const Person = ({ name, sub, to, size, src }: { name: string; sub?: ReactNode; to?: string; size?: number; src?: string }) => <span className="flex min-w-0 items-center gap-2.5"><Avatar name={name} size={size} src={src} /><span className="min-w-0 leading-tight">{to ? <A to={to} onClick={e => e.stopPropagation()} className="font-medium hover:text-brand hover:underline">{name}</A> : <span className="font-medium">{name}</span>}{sub && <span className="block text-[13px] text-soft">{sub}</span>}</span></span>

/* Metrics */
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches, counted = new Set<string>()
export function Count({ n, id }: { n: number; id: string }) {
  const [v, set] = useState(() => counted.has(id) || reduced() ? n : 0)
  useEffect(() => { if (counted.has(id) || reduced()) { set(n); return } let f = 0; const t0 = performance.now(), step = (t: number) => { const k = Math.min(1, (t - t0) / 500); set(Math.round(n * (1 - (1 - k) ** 3))); if (k < 1) f = requestAnimationFrame(step); else counted.add(id) }; f = requestAnimationFrame(step); const end = setTimeout(() => { counted.add(id); set(n) }, 700); return () => { cancelAnimationFrame(f); clearTimeout(end) } }, [n, id])
  return <>{v}</>
}
/** `strip`: on a phone, only the name and the number, so three fit in one row above the day’s work. */
export function Kpi({ label, value, note, icon: I, to, tint = 'bg-peri/22', unit = '', strip }: { label: string; value: number | string | null; note?: ReactNode; icon: Icon; to?: string; tint?: string; unit?: string; strip?: boolean }) {
  const body = <><span className="flex items-center justify-between gap-2"><span className={cx('text-[13px] text-soft', strip && 'max-sm:text-xs max-sm:leading-tight')}>{label}</span><span className={cx('grid size-8 shrink-0 place-items-center rounded-[10px] text-brand-on-tint', tint, strip && 'max-sm:hidden')}><I size={16} aria-hidden /></span></span><span className={cx('num mt-1 block text-[28px] leading-tight font-semibold tracking-tight', strip && 'max-sm:mt-0.5 max-sm:text-xl')}>{value === null ? <span className="text-lg text-soft">No data</span> : typeof value === 'number' ? <><Count n={value} id={label + (to ?? '')} />{unit}</> : value}</span>{note && <span className={cx('mt-0.5 block text-[13px] text-soft', strip && 'max-sm:hidden')}>{note}</span>}</>
  const c = cx('block min-w-0 rounded-2xl border border-line bg-white p-4 shadow-card', strip && 'max-sm:flex max-sm:flex-col max-sm:justify-between max-sm:rounded-xl max-sm:p-2.5')
  return to ? <A to={to} className={cx(c, 'transition-colors hover:border-peri')}>{body}</A> : <div className={c}>{body}</div>
}
export const Kpis = ({ children, min = 160 }: { children: ReactNode; min?: number }) => <div className="grid gap-3 sm:gap-4" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))` }}>{children}</div>
export const Bar = ({ pct, color = '#6356C7', mark, label, h = 8 }: { pct: number; color?: string; mark?: number; label?: string; h?: number }) => <span role="img" aria-label={label ?? `${Math.round(pct)}%`} title={label} className="relative block w-full rounded-full bg-slate-100" style={{ height: h }}><span className="anim-grow block h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} />{mark !== undefined && <span className="absolute -top-0.5 -bottom-0.5 w-0.5 rounded bg-ink" style={{ left: `calc(${Math.min(100, mark)}% - 1px)` }} />}</span>
export const KV = ({ rows, cols = 2 }: { rows: [string, ReactNode][]; cols?: 1 | 2 | 3 }) => <dl className={cx('grid gap-x-6 gap-y-3', cols === 2 && 'sm:grid-cols-2', cols === 3 && 'sm:grid-cols-2 xl:grid-cols-3')}>{rows.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-[13px] text-soft">{k}</dt><dd className="font-medium break-words">{v || <span className="font-normal text-soft">Not recorded</span>}</dd></div>)}</dl>

export const KpiStrip = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-3 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(220px,1fr))] sm:gap-4">{children}</div>

/* Forms */
/** Put once at the top of a form that has required fields. */
export const RequiredNote = ({ className }: { className?: string }) => <p className={cx('text-[13px] text-soft', className)}><span className="text-bad">*</span> Required</p>
type Wired = { id?: string } & AriaAttributes
/**
 * Ties the name, the hint and the error of one field to its control, so a screen reader says all three.
 * A single control gets a real label. Chips already are a group. Anything else becomes a named group, because
 * a label around several buttons would rename every one of them.
 */
export function Field({ label, error, hint, req, children, className }: { label: string; error?: string | false; hint?: ReactNode; req?: boolean; children: ReactNode; className?: string }) {
  const auto = useId(), el = isValidElement<Wired>(children) ? children : null, one = !!el && SINGLE.has(el.type), chips = !!el && el.type === Chips, id = el?.props.id ?? auto
  const about = [el?.props['aria-describedby'], error ? `${id}-err` : hint ? `${id}-hint` : ''].filter(Boolean).join(' ') || undefined
  const name = <>{label}{req && <><span aria-hidden="true" className="text-bad"> *</span>{!one && <span className="sr-only"> (required)</span>}</>}</>, c = 'mb-1.5 block text-[13px] font-medium'
  const control = el && one ? cloneElement(el, { id, 'aria-required': req || undefined, 'aria-describedby': about, 'aria-invalid': error ? true : el.props['aria-invalid'] }) : el && chips ? cloneElement(el, { id, 'aria-labelledby': `${id}-lab`, 'aria-describedby': about }) : children
  return <div className={cx('min-w-0', className)} {...(one || chips ? {} : { role: 'group', 'aria-labelledby': `${id}-lab`, 'aria-describedby': about })}>{one ? <label htmlFor={id} className={c}>{name}</label> : <span id={`${id}-lab`} className={c}>{name}</span>}{control}{error ? <span role="alert" id={`${id}-err`} className="mt-1 flex items-center gap-1 text-[13px] text-bad"><CircleAlert size={13} aria-hidden />{error}</span> : hint && <span id={`${id}-hint`} className="mt-1 block text-[13px] text-soft">{hint}</span>}</div>
}
export const Input = ({ bad, className, ...p }: { bad?: boolean } & InputHTMLAttributes<HTMLInputElement>) => <input {...p} aria-invalid={bad || p['aria-invalid'] || undefined} className={cx('input', className)} />
export const Area = ({ bad, className, ...p }: { bad?: boolean; ref?: Ref<HTMLTextAreaElement> } & TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} aria-invalid={bad || p['aria-invalid'] || undefined} className={cx('input', className)} />
export type Opt = string | [string, string]
export const Select = ({ options, blank, bad, className, ...p }: { options: Opt[]; blank?: string; bad?: boolean } & SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} aria-invalid={bad || p['aria-invalid'] || undefined} className={cx('input', className)}>{blank !== undefined && <option value="">{blank}</option>}{options.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return <option key={v} value={v}>{l}</option> })}</select>
export function Toggle({ on, set, label, disabled, hint }: { on: boolean; set: (v: boolean) => void; label: string; disabled?: boolean; hint?: string }) { return <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => set(!on)} className="flex min-h-11 w-full items-center justify-between gap-4 text-left disabled:opacity-50"><span><span className="block font-medium">{label}</span>{hint && <span className="block text-[13px] text-soft">{hint}</span>}</span><Switch on={on} /></button> }
export const Switch = ({ on }: { on: boolean }) => <span aria-hidden className={cx('relative h-6 w-10 shrink-0 rounded-full transition-colors', on ? 'bg-brand' : 'bg-border-input')}><span className={cx('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', on ? 'left-[18px]' : 'left-0.5')} /></span>
export const Check = ({ on, set, children, disabled, ...aria }: { on: boolean; set: (v: boolean) => void; children: ReactNode; disabled?: boolean } & AriaAttributes) => <label className={cx('flex min-h-10 cursor-pointer items-start gap-2.5 py-2', disabled && 'opacity-50')}><input type="checkbox" {...aria} disabled={disabled} checked={on} onChange={e => set(e.target.checked)} className="mt-0.5 size-[18px] shrink-0 accent-brand" /><span>{children}</span></label>
export const Chips = ({ options, value, set, multi, label, ...aria }: { options: Opt[]; value: string[]; set: (v: string[]) => void; multi?: boolean; label: string; id?: string } & AriaAttributes) => <div role="group" aria-label={label} {...aria} className="flex flex-wrap gap-2">{options.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o], on = value.includes(v); return <button key={v} type="button" aria-pressed={on} onClick={() => set(multi ? on ? value.filter(x => x !== v) : [...value, v] : [v])} className={cx('min-h-10 rounded-[10px] border px-3 text-[13px] font-medium transition-colors', on ? 'border-brand bg-peri/25 text-brand-on-tint' : 'border-border-input bg-white hover:border-border-input-hover')}>{l}</button> })}</div>
/** Controls a label can point at. Others join through `single`. */
const SINGLE = new Set<unknown>([Input, Area, Select])
export const single = <T,>(c: T): T => { SINGLE.add(c); return c }
export const SearchBox = ({ value, set, placeholder = 'Search', className }: { value: string; set: (v: string) => void; placeholder?: string; className?: string }) => <span className={cx('relative block', className)}><Search size={16} aria-hidden className="absolute top-1/2 left-3 -translate-y-1/2 text-soft" /><input type="search" aria-label={placeholder} value={value} onChange={e => set(e.target.value)} placeholder={placeholder} className="input sm" style={{ paddingLeft: 36 }} /></span>
export const Filters = ({ children }: { children: ReactNode }) => <div className="filters flex flex-wrap items-center gap-2 [&>*]:max-sm:w-full">{children}</div>
export interface FilterGroup { key: string; label: string; options: Opt[] }
export type Picks = Record<string, string[]>
/** One filter for every list: search, a Filter button that opens all the choices, and a removable label for each choice in use. */
export function FilterBar({ q, setQ, placeholder = 'Search', groups, value, set, shown, total, noun, before, children }: { /** Shown first on the same row, such as the date arrows. */ before?: ReactNode; q?: string; setQ?: (v: string) => void; placeholder?: string; groups: FilterGroup[]; value: Picks; set: (v: Picks) => void; shown?: number; total?: number; noun?: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false), id = useId(), list = groups.filter(g => g.options.length > 1), on = list.flatMap(g => (value[g.key] ?? []).map(v => { const o = g.options.find(o => (Array.isArray(o) ? o[0] : o) === v); return { g, v, l: Array.isArray(o) ? o[1] : o ?? v } }))
  const put = (k: string, v: string[]) => set({ ...value, [k]: v })
  return <div className="space-y-3"><div className="flex flex-wrap items-center gap-2">{before}{setQ && <SearchBox value={q ?? ''} set={setQ} placeholder={placeholder} className="min-w-44 flex-1 sm:max-w-72 [&>input]:min-h-10" />}<Button icon={ListFilter} aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>Filter{on.length > 0 && <span className="num grid min-w-5 place-items-center rounded-full bg-brand px-1 text-xs leading-5 text-white">{on.length}<span className="sr-only"> in use</span></span>}</Button>{children}</div>
    {open && <div id={id} role="group" aria-label="Filters" className="anim-fade grid gap-x-6 gap-y-4 rounded-xl border border-line bg-canvas p-4 md:grid-cols-2 xl:grid-cols-3">{list.map(g => <div key={g.key}><span className="mb-1.5 block text-[13px] font-medium">{g.label}</span>{g.options.length > 7 ? <Select aria-label={g.label} blank="Any" value={value[g.key]?.[0] ?? ''} onChange={e => put(g.key, e.target.value ? [e.target.value] : [])} options={g.options} /> : <Chips multi label={g.label} options={g.options} value={value[g.key] ?? []} set={v => put(g.key, v)} />}</div>)}</div>}
    {(on.length > 0 || !!q) && <div className="flex flex-wrap items-center gap-2 text-[13px]">{on.map(x => <button key={x.g.key + x.v} type="button" aria-label={`Remove filter ${x.g.label}: ${x.l}`} onClick={() => put(x.g.key, value[x.g.key].filter(v => v !== x.v))} className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-peri/25 px-3 font-medium text-brand-on-tint hover:bg-peri/45">{x.l}<X size={13} aria-hidden /></button>)}<Button sm v="ghost" onClick={() => { set({}); setQ?.('') }}>Clear all</Button>{shown !== undefined && <span role="status" className="text-soft">{shown} of {total} {noun}</span>}</div>}
  </div>
}
export const Stepper = ({ steps, at, set }: { steps: string[]; at: number; set?: (i: number) => void }) => <ol className="scroll flex gap-2 pb-1">{steps.map((s, i) => { const T = set && i <= at ? 'button' : 'div'; return <li key={s} className="min-w-24 flex-1"><T {...(T === 'button' ? { type: 'button' as const, onClick: () => set!(i) } : {})} aria-current={i === at ? 'step' : undefined} className="block w-full text-left disabled:cursor-default"><span className={cx('block h-1.5 rounded-full transition-colors duration-300', i <= at ? 'bg-brand' : 'bg-slate-200')} /><span className={cx('mt-1.5 flex items-center gap-1 text-[13px]', i === at ? 'font-semibold' : 'text-soft')}>{i < at && <CheckCircle2 size={13} className="text-ok" aria-hidden />}{s}</span></T></li> })}</ol>
const OKT = /\.(pdf|png|jpe?g|webp|docx?|xlsx?|csv|txt)$/i
export interface Upload { name: string; size: number; data?: string }
export function FileDrop({ onFile, label = 'Upload a file', accept, compact }: { onFile: (f: Upload) => void; label?: string; accept?: string; compact?: boolean }) {
  const [st, set] = useState<{ name: string; pct: number; err?: string; done?: boolean } | null>(null), ref = useRef<HTMLInputElement>(null), [over, setOver] = useState(false)
  const take = (f?: File) => {
    if (!f) return
    if (accept === 'image/*' ? !f.type.startsWith('image/') : !OKT.test(f.name)) return set({ name: f.name, pct: 0, err: accept === 'image/*' ? 'Upload failed. Choose an image file.' : 'Upload failed. Use PDF, Word, Excel, CSV, text or an image.' })
    if (f.size > 1e7) return set({ name: f.name, pct: 0, err: 'Upload failed. The file is larger than 10 MB.' })
    const r = new FileReader(); set({ name: f.name, pct: 5 })
    r.onprogress = e => set({ name: f.name, pct: Math.round(100 * e.loaded / e.total) }); r.onerror = () => set({ name: f.name, pct: 0, err: 'Upload failed. The file could not be read.' })
    r.onload = () => { set({ name: f.name, pct: 100, done: true }); onFile({ name: f.name, size: f.size, data: f.size < 4e5 ? String(r.result) : undefined }) }; r.readAsDataURL(f)
  }
  return <div><button type="button" onClick={() => ref.current?.click()} onDragOver={e => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]) }} className={cx('flex w-full items-center justify-center gap-2 rounded-xl border border-dashed text-[13px] font-medium transition-colors', compact ? 'min-h-11 px-3' : 'min-h-24 flex-col px-4 py-4', over ? 'border-brand bg-peri/25' : 'border-border-input bg-canvas hover:border-brand')}><FileUp size={18} className="text-brand" aria-hidden />{label}{!compact && <span className="font-normal text-soft">Drop here or choose. Up to 10 MB.</span>}</button><input ref={ref} type="file" hidden accept={accept} aria-label={label} onChange={e => { take(e.target.files?.[0]); e.target.value = '' }} />
    {st && <div role="status" className="mt-2 text-[13px]">{st.err ? <span className="flex items-center gap-1 text-bad"><CircleAlert size={14} aria-hidden />{st.name}: {st.err}</span> : <span className="flex items-center gap-2"><span className="truncate">{st.name}</span>{st.done ? <span className="flex items-center gap-1 text-ok"><CheckCircle2 size={14} className="check" aria-hidden />Uploaded</span> : <span className="w-24"><Bar pct={st.pct} /></span>}</span>}</div>}</div>
}

/** Follows a media query, so turning a phone or resizing a window updates the page. */
export const useMedia = (q: string) => useSyncExternalStore(useCallback((f: () => void) => { const m = matchMedia(q); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [q]), () => matchMedia(q).matches)
/** Asks before the page is closed, and only while `on`: words that are not stored yet would be lost. */
export const useLeaveGuard = (on: boolean) => useEffect(() => { if (!on) return; const f = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }; addEventListener('beforeunload', f); return () => removeEventListener('beforeunload', f) }, [on])

/* Navigation inside a page */
export function Tabs({ tabs, at, set }: { tabs: [string, string, number?][]; at: string; set: (k: string) => void }) {
  return <div role="tablist" className="scroll flex gap-1 border-b border-line">{tabs.map(([k, l, n]) => <button key={k} type="button" role="tab" aria-selected={k === at} onClick={() => set(k)} className={cx('relative flex h-11 shrink-0 items-center gap-1.5 px-3 font-medium transition-colors', k === at ? 'text-brand-on-tint' : 'text-soft hover:text-ink')}>{l}{n !== undefined && <span className="num rounded-full bg-slate-100 px-1.5 text-xs text-badge-muted-text">{n}</span>}<span className={cx('absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-brand transition-transform duration-200', k === at ? 'scale-x-100' : 'scale-x-0')} /></button>)}</div>
}
export function Fold({ title, children, open = false, right }: { title: ReactNode; children: ReactNode; open?: boolean; right?: ReactNode }) { const [o, set] = useState(open); return <div className="rounded-xl border border-line bg-white"><button type="button" aria-expanded={o} onClick={() => set(!o)} className="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left font-medium"><ChevronDown size={16} aria-hidden className={cx('shrink-0 text-soft transition-transform', !o && '-rotate-90')} /><span className="min-w-0 flex-1">{title}</span>{right}</button>{o && <div className="anim-fade border-t border-line p-4">{children}</div>}</div> }
export const Timeline = ({ items }: { items: { date: string; title: ReactNode; text?: ReactNode; icon: Icon; tint?: string }[] }) => <ol className="space-y-4">{items.map((x, i) => <li key={i} className="relative flex gap-3">{i < items.length - 1 && <span aria-hidden className="absolute top-8 -bottom-4 left-4 w-px bg-line" />}<span className={cx('relative grid size-8 shrink-0 place-items-center rounded-full text-brand-on-tint', x.tint ?? 'bg-[#EFEAFF]')}><x.icon size={15} aria-hidden /></span><div className="min-w-0 pt-0.5"><div className="font-medium">{x.title}</div>{x.text && <div className="text-[13px] text-soft">{x.text}</div>}<div className="text-[13px] text-soft">{x.date}</div></div></li>)}</ol>

/* States */
export const Empty = ({ title, text, action, icon: I = Inbox }: { title: string; text?: ReactNode; action?: ReactNode; icon?: Icon }) => <div className="flex flex-col items-center gap-1 px-4 py-8 text-center"><span className="mb-1 grid size-11 place-items-center rounded-full bg-peri/22 text-brand-on-tint"><I size={20} aria-hidden /></span><p className="font-medium">{title}</p>{text && <p className="max-w-sm text-[13px] text-soft">{text}</p>}{action && <div className="mt-3">{action}</div>}</div>
export const Skeleton = () => <div role="status" aria-label="Loading" className="mx-auto max-w-[1440px] space-y-5"><div className="sk h-8 w-56" /><div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[1, 2, 3, 4].map(i => <div key={i} className="sk h-24" />)}</div><div className="grid gap-5 lg:grid-cols-3"><div className="sk h-72 lg:col-span-2" /><div className="sk h-72" /></div></div>
const NOTE = { info: ['bg-powder/22 border-powder', Info, 'text-info'], warn: ['bg-amber-50 border-amber-200', AlertTriangle, 'text-warn'], bad: ['bg-red-50 border-red-200', CircleAlert, 'text-bad'], ok: ['bg-green-50 border-green-200', CheckCircle2, 'text-ok'] } as const
export const Note = ({ tone = 'info', children, action, icon }: { tone?: keyof typeof NOTE; children: ReactNode; action?: ReactNode; icon?: Icon }) => { const [c, D, t] = NOTE[tone], I = icon ?? D; return <div className={cx('flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border px-4 py-3 text-[13px]', c)}><I size={17} className={cx('shrink-0', t)} aria-hidden /><div className="min-w-0 flex-1 basis-48">{children}</div>{action}</div> }

/* Dialogs */
export function Modal({ title, children, onClose, footer, wide }: { title: string; children: ReactNode; onClose: () => void; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null), id = useId(), close = useRef(onClose); close.current = onClose
  useEffect(() => { const prev = document.activeElement as HTMLElement | null, el = ref.current!; (el.querySelector<HTMLElement>('[data-autofocus],.input,button') ?? el).focus()
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close.current() } if (e.key === 'Tab') { const f = [...el.querySelectorAll<HTMLElement>('a[href],button:not(:disabled),input:not([hidden]):not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex]:not([tabindex="-1"])')]; if (!f.length) return; const a = f[0], b = f.at(-1)!; if (e.shiftKey && (document.activeElement === a || document.activeElement === el)) { e.preventDefault(); b.focus() } else if (!e.shiftKey && document.activeElement === b) { e.preventDefault(); a.focus() } } }
    document.addEventListener('keydown', k); return () => { document.removeEventListener('keydown', k); prev?.focus?.() } }, [])
  return <div className="anim-fade fixed inset-0 z-50 grid place-items-end bg-slate-900/35 sm:place-items-center sm:p-6" onMouseDown={e => e.target === e.currentTarget && onClose()}><div ref={ref} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} className={cx('anim-pop flex max-h-[92dvh] w-full flex-col rounded-t-2xl bg-white shadow-pop sm:rounded-2xl', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')}><header className="flex items-center justify-between gap-3 border-b border-line py-2 pr-2 pl-5"><h2 id={id} className="text-base font-semibold">{title}</h2><IconButton icon={X} label="Close" onClick={onClose} /></header><div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>{footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">{footer}</footer>}</div></div>
}
type Ask = { title: string; text: ReactNode; yes: string; danger?: boolean; reason?: string; run: (reason: string) => void }
type Toast = { id: number; text: string; tone: 'ok' | 'bad' | 'info'; action?: [string, () => void] }
let ask: Ask | null = null, toasts: Toast[] = [], tid = 0; const subs = new Set<() => void>(), ping = () => subs.forEach(f => f()), sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const confirmDo = (a: Ask) => { ask = a; ping() }
export function toast(text: string, tone: Toast['tone'] = 'ok', action?: Toast['action']) { const id = ++tid; toasts = [...toasts.slice(-2), { id, text, tone, action }]; ping(); setTimeout(() => { toasts = toasts.filter(t => t.id !== id); ping() }, action ? 7000 : 4000) }
export function Overlays() {
  const a = useSyncExternalStore(sub, () => ask), ts = useSyncExternalStore(sub, () => toasts), [why, setWhy] = useState(''), shut = () => { ask = null; setWhy(''); ping() }
  return <>{a && <Modal title={a.title} onClose={shut} footer={<><Button onClick={shut}>Go back</Button><Button v={a.danger ? 'danger' : 'primary'} disabled={!!a.reason && !why.trim()} onClick={() => { const w = why.trim(); shut(); a.run(w) }}>{a.yes}</Button></>}><div className="space-y-4"><div>{a.text}</div>{a.reason && <RequiredNote />}{a.reason && <Field label={a.reason} req><Area value={why} onChange={e => setWhy(e.target.value)} /></Field>}</div></Modal>}
    <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 z-[60] flex flex-col items-center gap-2 sm:items-end">{ts.map(t => <div key={t.id} className="anim-pop pointer-events-auto flex max-w-md items-center gap-3 rounded-xl bg-ink px-4 py-3 text-white shadow-pop">{t.tone === 'bad' ? <CircleAlert size={18} className="shrink-0 text-red-300" aria-hidden /> : t.tone === 'info' ? <Info size={18} className="shrink-0 text-powder" aria-hidden /> : <CheckCircle2 size={18} className="check shrink-0 text-green-300" aria-hidden />}<span>{t.text}</span>{t.action && <button type="button" className="font-semibold whitespace-nowrap text-powder hover:underline" onClick={t.action[1]}>{t.action[0]}</button>}</div>)}</div></>
}
type MenuButton = { onClick: () => void; onKeyDown: (e: KE) => void; 'aria-haspopup': 'menu'; 'aria-expanded': boolean; 'aria-controls'?: string }
/** A menu button. Arrow keys, Home and End move between items; Escape closes and gives focus back to the button. */
export function Menu({ button, children, width = 240, label, up }: { /** Opens above the button and to its right, for a button at the bottom of a box. */ up?: boolean; button: (p: MenuButton) => ReactNode; children: (close: () => void) => ReactNode; width?: number; label: string }) {
  const [o, set] = useState(false), [dx, setDx] = useState(0), ref = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), last = useRef(false), id = useId()
  const items = () => [...box.current?.querySelectorAll<HTMLElement>('[role=menuitem]:not(:disabled)') ?? []], shut = () => { set(false); ref.current?.querySelector<HTMLElement>('[aria-haspopup=menu]')?.focus() }
  useLayoutEffect(() => { if (!o) { setDx(0); return } const r = box.current!.getBoundingClientRect(); if (r.left < 8) setDx(8 - r.left); const l = items(); (last.current ? l.at(-1) : l[0])?.focus({ preventScroll: true }); last.current = false }, [o])
  useEffect(() => { if (!o) return; const f = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) set(false) }; document.addEventListener('mousedown', f); return () => document.removeEventListener('mousedown', f) }, [o])
  const keys = (e: KE) => {
    if (e.key === 'Escape') { e.stopPropagation(); return shut() }
    if (e.key === 'Tab') return set(false)
    const l = items(), i = l.indexOf(document.activeElement as HTMLElement), to = e.key === 'ArrowDown' ? (i + 1) % l.length : e.key === 'ArrowUp' ? (i < 1 ? l.length : i) - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? l.length - 1 : -1
    if (to >= 0) { e.preventDefault(); l[to]?.focus() }
  }
  return <div ref={ref} className="relative">{button({ onClick: () => set(!o), onKeyDown: e => { if (!o && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); last.current = e.key === 'ArrowUp'; set(true) } else if (o && e.key === 'Escape') shut() }, 'aria-haspopup': 'menu', 'aria-expanded': o, 'aria-controls': o ? id : undefined })}{o && <div ref={box} id={id} role="menu" aria-label={label} onKeyDown={keys} className={cx('anim-pop absolute z-40', up ? 'bottom-full left-0 mb-1 max-h-[40dvh]' : 'right-0 mt-1 max-h-[70dvh]', ' overflow-y-auto rounded-xl border border-line bg-white p-1.5 shadow-pop')} style={{ width, maxWidth: 'calc(100vw - 32px)', marginRight: -dx }}>{children(shut)}</div>}</div>
}
export const MenuItem = ({ icon: I, children, danger, ...p }: { icon?: Icon; danger?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" role="menuitem" tabIndex={-1} {...p} className={cx('flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 text-left hover:bg-slate-50 focus:bg-slate-50 disabled:opacity-40', danger && 'text-bad')}>{I && <I size={16} aria-hidden />}{children}</button>

/* Table: sortable, paged, and a stacked card list on phones */
export interface Col<T> { key: string; label: string; cell: (r: T) => ReactNode; sort?: (r: T) => string | number; right?: boolean; hide?: 'lg' | 'xl' | '2xl' }
export function Table<T extends { id: string }>({ rows, cols, size = 10, onRow, empty, init }: { rows: T[]; cols: Col<T>[]; size?: number; onRow?: (r: T) => void; empty: ReactNode; init?: [string, 1 | -1] }) {
  const [sort, setSort] = useState<[string, 1 | -1] | undefined>(init), [pg, setPg] = useState(0)
  const list = useMemo(() => { const c = cols.find(x => x.key === sort?.[0]); return c?.sort ? [...rows].sort((a, b) => { const x = c.sort!(a), y = c.sort!(b); return (x < y ? -1 : x > y ? 1 : 0) * sort![1] }) : rows }, [rows, sort]) // eslint-disable-line
  const pages = Math.max(1, Math.ceil(list.length / size)), p = Math.min(pg, pages - 1), show = list.slice(p * size, p * size + size)
  useLayoutEffect(() => setPg(0), [rows.length])
  if (!rows.length) return <>{empty}</>
  const hid = (c: Col<T>) => c.hide === '2xl' ? 'md:max-2xl:hidden' : c.hide === 'xl' ? 'md:max-xl:hidden' : c.hide === 'lg' ? 'md:max-lg:hidden' : ''
  return <div>
    <div className="scroll max-md:hidden"><table className="w-full border-collapse text-left"><thead><tr className="border-y border-line bg-canvas text-[13px] text-soft">{cols.map(c => <th key={c.key} scope="col" aria-sort={sort?.[0] === c.key ? sort[1] === 1 ? 'ascending' : 'descending' : undefined} className={cx('px-4 py-2 font-medium whitespace-nowrap first:pl-5 last:pr-5', c.right && 'text-right', hid(c))}>{c.sort ? <button type="button" className="inline-flex items-center gap-1 hover:text-ink" onClick={() => setSort([c.key, sort?.[0] === c.key && sort[1] === 1 ? -1 : 1])}>{c.label}{sort?.[0] === c.key && (sort[1] === 1 ? <ArrowUp size={13} aria-hidden /> : <ArrowDown size={13} aria-hidden />)}</button> : c.label || <span className="sr-only">Actions</span>}</th>)}</tr></thead>
      <tbody>{show.map(r => <tr key={r.id} onClick={onRow && (e => { if (!(e.target as HTMLElement).closest('a,button,input,select')) onRow(r) })} className={cx('border-b border-line last:border-0', onRow && 'cursor-pointer hover:bg-canvas')}>{cols.map(c => <td key={c.key} className={cx('px-4 py-3 align-middle first:pl-5 last:pr-5', c.right && 'num text-right', hid(c))}>{c.cell(r)}</td>)}</tr>)}</tbody></table></div>
    <ul className="divide-y divide-line md:hidden">{show.map(r => <li key={r.id} className="space-y-2 px-4 py-3" onClick={onRow && (e => { if (!(e.target as HTMLElement).closest('a,button,input,select')) onRow(r) })}>{cols.map((c, i) => <div key={c.key} className={cx('min-w-0', i > 0 && !!c.label && 'flex items-start justify-between gap-4')}>{i > 0 && c.label && <span className="shrink-0 text-[13px] text-soft">{c.label}</span>}<span className={cx('min-w-0 break-words', i > 0 && c.label && 'text-right')}>{c.cell(r)}</span></div>)}</li>)}</ul>
    {list.length > size && <div className="flex items-center justify-between gap-2 border-t border-line px-5 py-2 text-[13px] text-soft"><span className="num">{p * size + 1}–{Math.min(list.length, (p + 1) * size)} of {list.length}</span><span className="flex"><IconButton icon={ChevronLeft} label="Previous page" disabled={!p} onClick={() => setPg(p - 1)} /><IconButton icon={ChevronRight} label="Next page" disabled={p >= pages - 1} onClick={() => setPg(p + 1)} /></span></div>}
  </div>
}
