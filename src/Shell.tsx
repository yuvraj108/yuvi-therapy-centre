import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { BarChart3, Bell, Building2, CalendarCheck, CalendarDays, Check, ChevronDown, ChevronsLeft, ClipboardCheck, ClipboardList, FileText, HeartHandshake, LayoutDashboard, LogOut, Menu as MenuIcon, MessagesSquare, NotebookPen, Plus, RotateCcw, Search, Settings2, Target, TrendingUp, KeyRound, UserRound, Users, X } from 'lucide-react'
import { A, go, useRoute } from './router'
import { Avatar, IconButton, Menu, MenuItem, confirmDo, cx, toast, type Icon } from './ui/kit'
import { resetDemo, useSaveFailed, set, signOut, useApp, type App, type Perm } from './lib/store'
import { TODAY, fmt } from './lib/date'
import { reportName } from './lib/logic'
import { roleName } from './pages/logins'
import { ExploreBar } from './pages/plans'
import { EXPLORE } from './lib/mode'
import { Assist } from './assist'

type Item = { label: string; icon: Icon; to: string; also?: string[]; kids?: [string, string, Perm?][]; need?: Perm; owner?: boolean }
/** A heading and its items. The office menu is grouped by how often the work is done; therapists have a short list and need no headings. */
type Group = [string, Item[]]
const ADMIN: Group[] = [
  ['Daily operations', [
    { label: 'Dashboard', icon: LayoutDashboard, to: 'dashboard', need: 'records' },
    { label: 'Calendar', icon: CalendarDays, to: 'calendar', need: 'schedule' },
    { label: 'Attendance', icon: CalendarCheck, to: 'attendance' },
    { label: 'Messages', icon: MessagesSquare, to: 'messages' },
    { label: 'Sessions', icon: NotebookPen, to: 'sessions', need: 'records', also: ['session', 'session-notes', 'session-goals', 'session-review'] },
    { label: 'Children', icon: Users, to: 'children', need: 'allChildren', also: ['child', 'child-new', 'child-edit', 'child-history', 'child-team', 'child-attendance', 'child-documents'] },
  ]],
  ['Clinical', [
    { label: 'Assessments', icon: ClipboardCheck, to: 'assessments', need: 'records', also: ['assessment-run', 'assessment-result', 'assessment-history', 'assessment-report', 'assessment-builder'], kids: [['Overview', 'assessments'], ['Library', 'assessment-library']] },
    { label: 'Goals & progress', icon: Target, to: 'goals', need: 'records', also: ['progress-daily', 'progress-weekly', 'progress-monthly', 'progress-quarterly'], kids: [['Goals', 'goals'], ['Progress', 'progress']] },
    { label: 'Reports', icon: FileText, to: 'reports', need: 'records', also: ['report', 'report-new'], kids: [['Overview', 'reports'], ['Family reports', 'family-report'], ['Approval', 'report-approval'], ['History', 'report-history'], ['Export centre', 'exports']] },
  ]],
  ['Centre & admin', [
    { label: 'Centre overview', icon: BarChart3, to: 'centre-overview', need: 'analytics' },
    { label: 'Therapists', icon: HeartHandshake, to: 'therapists', also: ['therapist', 'therapist-new'], kids: [['Directory', 'therapists'], ['Workload', 'workload', 'schedule']] },
    // Who can sign in, and what each person may do, sit together.
    { label: 'Logins & roles', icon: KeyRound, to: 'users', kids: [['Logins', 'users', 'staff'], ['Permissions', 'permissions', 'team']] },
    { label: 'Settings', icon: Settings2, to: 'centre-profile', owner: true, kids: [['Centre and branding', 'centre-profile'], ['Therapies', 'services'], ['Sessions', 'session-settings'], ['Report templates', 'report-templates'], ['Notifications', 'notification-settings'], ['Security and audit', 'security']] },
  ]],
]
const THER: Item[] = [
  { label: 'My dashboard', icon: LayoutDashboard, to: 'my-dashboard' }, { label: 'My children', icon: Users, to: 'my-children', also: ['child', 'child-history', 'child-team', 'child-attendance', 'child-documents'] },
  { label: 'My schedule', icon: CalendarDays, to: 'my-schedule' }, { label: 'Attendance', icon: CalendarCheck, to: 'attendance' }, { label: 'Messages', icon: MessagesSquare, to: 'messages' }, { label: 'Assessments', icon: ClipboardCheck, to: 'assessments', also: ['assessment-run', 'assessment-result', 'assessment-history', 'assessment-report', 'assessment-builder'], kids: [['Overview', 'assessments'], ['Library', 'assessment-library']] },
  { label: 'Daily sessions', icon: ClipboardList, to: 'sessions', also: ['session', 'session-notes', 'session-goals', 'session-review'] }, { label: 'My goals', icon: Target, to: 'goals' },
  { label: 'Progress', icon: TrendingUp, to: 'progress', also: ['progress-daily', 'progress-weekly', 'progress-monthly', 'progress-quarterly'] },
  { label: 'Reports', icon: FileText, to: 'reports', also: ['report', 'report-new'], kids: [['Overview', 'reports'], ['Family reports', 'family-report'], ['Approval', 'report-approval', 'approve'], ['History', 'report-history'], ['Export centre', 'exports', 'download']] },
]
export const Logo = ({ size = 32, text = true }: { size?: number; text?: boolean }) => <span className="flex items-center gap-2.5"><svg width={size} height={size} viewBox="0 0 32 32" aria-hidden><rect width="32" height="32" rx="9" fill="#6356C7" /><path d="M9 9.5 16 18M23 9.5 13.5 23" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" /><circle cx="22.8" cy="22" r="2.4" fill="#FFD6FF" /></svg>{text && <span className="text-xl font-bold tracking-tight">YUVi</span>}</span>

/** What this login may open. A parent whose first page is closed to them leads to the first one that is open. */
const menuFor = (app: App): Group[] => (app.isAdmin ? ADMIN : [['', THER]] as Group[]).map(([g, l]): Group => [g, l.filter(i => (!i.need || app.can(i.need)) && (!i.owner || app.owner)).map(i => { const kids = i.kids?.filter(k => !k[2] || app.can(k[2])); return { ...i, kids, to: kids?.length ? kids[0][1] : i.to } }).filter(i => !i.kids || i.kids.length)]).filter(g => g[1].length)

function Nav({ app, slim, done }: { app: App; slim?: boolean; done?: () => void }) {
  const { name } = useRoute(), base = useId(), on = (i: Item) => i.to === name || i.also?.includes(name) || i.kids?.some(k => k[1] === name)
  const row = (i: Item) => { const act = !!on(i), kids = (i.kids?.length ?? 0) > 1 ? i.kids : undefined, open = act && !!kids && !slim, sub = `${base}${i.to}`; return <li key={i.label}>
    <A to={i.to} onClick={done} title={slim ? i.label : undefined} aria-current={i.to === name ? 'page' : undefined} aria-expanded={kids && !slim ? open : undefined} aria-controls={open ? sub : undefined} className={cx('flex h-10 items-center gap-3 rounded-[10px] px-3 font-medium transition-colors', slim && 'justify-center', act ? 'bg-peri/22 text-brand-on-tint' : 'text-slate-600 hover:bg-slate-50 hover:text-ink')}><i.icon size={18} aria-hidden className="shrink-0" /><span className={slim ? 'sr-only' : 'flex-1 truncate'}>{i.label}</span>{kids && !slim && <ChevronDown size={14} aria-hidden className={cx('transition-transform', !open && '-rotate-90')} />}</A>
    {open && <ul id={sub} className="anim-fade mt-0.5 mb-1 ml-[21px] border-l border-peri pl-3">{kids.map(([l, to]) => <li key={to}><A to={to} onClick={done} aria-current={to === name ? 'page' : undefined} className={cx('flex min-h-9 items-center rounded-lg px-2.5 text-[13px]', to === name ? 'font-semibold text-brand-on-tint' : 'text-soft hover:bg-slate-50 hover:text-ink')}>{l}</A></li>)}</ul>}</li> }
  return <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-2">{menuFor(app).map(([g, l], n) => <div key={g || 'all'} className={cx(n > 0 && (slim ? 'mt-2 border-t border-line pt-2' : 'mt-3'))}>{g && !slim && <h2 id={base + n} className="px-3 pb-1 text-xs font-semibold text-soft">{g}</h2>}<ul className="space-y-0.5" aria-label={slim && g ? g : undefined} aria-labelledby={g && !slim ? base + n : undefined}>{l.map(row)}</ul></div>)}</nav>
}

function GlobalSearch({ app, close }: { app: App; close?: () => void }) {
  const [q, setQ] = useState(''), [open, setOpen] = useState(false), [at, setAt] = useState(0), ref = useRef<HTMLDivElement>(null), inp = useRef<HTMLInputElement>(null)
  const hits = useMemo(() => {
    const s = q.trim().toLowerCase(); if (s.length < 2) return []
    const m = (...x: string[]) => x.some(v => v.toLowerCase().includes(s)), nm = (id: string) => app.db.children.find(c => c.id === id)?.name ?? '', out: { g: string; t: string; d: string; to: string }[] = []
    out.push(...app.db.children.filter(c => m(c.name, c.id)).slice(0, 5).map(c => ({ g: 'Children', t: c.name, d: c.id, to: `child--${c.id}` })))
    if (app.isAdmin) out.push(...app.db.therapists.filter(t => m(t.name, t.focus)).slice(0, 4).map(t => ({ g: 'Therapists', t: t.name, d: t.focus, to: `therapist--${t.id}` })))
    out.push(...app.db.assessments.filter(a => m(nm(a.childId), app.db.templates.find(t => t.id === a.templateId)?.title ?? '')).slice(-4).map(a => ({ g: 'Assessments', t: app.db.templates.find(t => t.id === a.templateId)?.title ?? '', d: `${nm(a.childId)}, ${a.label.toLowerCase()}`, to: a.status === 'completed' ? `assessment-result--${a.id}` : `assessment-run--${a.id}` })))
    out.push(...app.db.reports.filter(r => m(nm(r.childId), r.type, r.id)).slice(0, 4).map(r => ({ g: 'Reports', t: reportName(r), d: nm(r.childId), to: `report--${r.id}` }))); return out
  }, [q, app])
  useEffect(() => { const f = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }, k = (e: KeyboardEvent) => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) { e.preventDefault(); inp.current?.focus() } }; document.addEventListener('mousedown', f); document.addEventListener('keydown', k); return () => { document.removeEventListener('mousedown', f); document.removeEventListener('keydown', k) } }, [])
  const typed = q.trim().length, pick = (to: string) => { setQ(''); setOpen(false); go(to); close?.() }
  return <div ref={ref} className="relative w-full"><Search size={16} aria-hidden className="absolute top-1/2 left-3 -translate-y-1/2 text-soft" /><input ref={inp} role="combobox" aria-expanded={open && typed > 1} aria-controls={open && typed > 1 ? 'gs' : undefined} aria-activedescendant={open && hits[at] ? `gs-${at}` : undefined} aria-describedby={open && typed === 1 ? 'gs-hint' : undefined} aria-label="Search children, therapists, assessments and reports" type="search" value={q} placeholder={app.isAdmin ? 'Search children, therapists, reports' : 'Search my children and reports'} className="input sm" style={{ paddingLeft: 36, background: '#F8FAFC' }} onFocus={() => setOpen(true)} onChange={e => { setQ(e.target.value); setOpen(true); setAt(0) }} onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); setAt(Math.min(hits.length - 1, at + 1)) } if (e.key === 'ArrowUp') { e.preventDefault(); setAt(Math.max(0, at - 1)) } if (e.key === 'Enter' && hits[at]) pick(hits[at].to); if (e.key === 'Escape') setOpen(false) }} />
    {open && typed === 1 && <p id="gs-hint" role="status" className="absolute inset-x-0 top-full z-40 mt-1.5 rounded-xl border border-line bg-white px-4 py-3 text-soft shadow-pop">Type 2+ characters to search</p>}
    {open && typed > 1 && <div id="gs" role="listbox" className="anim-pop absolute inset-x-0 top-full z-40 mt-1.5 max-h-[60dvh] overflow-y-auto rounded-xl border border-line bg-white p-1.5 shadow-pop">{!hits.length && <p className="p-3 text-soft">No results for “{q}”.</p>}{hits.map((h, i) => <div key={h.to + i}>{hits[i - 1]?.g !== h.g && <div className="px-3 pt-2 pb-1 text-[13px] text-soft">{h.g}</div>}<button type="button" id={`gs-${i}`} role="option" aria-selected={i === at} onMouseEnter={() => setAt(i)} onClick={() => pick(h.to)} className={cx('flex min-h-10 w-full items-center justify-between gap-3 rounded-lg px-3 text-left', i === at && 'bg-peri/22')}><span className="truncate font-medium">{h.t}</span><span className="shrink-0 truncate text-[13px] text-soft">{h.d}</span></button></div>)}</div>}</div>
}

export function Shell({ children }: { children: React.ReactNode }) {
  const app = useApp(), { hash } = useRoute(), [slim, setSlim] = useState(false), [drawer, setDrawer] = useState(false), [find, setFind] = useState(false), main = useRef<HTMLElement>(null), centre = app.db.centres.find(c => c.id === app.centreId), failed = useSaveFailed()
  useEffect(() => { main.current?.scrollTo(0, 0); setDrawer(false) }, [hash])
  useEffect(() => { if (!drawer) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false); document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k) }, [drawer])
  const foot = (s?: boolean) => !s && <div className="border-t border-line p-3 text-[13px] text-soft"><div className="rounded-xl bg-powder/22 px-3 py-2.5"><b className="block font-semibold text-ink">Demo day: {fmt(TODAY)}</b>Sample data, saved in this browser only.</div></div>
  return <div className="flex h-full overflow-hidden">
    <a href="#main" onClick={e => { e.preventDefault(); main.current?.focus() }} className="fixed top-2 left-2 z-[70] -translate-y-20 rounded-lg bg-ink px-3 py-2 text-white focus:translate-y-0">Skip to content</a>
    <aside className={cx('hidden shrink-0 flex-col border-r border-line bg-white transition-[width] duration-200 lg:flex', slim ? 'w-[72px]' : 'w-[248px]')}><div className={cx('flex h-16 items-center', slim ? 'justify-center' : 'justify-between pr-2 pl-5')}>{slim ? <button type="button" aria-label="Expand sidebar" title="Expand sidebar" onClick={() => setSlim(false)}><Logo text={false} /></button> : <><A to="home" aria-label="YUVi home"><Logo /></A><IconButton icon={ChevronsLeft} label="Collapse sidebar" onClick={() => setSlim(true)} /></>}</div><Nav app={app} slim={slim} />{foot(slim)}</aside>
    {drawer && <div className="anim-fade fixed inset-0 z-50 bg-slate-900/35 lg:hidden" onMouseDown={e => e.target === e.currentTarget && setDrawer(false)}><aside aria-label="Navigation" className="anim-slide flex h-full w-[270px] flex-col bg-white shadow-pop"><div className="flex h-16 items-center justify-between pr-2 pl-5"><Logo /><IconButton icon={X} label="Close menu" onClick={() => setDrawer(false)} /></div><Nav app={app} done={() => setDrawer(false)} />{foot()}</aside></div>}
    <div className="flex min-w-0 flex-1 flex-col">
      {EXPLORE && <ExploreBar />}
      <header className="relative z-30 flex h-16 shrink-0 items-center gap-1.5 border-b border-line bg-white px-3 sm:gap-2 sm:px-6"><IconButton icon={MenuIcon} label="Open menu" className="lg:hidden" onClick={() => setDrawer(true)} />
        <div className="hidden max-w-md flex-1 sm:block"><GlobalSearch app={app} /></div><span className="flex-1 sm:hidden"><Logo size={28} /></span><span className="hidden flex-1 sm:block" />
        <IconButton icon={Search} label="Search" className="sm:hidden" onClick={() => setFind(!find)} />
        {app.owner && <Menu label="Centre" width={290} button={p => <button type="button" {...p} aria-label="Centre" title={centre?.name} className="hidden h-10 max-w-60 items-center gap-2 rounded-[10px] border border-border-input xl:max-w-xs px-3 text-[13px] font-medium hover:bg-slate-50 md:flex"><Building2 size={16} className="shrink-0 text-brand" aria-hidden /><span className="truncate">{centre?.name}</span><ChevronDown size={14} aria-hidden /></button>}>{close => <>{app.db.centres.map(c => <MenuItem key={c.id} icon={Building2} onClick={() => { close(); set({ centreId: c.id, recent: [] }); go('dashboard') }}><span className="flex-1">{c.name}</span>{c.id === app.centreId && <Check size={16} className="text-brand" aria-label="Current" />}</MenuItem>)}<MenuItem icon={Plus} onClick={() => { close(); go('onboarding') }}>Set up another centre</MenuItem></>}</Menu>}
        <A to="messages" aria-label={`Messages, ${app.unseen.length} unread`} title="Messages" className="relative grid size-10 shrink-0 place-items-center rounded-[10px] text-soft hover:bg-slate-100 hover:text-ink"><MessagesSquare size={18} aria-hidden />{app.unseen.length > 0 && <span className="num absolute top-1 right-0.5 min-w-4 rounded-full bg-brand px-1 text-center text-xs leading-4 font-medium text-white">{app.unseen.length > 99 ? '99+' : app.unseen.length}</span>}</A>
        <A to="notifications" aria-label={`Notifications, ${app.unread} unread`} title="Notifications" className="relative grid size-10 shrink-0 place-items-center rounded-[10px] text-soft hover:bg-slate-100 hover:text-ink"><Bell size={18} aria-hidden />{app.unread > 0 && <span className="num absolute top-1 right-0.5 min-w-4 rounded-full bg-brand px-1 text-center text-xs leading-4 font-medium text-white">{app.unread > 99 ? '99+' : app.unread}</span>}</A>
        <Menu label="Account" width={300} button={p => <button type="button" {...p} aria-label="Account menu" className="flex h-11 items-center gap-2 rounded-[10px] px-1.5 text-left hover:bg-slate-50"><Avatar name={app.user.name} src={app.user.profile?.photo} size={34} /><span className="hidden leading-tight xl:block"><span className="block font-medium">{app.user.name}</span><span className="block text-xs text-soft">{roleName(app.user)}</span></span><ChevronDown size={14} className="text-soft" aria-hidden /></button>}>{close => <><MenuItem icon={UserRound} onClick={() => { close(); go('profile') }}>My profile</MenuItem>{!EXPLORE && <MenuItem icon={KeyRound} onClick={() => { close(); go('reset-password') }}>Change password</MenuItem>}<div className="mt-1 border-t border-line pt-1">{app.owner && <MenuItem icon={RotateCcw} onClick={() => { close(); confirmDo({ title: 'Reset the demo?', text: EXPLORE ? 'Everything you added or changed in this browser will be removed, including your own centre.' : 'Everything you added or changed in this browser will be removed, including new logins. The first passwords work again.', yes: 'Reset demo', danger: true, run: () => { resetDemo(); go('home'); toast('Sample data restored') } }) }}>Reset sample data</MenuItem>}{!EXPLORE && <MenuItem icon={LogOut} onClick={() => { close(); signOut(); go('login') }}>Sign out</MenuItem>}</div></>}</Menu>
      </header>
      {find && <div className="anim-fade border-b border-line bg-white p-3 sm:hidden"><GlobalSearch app={app} close={() => setFind(false)} /></div>}
      {failed && <div role="alert" className="bg-red-50 px-6 py-2 text-[13px] text-bad">Changes could not be saved in this browser. They will be lost when you close the page.</div>}
      <main id="main" ref={main} tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto p-4 pb-20 outline-none sm:p-6 lg:p-7">{children}</main>
    </div>
    <Assist />
  </div>
}
