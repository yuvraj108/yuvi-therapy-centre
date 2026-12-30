// Records. On claude.ai they go to the person's own private space in the artifact's database; anywhere else they stay in this browser.
import { useSyncExternalStore } from 'react'
import { ALL, AREA_LIST, type Answers } from './questions'

export interface Child { kind: 'child'; id: string; name: string; dob: string; parent: string; relation: string; reason: string; created: string }
export interface Form { kind: 'form'; id: string; childId: string; by: string; relation: string; how: 'parent' | 'staff' | 'link'; created: string; /** Day the last answer was given. */ answered?: string; answers: Answers; notes: Record<string, string>; strengths: string; needs: string; plan: string; /** Day the therapist finished it. It cannot be changed after that. */ done?: string }
export interface Centre { kind: 'centre'; id: 'centre'; name: string; therapist: string }
export type Rec = Child | Form | Centre
type Docs = Record<string, Rec>
interface State { docs: Docs; ready: boolean; slow: boolean; where: 'account' | 'browser' | 'nowhere'; unsaved: boolean }

const KEY = 'sensory.v1'
let state: State = { docs: {}, ready: false, slow: false, where: 'browser', unsaved: false }
const subs = new Set<() => void>(), set = (p: Partial<State>) => { state = { ...state, ...p }; subs.forEach(f => f()) }
export const useStore = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => state)
export const rec = <T extends Rec>(id: string) => state.docs[id] as T | undefined
export const newId = (p: string) => p + Array.from(crypto.getRandomValues(new Uint8Array(8)), b => (b % 36).toString(36)).join('')
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

/* The parts of the claude.ai page service used here */
interface Snap { docs: { id: string; data(): Record<string, unknown> | undefined }[]; metadata: { fromCache: boolean } }
interface Ref { set(d: object): Promise<void>; delete(): Promise<void> }
interface Coll { doc(id: string): Ref; onSnapshot(next: (s: Snap) => void, error: (e: { code: string }) => void): () => void }
type Use = (n: string) => Promise<unknown>
export const hosted = () => !!(window as unknown as { claude?: { use?: Use } }).claude?.use
let coll: Coll | null = null

const readLocal = (): Docs => { try { return clean(JSON.parse(localStorage.getItem(KEY) ?? '{}')) } catch { return {} } }
export async function start() {
  const use = (window as unknown as { claude?: { use?: Use } }).claude?.use
  if (!use) return local()
  const slow = setTimeout(() => set({ slow: true }), 10000), done = () => { clearTimeout(slow) }
  try {
    const [db, user] = await Promise.all([use('db'), use('user')]) as [{ collection(p: string): Coll } | null, { id(): Promise<string | null> } | null]
    const uid = await user?.id()
    if (!db || !uid) { done(); return local() }
    const c = db.collection(`data/users/${uid}`)
    // Nothing can be changed until the saved records have been read, so an old or empty view can never replace them.
    c.onSnapshot(s => {
      if (s.metadata.fromCache && !state.ready) return
      done(); coll = c; const docs = clean(Object.fromEntries(s.docs.map(d => [d.id, d.data()])))
      for (const [id, r] of queue) if (r) docs[id] = r; else delete docs[id]
      set({ docs, ready: true, slow: false, where: 'account' })
    }, () => { done(); if (state.ready) set({ unsaved: true }); else set({ slow: true }) })
  } catch { done(); set({ slow: true }) }
}
function local() {
  let ok = true; try { localStorage.setItem(KEY + '.test', '1'); localStorage.removeItem(KEY + '.test') } catch { ok = false }
  addEventListener('storage', e => { if (e.key === KEY) set({ docs: readLocal() }) })
  set({ docs: readLocal(), ready: true, slow: false, where: ok ? 'browser' : 'nowhere' })
}

/* Writing: one at a time for each record, always the newest version */
const queue = new Map<string, Rec | null>(), busy = new Set<string>()
const put = (id: string, r: Rec | null) => {
  const docs = { ...state.docs }; if (r) docs[id] = r; else delete docs[id]
  if (coll) { set({ docs }); queue.set(id, r); void flush(id); return }
  try { const d = readLocal(); if (r) d[id] = r; else delete d[id]; localStorage.setItem(KEY, JSON.stringify(d)); set({ docs, unsaved: false }) } catch { set({ docs, unsaved: true }) }
}
async function flush(id: string) {
  if (busy.has(id)) return; busy.add(id)
  for (let tries = 0; queue.has(id);) {
    await new Promise(f => setTimeout(f, 250)); const r = queue.get(id)!
    try { if (r) await coll!.doc(id).set(r); else await coll!.doc(id).delete(); if (queue.get(id) === r) queue.delete(id); tries = 0; if (!queue.size && state.unsaved) set({ unsaved: false }) }
    catch { if (++tries > 2) { set({ unsaved: true }); break } await new Promise(f => setTimeout(f, 800 + Math.random() * 800)) }
  }
  busy.delete(id)
}
export const retry = () => { if (coll) queue.forEach((_, id) => void flush(id)); else try { localStorage.setItem(KEY, JSON.stringify({ ...readLocal(), ...state.docs })); set({ unsaved: false }) } catch { /* still full */ } }
addEventListener('beforeunload', e => { if (queue.size) e.preventDefault() })
export const save = (r: Rec) => put(r.id, r)
export const patchForm = (id: string, p: Partial<Form>) => { const f = rec<Form>(id); if (f && !f.done) save({ ...f, ...p }) }
export const remove = (id: string) => { Object.values(state.docs).forEach(r => { if (r.kind === 'form' && r.childId === id) put(r.id, null) }); put(id, null) }

/* Checking anything that comes from storage, a backup file or a link */
const str = (v: unknown, n = 4000) => typeof v === 'string' ? v.slice(0, n) : '', day = (v: unknown) => /^\d{4}-\d\d-\d\d$/.test(str(v)) ? str(v) : ''
export const cleanAnswers = (v: unknown): Answers => Object.fromEntries(ALL.flatMap(q => { const n = (v as Answers | null)?.[q.id]; return Number.isInteger(n) && n! >= 0 && n! <= 5 ? [[q.id, n!]] : [] }))
export const cleanNotes = (v: unknown): Record<string, string> => Object.fromEntries(AREA_LIST.flatMap(s => { const t = str((v as Record<string, unknown> | null)?.[s.id], 1000); return t ? [[s.id, t]] : [] }))
export function clean(v: unknown): Docs {
  const out: Docs = {}
  for (const [id, x] of Object.entries((v ?? {}) as Record<string, Record<string, unknown> | undefined>)) {
    if (!x || !/^[a-z0-9]+$/.test(id)) continue
    if (x.kind === 'child' && str(x.name) && day(x.dob)) out[id] = { kind: 'child', id, name: str(x.name, 80), dob: day(x.dob), parent: str(x.parent, 80), relation: str(x.relation, 40), reason: str(x.reason), created: day(x.created) || today() }
    else if (x.kind === 'form' && str(x.childId)) out[id] = { kind: 'form', id, childId: str(x.childId), by: str(x.by, 80), relation: str(x.relation, 40), how: x.how === 'staff' || x.how === 'link' ? x.how : 'parent', created: day(x.created) || today(), answers: cleanAnswers(x.answers), notes: cleanNotes(x.notes), strengths: str(x.strengths), needs: str(x.needs), plan: str(x.plan), ...(day(x.answered) && { answered: day(x.answered) }), ...(day(x.done) && { done: day(x.done) }) }
    else if (id === 'centre') out.centre = { kind: 'centre', id: 'centre', name: str(x.name, 80), therapist: str(x.therapist, 80) }
  }
  return out
}
/** Adds records from a backup. A record that is already here is kept as it is. */
export function restore(text: string) { const all = clean((JSON.parse(text) as { records?: unknown }).records); const add = Object.values(all).filter(r => !state.docs[r.id] && (r.kind !== 'form' || all[r.childId] || state.docs[r.childId])); add.forEach(save); return { added: add.length, found: Object.keys(all).length } }
export const backup = () => new Blob([JSON.stringify({ app: 'sensory-assessment', saved: today(), records: state.docs }, null, 1)], { type: 'application/json' })

/* Links. Everything after # stays on the phone: a browser never sends it to the website. */
const enc = (o: unknown) => { let s = ''; for (const b of new TextEncoder().encode(JSON.stringify(o))) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }
const dec = (s: string): Record<string, unknown> | null => { try { const o: unknown = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))); return o && typeof o === 'object' ? o as Record<string, unknown> : null } catch { return null } }
const WEB = 'https://yuvraj108.github.io/yuvi-therapy-centre/sensory/', base = () => hosted() || !location.protocol.startsWith('http') ? WEB : location.href.split('#')[0]
export interface Ask { id: string; child: string; parent: string; from: string }
export const askLink = (a: Ask) => `${base()}#ask--${enc({ i: a.id, c: a.child, p: a.parent, f: a.from })}`
export const readAsk = (code: string): Ask | null => { const o = dec(code); return o && /^[a-z0-9]+$/.test(str(o.i)) && str(o.c) ? { id: str(o.i, 40), child: str(o.c, 40), parent: str(o.p, 80), from: str(o.f, 80) } : null }
export interface Reply { id: string; answers: Answers; notes: Record<string, string>; day: string }
export const replyLink = (r: Reply) => `${base()}#answers--${enc({ i: r.id, a: ALL.map(q => r.answers[q.id]).join(''), n: r.notes, d: r.day })}`
/** Takes a link, a bare code or a whole pasted message. */
export function readReply(text: string): Reply | null {
  const o = dec(text.match(/answers--([\w-]+)/)?.[1] ?? text.trim()), a = str(o?.a)
  return o && /^[a-z0-9]+$/.test(str(o.i)) && a.length === ALL.length && /^[0-5]+$/.test(a) ? { id: str(o.i, 40), answers: Object.fromEntries(ALL.map((q, i) => [q.id, +a[i]])), notes: cleanNotes(o.n), day: day(o.d) || today() } : null
}
