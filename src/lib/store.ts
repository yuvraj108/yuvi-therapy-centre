// Prototype store. Seed data plus the visitor's own changes, kept in this browser only.
// Reads go through scope(), which applies the same centre / role / assignment rules that
// supabase/migrations/0002_rls.sql enforces on a real database.
import { useSyncExternalStore } from 'react'
import { SEED_CREDS, hashPassword, type Cred } from './creds.ts'
import { defaultPerms, makeCategories, makeSettings, makeTemplates, seed } from './seed.ts'
import { EXPLORE } from './mode.ts'
import { chosen } from './faces.ts'
import { NOW, TODAY, addDays, addMonths, fmt, monthStart, quarterStart, weekStart } from './date.ts'
import { daysUntil, needsNotes, noOutcome, reportName, reportsDue, weekDue, weekLoad } from './logic.ts'
import type { Audit, Centre, Coll, DB, Message, Permissions, Session, Settings, User } from './types.ts'

export interface State { v?: number; db: DB; perms: Record<string, Permissions>; read: string[]; userId: string | null; centreId: string; drafts: Record<string, unknown>; recent: string[]; creds: Record<string, Cred>; locks: Record<string, { n: number; at: number }>; asks: string[] }
// Its own place in the browser, so this version and the earlier ones never touch each other’s records.
const KEY = EXPLORE ? 'yuvi.two.explore' : 'yuvi.two', base = seed()
export const isSample = (centreId: string) => base.db.centres.some(c => c.id === centreId)
const baseMap = Object.fromEntries(Object.entries(base.db).map(([k, l]) => [k, new Map((l as { id: string }[]).map(x => [x.id, x]))])) as Record<Coll, Map<string, unknown>>
const fresh = (): State => ({ db: base.db, perms: base.perms, read: [], userId: EXPLORE ? 'U01' : null, centreId: 'YC1', drafts: {}, recent: [], creds: SEED_CREDS, locks: {}, asks: [] })

function load(): State {
  const s = fresh()
  try {
    const raw = localStorage.getItem(KEY); if (!raw) return s
    const p = JSON.parse(raw) as { over: Partial<Record<Coll, { id: string }[]>>; gone: Partial<Record<Coll, string[]>> } & State
    const db = { ...s.db } as Record<string, { id: string }[]>
    for (const k of Object.keys(db)) {
      const over = new Map((p.over[k as Coll] ?? []).map(x => [x.id, x])), gone = new Set(p.gone[k as Coll] ?? [])
      if (!over.size && !gone.size) continue
      const added = [...over.values()].filter(x => !baseMap[k as Coll].has(x.id))
      // Staff records gain fields over time, so saved ones are laid over the sample instead of replacing it.
      const lay = k === 'users' || k === 'therapists' || k === 'children'
      db[k] = [...added, ...db[k].filter(x => !gone.has(x.id)).map(x => { const o = over.get(x.id); return !o ? x : lay ? { ...x, ...o } : o })]
    }
    const perms = { ...s.perms }; for (const [k, v] of Object.entries(p.perms)) perms[k] = { ...(s.perms[k] ?? defaultPerms()), ...v }
    for (const u of db.users as unknown as User[]) if (u.job === 'Program manager' && perms[u.id] && p.perms[u.id]?.lead === undefined) perms[u.id] = { ...perms[u.id], lead: true }
    // Browsers saved before there was a senior for each therapy pick up the two new ones.
    if (!p.v) for (const u of s.db.users) if (u.role === 'reviewer') { db.users = db.users.map(x => x.id === u.id ? { ...x, role: 'reviewer' } as { id: string } : x); perms[u.therapistId!] = s.perms[u.therapistId!] }
    // Browsers that used the earlier one-click demo have no saved credentials, so they start signed out.
    return { ...s, db: db as unknown as DB, perms, creds: { ...s.creds, ...p.creds }, locks: p.locks ?? {}, asks: p.asks ?? [], read: p.read, userId: p.creds && p.userId ? p.userId : s.userId, centreId: p.centreId, drafts: p.drafts ?? {}, recent: p.recent ?? [] }
  } catch { return s }
}
let state = load(), saveError = false
const subs = new Set<() => void>()
let timer: ReturnType<typeof setTimeout> | undefined
function persist() {
  clearTimeout(timer); timer = setTimeout(write, 150)
}
function write() {
  clearTimeout(timer); timer = undefined
  const over: Record<string, unknown[]> = {}, gone: Record<string, string[]> = {}
  for (const [k, l] of Object.entries(state.db)) if (l !== base.db[k as Coll]) {
    const m = baseMap[k as Coll], ids = new Set((l as { id: string }[]).map(x => x.id))
    over[k] = (l as { id: string }[]).filter(x => m.get(x.id) !== x); gone[k] = [...m.keys()].filter(i => !ids.has(i))
  }
  const was = saveError
  try { localStorage.setItem(KEY, JSON.stringify({ v: 2, over, gone, perms: state.perms, read: state.read, userId: state.userId, centreId: state.centreId, drafts: state.drafts, recent: state.recent, creds: state.creds, locks: state.locks, asks: state.asks })); saveError = false } catch { saveError = true }
  if (was !== saveError) subs.forEach(f => f())
}
export const saveFailed = () => saveError
// The write waits a moment so that fast typing is one write. Closing the page must not lose that moment.
if (typeof addEventListener === 'function') addEventListener('pagehide', () => { if (timer) write() })
export const get = () => state
export function set(p: Partial<State>) { state = { ...state, ...p }; persist(); subs.forEach(f => f()) }
export function resetDemo() { const { userId } = state; state = settle({ ...fresh(), ...(EXPLORE ? {} : { userId }) }); persist(); subs.forEach(f => f()) }

/* Writes */
type Rec<K extends Coll> = DB[K][number]
export const newId = (p: string) => p + Date.now().toString(36).slice(-6) + Math.floor(Math.random() * 36).toString(36)
export const stamp = () => `${TODAY}T${NOW}`
export const me = () => state.db.users.find(u => u.id === state.userId) ?? null
export function put<K extends Coll>(k: K, ...recs: Rec<K>[]) {
  let l = state.db[k] as { id: string }[]
  for (const r of recs as { id: string }[]) l = l.some(x => x.id === r.id) ? l.map(x => x.id === r.id ? r : x) : [r, ...l]
  set({ db: { ...state.db, [k]: l } })
}
export function patch<K extends Coll>(k: K, id: string, p: Partial<Rec<K>>) { const r = (state.db[k] as { id: string }[]).find(x => x.id === id); if (r) put(k, { ...r, ...p } as unknown as Rec<K>) }
export function remove<K extends Coll>(k: K, id: string) { set({ db: { ...state.db, [k]: (state.db[k] as { id: string }[]).filter(x => x.id !== id) } }) }
export function log(type: Audit['type'], text: string, ref?: string, by?: string) { put('audit', { id: newId('L'), centreId: state.centreId, at: stamp(), by: by ?? me()?.name ?? 'Unknown', type, text, ref }) }

/* Sign-in. Each person has their own email and password. It all runs in this browser, so it shows how
   sign-in behaves and protects nothing. A live centre must check passwords on a server. */
const TRIES = 5, WAIT = 15 * 60_000
export async function checkPassword(userId: string, password: string) { const c = state.creds[userId]; return !!c && await hashPassword(password, c.salt) === c.hash }
export async function setPassword(userId: string, password: string, temp = false) {
  const salt = crypto.randomUUID(), hash = await hashPassword(password, salt), u = state.db.users.find(x => x.id === userId), locks = { ...state.locks }; if (u) delete locks[u.email.toLowerCase()]
  set({ creds: { ...state.creds, [userId]: { salt, hash, temp } }, locks, asks: state.asks.filter(x => x !== userId) })
}
export function dropLogin(userId: string) { const creds = { ...state.creds }; creds[userId] = { salt: '', hash: '' }; set({ creds, asks: state.asks.filter(x => x !== userId) }) }
export const askReset = (email: string) => { const u = state.db.users.find(x => x.email.toLowerCase() === email.trim().toLowerCase() && x.status !== 'suspended'); if (u && !state.asks.includes(u.id)) set({ asks: [...state.asks, u.id] }) }
export async function signIn(email: string, password: string): Promise<string | null> {
  const key = email.trim().toLowerCase(), u = state.db.users.find(x => x.email.toLowerCase() === key), lock = state.locks[key], now = Date.now()
  if (lock && lock.n >= TRIES && now - lock.at < WAIT) return `Too many wrong tries. Wait ${Math.ceil((WAIT - (now - lock.at)) / 60_000)} minutes, or ask your administrator for a new password.`
  // The same message for a wrong email and a wrong password, so nobody can test which emails exist.
  if (!u || !await checkPassword(u.id, password)) { const n = lock && now - lock.at < WAIT ? lock.n + 1 : 1; set({ locks: { ...state.locks, [key]: { n, at: now } } }); log('failed login', n >= TRIES ? 'Locked for 15 minutes after 5 wrong tries' : 'Wrong email or password', undefined, email); return 'The email or password is not correct.' }
  if (u.status === 'suspended') { log('failed login', 'Suspended account', undefined, email); return 'This login is turned off. Contact your centre administrator.' }
  const locks = { ...state.locks }; delete locks[key]; set({ locks }); switchUser(u.id); return null
}
export function switchUser(id: string) { const u = state.db.users.find(x => x.id === id)!; set({ userId: id, centreId: u.centreIds.includes(state.centreId) ? state.centreId : u.centreIds[0], recent: [] }); patch('users', id, { lastLogin: stamp() }); log('login', 'Signed in') }
export function signOut() { log('login', 'Signed out'); set({ userId: null }) }

export function createCentre(c: Omit<Centre, 'id'>, s: Partial<Settings>, cats: string[]) {
  const id = newId('YC'), pre = id + '-', u = me()
  put('centres', { ...c, id }); put('settings', { ...makeSettings(id), ...s, id }); put('categories', ...makeCategories(id, pre).map(k => ({ ...k, active: cats.includes(k.name) }))); put('templates', ...makeTemplates(id, pre).filter(t => t.kind === 'centre' && t.status !== 'archived'))
  put('rooms', { id: newId('R'), centreId: id, name: 'All staff', all: true, members: [], by: u?.id ?? '', at: stamp() })
  if (u) patch('users', u.id, { centreIds: [...u.centreIds, id] })
  log('record change', `Created centre ${c.name}`); return id
}

/* The no-login version. Looking through someone's eyes is not a sign-in, so nothing is logged. */
export function viewAs(id: string, centreId?: string) { const u = state.db.users.find(x => x.id === id); if (!u) return; set(settle({ ...state, userId: id, centreId: centreId ?? (u.centreIds.includes(state.centreId) ? state.centreId : u.centreIds[0]), recent: [] })); location.hash = 'home' }
export function startFree(centre: string, name: string, cats: string[]) {
  const id = newId('U'); put('users', { id, name, email: '', role: 'admin', centreIds: [], status: 'active' }); set({ userId: id, recent: [] })
  set({ centreId: createCentre({ name: centre, type: 'Multidisciplinary therapy centre', address: '', city: '', phone: '', email: '', website: '', languages: ['English'], reportFooter: 'Confidential. Contains information about a child.', status: 'active' }, {}, cats) })
}

/* Scoped reads */
export type Perm = keyof Permissions | 'admin'
export interface Notice { id: string; group: 'Urgent' | 'Due soon' | 'Informational'; kind: string; title: string; detail: string; to: string }
export interface App { db: DB; user: User; centreId: string; settings: Settings; can: (p: Perm) => boolean; /** Office login: administrator or manager. */ isAdmin: boolean; /** Administrator only. */ owner: boolean; mustChange: boolean; asks: string[]; byChild: Map<string, Session[]>; notices: Notice[]; unread: number; read: string[]; perms: Record<string, Permissions>; mine: Session[]; recent: string[]; drafts: Record<string, unknown>; /** Names and jobs of everyone working here, for chats and attendance. No contacts. */ people: User[]; /** Who may open this child’s records, so who is in the child’s chat. */ team: (childId: string) => User[]; /** Important messages about a child that nobody has closed yet. */ flags: Map<string, Message[]>; /** Chat messages this person has not opened. */ unseen: Message[]; /** No-login version only: centres and people to look through. */ centres: { id: string; admin: string }[]; mates: User[] }

function scope(s: State): App | null {
  const user = s.db.users.find(u => u.id === s.userId); if (!user) return null
  const owner = user.role === 'admin', isAdmin = owner || user.role === 'manager', p = s.perms[user.therapistId ?? user.id]
  const can = (x: Perm) => owner || (x !== 'admin' && !!p?.[x])
  const here = <T extends { centreId: string }>(l: T[]) => l.filter(x => x.centreId === s.centreId)
  const assignments = here(s.db.assignments)
  const mineIds = new Set(assignments.filter(a => (a.active || (a.readUntil ?? '') >= TODAY) && a.therapistId === user.therapistId).map(a => a.childId)), all = can('allChildren'), notes = can('records')
  const kid = <T extends { childId: string; centreId: string }>(l: T[]) => l.filter(x => x.centreId === s.centreId && (all || mineIds.has(x.childId)))
  const children = here(s.db.children).filter(c => all || mineIds.has(c.id)).map(c => notes ? c : { ...c, dev: {}, level: undefined })
  // Without the records switch a login gets names, times and contacts, and no therapy content.
  const clinical = <T,>(l: T[]) => notes ? l : [], plain = (x: Session): Session => notes ? x : { ...x, plan: [], soap: { s: '', o: '', a: '', p: '' }, response: '', prompts: '', extra: {}, activities: [], attachments: [], versions: [] }
  const lead = can('lead'), rooms = here(s.db.rooms).filter(r => r.all || r.members.includes(user.id)), seesKid = new Set(notes ? children.map(c => c.id) : []), inRoom = new Set(rooms.map(r => r.id))
  const db: DB = { centres: s.db.centres.filter(c => user.centreIds.includes(c.id)), users: isAdmin ? s.db.users.filter(u => u.centreIds.includes(s.centreId)).map(u => u.id === user.id || owner || (can('staff') && u.therapistId) ? u : open(u)) : [user], therapists: here(s.db.therapists), children, assignments: kid(assignments), categories: here(s.db.categories), templates: here(s.db.templates), assessments: clinical(kid(s.db.assessments)), goals: clinical(kid(s.db.goals)), sessions: kid(s.db.sessions).map(plain), reports: clinical(kid(s.db.reports)), documents: clinical(kid(s.db.documents)).filter(d => owner || d.access === 'Care team'), familyReports: clinical(kid(s.db.familyReports)), profileParts: clinical(kid(s.db.profileParts)), staffDays: here(s.db.staffDays).filter(d => lead || d.userId === user.id), rooms, messages: here(s.db.messages).filter(m => m.childId ? seesKid.has(m.childId) : inRoom.has(m.room)).sort((a, b) => a.at.localeCompare(b.at)), audit: owner ? here(s.db.audit) : [], settings: s.db.settings.filter(x => x.id === s.centreId) }
  const byChild = new Map<string, Session[]>(); for (const x of db.sessions) { const l = byChild.get(x.childId); if (l) l.push(x); else byChild.set(x.childId, [x]) }
  for (const l of byChild.values()) l.sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))
  db.sessions = [...byChild.values()].flat().sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))
  const mine = user.therapistId ? db.sessions.filter(x => x.therapistId === user.therapistId) : db.sessions
  const asks = can('staff') ? s.asks.filter(i => db.users.some(u => u.id === i && (owner || u.role !== 'admin'))) : []
  const people = s.db.users.filter(u => u.centreIds.includes(s.centreId) && u.status !== 'suspended' && u.role !== 'parent').map(u => ({ id: u.id, name: u.name, email: '', role: u.role, job: u.job, therapistId: u.therapistId, centreIds: [s.centreId], status: u.status, ...(u.profile?.photo ? { profile: { ...blank, photo: u.profile.photo } } : {}) }))
  const team = (k: string) => people.filter(u => { const q = s.perms[u.therapistId ?? u.id]; return u.role === 'admin' || !!q?.records && (q.allChildren || assignments.some(a => a.childId === k && a.therapistId === u.therapistId && (a.active || (a.readUntil ?? '') >= TODAY))) })
  const flags = new Map<string, Message[]>(); for (const m of db.messages) if (m.childId && m.important && !m.done) flags.set(m.childId, [...flags.get(m.childId) ?? [], m])
  chosen.clear(); for (const t of db.therapists) if (t.photo) chosen.set(t.name, t.photo); for (const u of people) if (u.profile?.photo) chosen.set(u.name, u.profile.photo); for (const c of db.children) if (c.photo) chosen.set(c.name, c.photo)
  const notices = buildNotices(db, user, isAdmin, can, mine, asks), read = s.read.flatMap(x => !x.includes('|') ? [x] : x.startsWith(user.id + '|') ? [x.slice(user.id.length + 1)] : [])
  return { db, user, centreId: s.centreId, settings: db.settings[0], can, isAdmin, owner, mustChange: !EXPLORE && !!s.creds[user.id]?.temp, asks, byChild, notices, read, unread: notices.filter(n => !read.includes(n.id)).length, perms: s.perms, people, team, flags, unseen: db.messages.filter(m => m.by !== user.id && !read.includes('m-' + m.id) && (!isSample(s.centreId) || m.at >= addDays(TODAY, -1))), mine, recent: s.recent, drafts: s.drafts, centres: EXPLORE ? s.db.centres.map(c => ({ id: c.id, admin: s.db.users.find(u => u.role === 'admin' && u.centreIds.includes(c.id))?.id ?? '' })) : [], mates: EXPLORE ? s.db.users.filter(u => u.centreIds.includes(s.centreId) && u.status !== 'suspended').reverse() : [] }
}
/** What colleagues without staff access may see of a profile: the working part, never the private part. */
const blank = { about: '', phone: '', languages: [], city: '', emergency: { name: '', relation: '', phone: '' }, education: [], courses: [], jobs: [], ages: [], years: 0, checks: {} }
const open = (u: User): User => u.profile ? { ...u, profile: { ...u.profile, phone: '', emergency: { name: '', relation: '', phone: '' }, checks: {}, licence: u.profile.licence && { ...u.profile.licence, number: '', until: '' } } } : u
function buildNotices(db: DB, user: User, isAdmin: boolean, can: (p: Perm) => boolean, mine: Session[], asks: string[]): Notice[] {
  const out: Notice[] = [], nm = (id: string) => db.children.find(c => c.id === id)?.name ?? 'Child', add = (n: Notice) => out.push(n), own = (id: string) => isAdmin || id === user.therapistId
  // Messages: everyone working with the child hears about an important one. A tag reaches the tagged person.
  const mineNow = new Set(db.assignments.filter(a => a.active && a.therapistId === user.therapistId && user.therapistId).map(a => a.childId)), who = (id: string) => base.db.users.find(u => u.id === id)?.name ?? state?.db.users.find(u => u.id === id)?.name ?? 'A colleague'
  for (const m of db.messages) if (m.by !== user.id && !m.done) { const tagged = m.tags.includes(user.id); if (tagged || m.important && (!m.childId || mineNow.has(m.childId))) add({ id: 'm-' + m.id, group: m.important ? 'Urgent' : 'Due soon', kind: m.important ? 'Important message' : 'Message', title: m.important ? `Important: ${m.childId ? nm(m.childId) : db.rooms.find(r => r.id === m.room)?.name}` : `${who(m.by)} tagged you`, detail: m.text.length > 90 ? m.text.slice(0, 88) + '…' : m.text, to: `messages--${m.room}` }) }
  for (const i of asks) add({ id: 'k-' + i, group: 'Urgent', kind: 'Password', title: `${db.users.find(u => u.id === i)?.name} asked for a new password`, detail: 'Create a temporary password', to: 'users' })
  if (can('staff')) for (const u of db.users) if (u.status === 'invited') add({ id: 'i-' + u.id, group: 'Informational', kind: 'New login', title: `${u.name} has not signed in yet`, detail: u.email, to: 'users' })
  // Licences end. Remind the person, and whoever manages staff, two months ahead.
  for (const u of db.users) if (u.profile?.licence?.until && u.status !== 'suspended' && (u.id === user.id || user.role === 'admin' || (can('staff') && u.therapistId))) { const d = daysUntil(u.profile.licence.until), self = u.id === user.id; if (d <= 60) add({ id: `c-${u.id}-${u.profile.licence.until}`, group: d < 0 ? 'Urgent' : 'Due soon', kind: 'Licence', title: `${self ? 'Your' : `${u.name}’s`} licence ${d < 0 ? 'has ended' : 'ends soon'}`, detail: fmt(u.profile.licence.until), to: `profile--${u.id}` }) }
  if (isAdmin && can('schedule')) for (const t of db.therapists) { const w = weekLoad(t, db.sessions); if (w.over) add({ id: `l-${t.id}-${weekStart(TODAY)}`, group: 'Urgent', kind: 'Overbooked', title: `${t.name} is overbooked this week`, detail: `${w.n} sessions, ${t.capacity} agreed`, to: 'workload' }) }
  if (!can('records')) return out
  if (!isAdmin) for (const a of db.assignments) if (a.active && a.since === TODAY && a.therapistId === user.therapistId) { const n = db.assignments.find(x => x.childId === a.childId && x.handover && x.until === TODAY); add({ id: 'h-' + a.id, group: 'Due soon', kind: 'New child', title: `${db.children.find(c => c.id === a.childId)?.name} joined your list`, detail: n ? 'Read the handover note' : 'Open the profile', to: n ? `child-team--${a.childId}` : `child--${a.childId}` }) }
  for (const s of mine.filter(needsNotes).reverse()) { const late = s.date < addDays(TODAY, -1); add({ id: 'n-' + s.id, group: late ? 'Urgent' : 'Due soon', kind: 'Missing notes', title: `Session notes missing for ${nm(s.childId)}`, detail: `${fmt(s.date)}, ${db.therapists.find(t => t.id === s.therapistId)?.name}`, to: `session-notes--${s.id}` }) }
  // Only an administrator or program manager can record it later, so only they are asked.
  if (can('lead')) for (const s of mine.filter(noOutcome).filter(s => s.date > addDays(TODAY, -21))) add({ id: 'o-' + s.id, group: 'Urgent', kind: 'Outcome missing', title: `No attendance recorded for ${nm(s.childId)}`, detail: fmt(s.date), to: `session--${s.id}` })
  for (const a of db.assessments) if (a.status !== 'completed' && own(a.therapistId)) { const d = daysUntil(a.due); add({ id: 'a-' + a.id, group: d < 0 ? 'Urgent' : 'Due soon', kind: a.label.startsWith('Re') ? 'Reassessment' : 'Assessment', title: `${a.label} due for ${nm(a.childId)}`, detail: d < 0 ? `Was due ${fmt(a.due)}` : `Due ${fmt(a.due)}`, to: `assessment-run--${a.id}` }) }
  // Daily reports go in once a week, so they get one line for each therapist and week.
  const weeks = new Map<string, { t: string; w: string; draft: number; sent: number }>()
  for (const r of db.reports) if (r.type === 'daily') { const w = weekStart(r.start), k = r.therapistId + w, x = weeks.get(k) ?? { t: r.therapistId, w, draft: 0, sent: 0 }; if (r.status === 'draft') x.draft++; if (r.status === 'submitted' || r.status === 'under review') x.sent++; weeks.set(k, x) }
  for (const [k, x] of weeks) {
    const due = weekDue(x.w), name = db.therapists.find(t => t.id === x.t)?.name
    if (x.draft && x.t === user.therapistId) add({ id: `w-${k}`, group: 'Due soon', kind: 'Weekly submit', title: `${x.draft} daily report${x.draft > 1 ? 's' : ''} to submit`, detail: `${due < TODAY ? 'Were due' : 'Due'} ${fmt(due)}`, to: 'report-history' })
    if (x.sent && can('approve') && x.t !== user.therapistId) add({ id: `y-${k}-${x.sent}`, group: 'Due soon', kind: 'Approval', title: `${x.sent} daily report${x.sent > 1 ? 's' : ''} from ${name} to review`, detail: `Week of ${fmt(x.w)}`, to: 'report-history' })
  }
  for (const r of db.reports) {
    if (r.type !== 'daily' && (r.status === 'submitted' || r.status === 'under review') && can('approve')) add({ id: `r-${r.id}-${r.version}`, group: 'Due soon', kind: 'Approval', title: `Report waiting for review: ${nm(r.childId)}`, detail: reportName(r), to: `report-approval--${r.id}` })
    if (r.status === 'needs revision' && own(r.therapistId)) add({ id: `v-${r.id}-${r.version}`, group: 'Urgent', kind: 'Revision', title: `Report returned for ${nm(r.childId)}`, detail: r.comments.at(-1)?.text ?? 'Changes requested', to: `report-approval--${r.id}` })
    if (r.status === 'approved') add({ id: `p-${r.id}-${r.version}`, group: 'Informational', kind: 'Approved', title: `Report approved for ${nm(r.childId)}`, detail: reportName(r), to: `report--${r.id}` })
  }
  for (const d of reportsDue(db)) if (d.type === 'quarterly' && !d.report && daysUntil(d.due) <= 7 && (isAdmin || db.assignments.some(a => a.childId === d.child.id && a.primary && a.therapistId === user.therapistId))) add({ id: `q-${d.child.id}-${d.start}`, group: 'Due soon', kind: 'Quarterly report', title: `Quarterly report due for ${d.child.name}`, detail: `Due ${fmt(d.due)}`, to: `report-new--${d.child.id}--quarterly` })
  return out
}
/* Read marks belong to one person, as `user|notice`, so that one login reading a notice does not hide it from another. Marks saved by earlier versions have no name and count for everyone. */
const mark = (ids: string[]) => ids.map(i => `${state.userId}|${i}`)
export const markRead = (ids: string[]) => set({ read: [...new Set([...state.read, ...mark(ids)])] })
export const markUnread = (id: string) => set({ read: state.read.filter(x => x !== id && x !== mark([id])[0]) })
/** The sample centre has months of history. A first visitor sees only the few things that need an answer as new; the rest is there, already read. */
const LEAD: ((n: Notice) => boolean)[] = [n => n.kind === 'Important message', n => n.kind === 'Outcome missing', n => n.kind === 'Overbooked', n => /ssessment$/.test(n.kind) && n.group === 'Urgent', n => n.kind === 'Revision']
function settle(s: State): State {
  const done = `${s.userId}|*`; if (!EXPLORE || !isSample(s.centreId) || s.read.includes(done)) return s
  const a = scope(s); if (!a) return s
  const open = a.notices.filter(n => !a.read.includes(n.id)), keep = new Set<Notice>()
  for (const f of LEAD) { const n = open.findLast(f); if (n) keep.add(n) }
  // Roles without those four get one of each other kind, the urgent ones first.
  for (const g of ['Urgent', 'Due soon']) for (const n of open) if (keep.size < 4 && n.group === g && ![...keep].some(k => k.kind === n.kind)) keep.add(n)
  return { ...s, read: [...s.read, done, ...open.filter(n => !keep.has(n)).map(n => `${s.userId}|${n.id}`)] }
}
state = settle(state)
let last: State | null = null, app: App | null = null
const current = () => { if (last !== state) { app = scope(state); last = state } return app }
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useApp = () => useSyncExternalStore(sub, current)!
export const useSaveFailed = () => useSyncExternalStore(sub, saveFailed)
export const useAuthed = () => useSyncExternalStore(sub, () => state.userId)
export const currentApp = () => current()!
export function touchChild(id: string) { if (state.recent[0] !== id) set({ recent: [id, ...state.recent.filter(x => x !== id)].slice(0, 6) }) }
export const setDraft = (k: string, v: unknown) => { const d = { ...state.drafts }; if (v === undefined) delete d[k]; else d[k] = v; set({ drafts: d }) }

export const PERIODS: Record<string, [string, string]> = { 'Last 30 days': [addDays(TODAY, -29), TODAY], 'This month': [monthStart(TODAY), TODAY], 'This quarter': [quarterStart(TODAY), TODAY], 'Last quarter': [addMonths(quarterStart(TODAY), -3), addDays(quarterStart(TODAY), -1)], 'Since July': ['2026-07-01', TODAY] }
