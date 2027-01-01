// The no-login version: plans, the free centre and the bar that says what the visitor is looking at.
import { useState, type ReactNode } from 'react'
import { Check as Tick, HeartHandshake, Minus, Plus, Rocket, Users } from 'lucide-react'
import { RequiredNote, Badge, Button, Card, Chips, Field, IconButton, Input, Modal, Note, Page, cx, toast } from '../ui/kit'
import { isSample, startFree, useApp, viewAs, type App } from '../lib/store'
import { FREE, planFor, type PlanId } from '../lib/mode'
import { A, go } from '../router'
import { Picture } from '../ui/visual'
import { roleName } from './logins'

type Kind = 'child' | 'therapist' | 'login' | 'centre'
const PLANS: { id: PlanId; name: string; size: string; price: string; tail?: string; note: string; tint: string }[] = [
  { id: 'free', name: 'Free', size: '3 children and 3 therapists', price: '₹0', note: '6 logins, free', tint: '#F1ECFF' },
  { id: 'forty', name: 'Up to 40', size: '4 to 40 children and therapists', price: '₹2,499', tail: 'only', note: '40 logins in total', tint: '#EAF1FF' },
  { id: 'eighty', name: 'Up to 80', size: '41 to 80 children and therapists', price: '₹3,699', tail: 'only', note: '80 logins in total', tint: '#EDF0FF' },
  { id: 'more', name: 'More than 80', size: 'No upper limit', price: '₹2,499', tail: '+ a charge for each login', note: 'The charge for each login is to be confirmed', tint: '#FFF0FF' },
]
const used = (app: App) => ({ children: app.db.children.length, therapists: app.db.therapists.filter(t => t.status !== 'inactive').length })
/** Why this visitor cannot add one more, or an empty string when there is room. */
export function blocked(app: App, kind: Kind): '' | 'sample' | 'full' {
  if (isSample(app.centreId)) return 'sample'
  const n = used(app); return kind === 'child' && n.children < FREE.children || (kind === 'therapist' || kind === 'login') && n.therapists < FREE.therapists ? '' : 'full'
}
const ADD: Record<Kind, string> = { child: 'add a child', therapist: 'add a therapist', login: 'create a login', centre: 'set up a centre' }

const Count = ({ label, icon: I, n, set }: { label: string; icon: typeof Users; n: number; set: (n: number) => void }) => <div role="group" aria-label={label} className="flex items-center gap-1.5 rounded-xl bg-canvas p-3 sm:gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-white max-[389px]:hidden text-brand-on-tint"><I size={20} aria-hidden /></span><span className="flex-1 font-medium">{label}</span><IconButton icon={Minus} label={`Fewer ${label.toLowerCase()}`} disabled={n < 1} onClick={() => set(n - 1)} /><Input aria-label={`Number of ${label.toLowerCase()}`} type="number" min={0} max={999} className="!w-20 text-center" value={String(n)} onChange={e => set(Math.max(0, Math.min(999, Math.floor(+e.target.value || 0))))} /><IconButton icon={Plus} label={`More ${label.toLowerCase()}`} onClick={() => set(Math.min(999, n + 1))} /></div>

export function Plans({ why }: { why?: string }) {
  const app = useApp(), own = !isSample(app.centreId), kind = why && why in ADD ? why as Kind : undefined, [c, setC] = useState(own ? used(app).children : 6), [t, setT] = useState(own ? used(app).therapists : 4), best = planFor(c, t), [start, setStart] = useState(false), [pay, setPay] = useState('')
  const title = !kind ? 'Plans' : own ? 'Your free plan is full' : 'Do you like it? Make it yours', mine = app.centres.find(x => !isSample(x.id))
  return <Page title={title} sub={!kind ? 'Plans differ by how many children and therapists you have.' : own ? `Free has room for ${FREE.children} children and ${FREE.therapists} therapists. Choose a bigger plan to ${ADD[kind]}.` : `This is a sample centre. To ${ADD[kind]}, start your own centre free or choose a plan.`} actions={<Button to="home">Keep exploring</Button>}>
    <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">{PLANS.map(p => { const on = p.id === best, now = own && p.id === 'free'; return <li key={p.id} className={cx('flex flex-col rounded-2xl border-2 bg-white p-5 shadow-card', on ? 'border-brand' : 'border-line')}>
      <div className="flex min-h-7 flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">{p.name}</h2>{now ? <Badge tone="ok">Your plan now</Badge> : on && <Badge tone="brand">{`Fits ${c + t} people`}</Badge>}</div>
      <p className="num mt-3 text-[32px] leading-tight font-semibold tracking-tight">{p.price} {p.tail && <span className="text-base font-medium tracking-normal text-soft">{p.tail}</span>}</p>
      <ul className="mt-4 flex-1 space-y-2 rounded-xl p-3" style={{ background: p.tint }}>{[p.size, p.note].map(x => <li key={x} className="flex gap-2"><Tick size={17} className="mt-0.5 shrink-0 text-brand" aria-hidden />{x}</li>)}</ul>
      <Button v={on ? 'primary' : 'secondary'} className="mt-4 w-full" onClick={() => p.id !== 'free' ? setPay(p.name) : own ? go('home') : mine ? viewAs(mine.admin, mine.id) : setStart(true)}>{p.id !== 'free' ? `Choose ${p.name.toLowerCase()}` : own || mine ? 'Open my centre' : 'Start free'}</Button></li> })}</ul>
    <Card title="Which plan fits?" sub="Count children and therapists together"><div className="grid gap-3 md:grid-cols-2"><Count label="Children" icon={Users} n={c} set={setC} /><Count label="Therapists" icon={HeartHandshake} n={t} set={setT} /></div><p aria-live="polite" className="mt-4 text-base font-medium">{c + t} in all. The “{PLANS.find(p => p.id === best)!.name}” plan fits.</p></Card>
    {start && <Start onClose={() => setStart(false)} />}
    {pay && <Modal title={`${pay} plan`} onClose={() => setPay('')} footer={<><Button onClick={() => setPay('')}>Back to plans</Button>{!own && !mine && <Button v="primary" onClick={() => { setPay(''); setStart(true) }}>Start free now</Button>}</>}><div className="space-y-3"><p>Online payment is not connected yet, so this plan cannot be bought here. Nothing was charged and nothing was ordered.</p>{!own && !mine && <p>You can start your own centre free today, with {FREE.children} children and {FREE.therapists} therapists.</p>}</div></Modal>}</Page>
}
function Start({ onClose }: { onClose: () => void }) {
  const ALL = ['Occupational therapy', 'Speech therapy', 'ABA', 'Special education', 'Physiotherapy'], [f, sf] = useState({ centre: '', you: '', cats: ALL.slice(0, 2) }), [t, st] = useState(false), eC = !f.centre.trim() && 'Enter the centre name', eY = !f.you.trim() && 'Enter your name', eK = !f.cats.length && 'Choose at least one therapy'
  const save = () => { st(true); if (eC || eY || eK) return; startFree(f.centre.trim(), f.you.trim(), f.cats); onClose(); toast(`${f.centre.trim()} is ready`); go('dashboard') }
  return <Modal title="Start your own centre, free" onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button v="primary" icon={Rocket} onClick={save}>Start free</Button></>}><div className="space-y-4"><div className="flex items-center gap-4"><Picture name="climb" size={72} /><p>Your centre starts empty. You can add {FREE.children} children and {FREE.therapists} therapists.</p></div><RequiredNote /><Field label="Centre name" req error={t && eC}><Input value={f.centre} onChange={e => sf({ ...f, centre: e.target.value })} /></Field><Field label="Your name" req error={t && eY}><Input value={f.you} onChange={e => sf({ ...f, you: e.target.value })} /></Field><Field label="Therapies" req error={t && eK}><Chips multi label="Therapies" options={ALL} value={f.cats} set={cats => sf({ ...f, cats })} /></Field><Note tone="warn">This is a trial. It has no sign-in and saves only in this browser, so use made-up names, not real children.</Note></div></Modal>
}

/** Always visible in the no-login version. */
const ROLES: [string, string][] = [['U01', 'Administrator'], ['U02', 'Therapist'], ['U05', 'Senior therapist'], ['U12', 'Program manager'], ['U13', 'Front desk'], ['U14', 'HR']]
export function ExploreBar() {
  const app = useApp(), own = !isSample(app.centreId), mine = app.centres.find(x => !isSample(x.id)), n = used(app), Opt = ([v, l]: [string, string]) => <option key={v} value={v}>{l}</option>
  const text: ReactNode = own ? app.isAdmin ? <><b className="font-semibold">Free plan<span className="max-sm:hidden">:</span></b><span className="max-sm:hidden"> {n.children} of {FREE.children} children, {n.therapists} of {FREE.therapists} therapists. Use made-up names.</span></> : <b className="font-semibold">Free plan</b> : <><b className="font-semibold">Sample<span className="max-sm:hidden"> centre.</span></b> <span className="max-md:hidden">Everyone here is made up. Look around and try anything.</span></>
  return <div role="region" aria-label="Exploring" className="flex shrink-0 items-center gap-2 border-b sm:gap-x-4 border-peri bg-[#F1ECFF] px-3 py-2 sm:px-6"><p className="min-w-0 text-[13px] max-sm:shrink-0 max-sm:whitespace-nowrap sm:flex-1">{text}</p>
    <label className="flex min-w-0 items-center gap-1.5 text-[13px] max-sm:flex-1 max-sm:justify-end sm:gap-2"><span className="whitespace-nowrap">View as</span><select className="input sm min-w-0 text-ellipsis max-sm:!pr-7 max-sm:!pl-2.5 sm:!w-44" value={app.user.id} onChange={e => { const id = e.target.value; if (id === 'sample') viewAs('U01', 'YC1'); else if (id === 'own') viewAs(mine!.admin, mine!.id); else viewAs(id) }}>{own ? <><optgroup label="My centre">{app.mates.map(u => Opt([u.id, u.role === 'admin' ? 'Administrator' : u.name]))}</optgroup><optgroup label="Sample"><option value="sample">Back to the sample centre</option></optgroup></> : <><optgroup label="Sample centre">{ROLES.map(Opt)}{!ROLES.some(x => x[0] === app.user.id) && Opt([app.user.id, roleName(app.user)])}</optgroup>{mine && <optgroup label="Mine"><option value="own">My own centre</option></optgroup>}</>}</select></label>
    <A to="plans" className="inline-flex h-9 shrink-0 items-center rounded-[10px] bg-brand px-3 whitespace-nowrap sm:px-3.5 text-[13px] font-semibold text-white hover:bg-brandh">See plans</A></div>
}
