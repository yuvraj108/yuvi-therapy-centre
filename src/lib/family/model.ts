// Figures for a family report. Everything is worked out from saved records; gaps stay gaps.
import type { Assessment, Category, Centre, Child, DB, FamilyKind, FamilyReport, Goal, Session, Template, Therapist } from '../types.ts'
import { TODAY, addDays, addMonths, age, diffDays, fmt, monthEnd } from '../date.ts'
import { attendance, between, documented, goalPoints, goalTrend, goalValue, sectionScores, type Attendance, type SectionScore } from '../logic.ts'
import type { StatusKey } from './art.ts'

export const KINDS: Record<FamilyKind, { name: string; short: string; ask: string; about: string }> = {
  1: { name: 'Monthly progress report', short: '1 month', ask: 'How is it going?', about: 'Progress this month, visits, what is hard and what comes next' },
  2: { name: 'Goals achieved report', short: '2 months', ask: 'What can my child do now?', about: 'Before and after for each goal reached, and the goals still growing' },
  3: { name: 'Assessment report', short: '3 months', ask: 'Where are we now, and what next?', about: 'Repeat checks, every goal, help needed and the plan to agree together' },
}
/** The start of a period of n months that ends on `end`. */
export const familyStart = (kind: FamilyKind, end: string) => { const m = addMonths(end, -kind), last = monthEnd(m); const same = m.slice(0, 8) + end.slice(8); return addDays(same > last ? last : same, 1) }
export const familyId = (childId: string, kind: FamilyKind, end: string) => `F-${childId}-${kind}-${end}`
export const blankFamily = (c: Child, kind: FamilyKind, end: string): FamilyReport => ({ id: familyId(c.id, kind, end), centreId: c.centreId, childId: c.id, kind, end, childVoice: '', familyVoice: '', health: '', home: [], upcoming: [], used: {}, kept: {}, meeting: '', suggestion: '' })

export interface Reading { value: number | null; good: number; tries: number; visits: number; help: number | null }
export interface FGoal {
  g: Goal; cat: Category; status: StatusKey; start: Reading; now: Reading; first: Reading; series: { date: string; value: number }[]; all: { date: string; value: number }[]
  /** Help level on the 0–4 scale, one entry per month of the report. */
  helpBy: (number | null)[]; visits: number; plan?: { text: string; date: string }; reached?: string; targetStep: number }
export interface Family {
  child: Child; first: string; centre: Centre; kind: FamilyKind; start: string; end: string; months: [string, string][]; notes: FamilyReport; levels: string[]
  goals: FGoal[]; reached: FGoal[]; open: FGoal[]; keptOnly: FGoal[]; att: Attendance; hours: number; days: Session[]; seen: { text: string; date: string; who: string }[]
  checks: { t: Template; cat: Category; runs: { a: Assessment; scores: SectionScore[]; who: string }[] }[]; team: { t: Therapist; cat: Category; lead: boolean }[]; homeDraft: boolean; age: number }

const read = (list: Session[], g: Goal, a: string, b: string): Reading => {
  const pts = goalPoints(list, g, a, b), lv = pts.map(p => p.act.level).filter((x): x is number => x !== null)
  return { value: goalValue(pts, g), good: pts.reduce((n, p) => n + (p.act.success ?? 0), 0), tries: pts.reduce((n, p) => n + (p.act.attempts ?? 0), 0), visits: pts.length, help: lv.length ? Math.round(lv.reduce((x, y) => x + y, 0) / lv.length) : null }
}
export function buildFamily(db: DB, childId: string, kind: FamilyKind, end: string): Family {
  const child = db.children.find(c => c.id === childId)!, centre = db.centres.find(c => c.id === child.centreId)!, set = db.settings.find(s => s.id === child.centreId)!, start = familyStart(kind, end)
  const list = db.sessions.filter(s => s.childId === childId), days = between(list, start, end), docs = days.filter(documented), cat = (id: string) => db.categories.find(c => c.id === id)!, who = (id: string) => db.therapists.find(t => t.id === id)?.name ?? 'Therapist'
  const saved = db.familyReports.find(f => f.id === familyId(childId, kind, end)), notes = saved ?? blankFamily(child, kind, end)
  const months: [string, string][] = Array.from({ length: kind }, (_, i) => [i ? addDays(familyEnd(start, i), 1) : start, i === kind - 1 ? end : familyEnd(start, i + 1)])
  const top = set.levels.length - 1
  const goals = db.goals.filter(g => g.childId === childId && g.created <= end && (!g.closed || g.closed >= start || notes.kept[g.id])).map((g): FGoal => {
    const at = g.closed && g.closed < end ? g.closed : end, tr = goalTrend(list, g, end), now = read(list, g, addDays(at, -27), at), series = goalPoints(list, g, start, end).map(p => ({ date: p.session.date, value: p.value }))
    const status: StatusKey = tr === 'Achieved' ? 'reached' : tr === 'Improving' ? 'growing' : tr === 'Steady' ? 'same' : tr === 'Needs attention' ? 'help' : tr === 'Not enough data' ? 'early' : 'paused'
    const last = goalPoints(list, g, start, end).filter(p => p.act.next).at(-1), base: Reading = { value: g.baseline, good: 0, tries: 0, visits: 0, help: g.method === 'level' ? Math.round(g.baseline) : read(list, g, g.created, addDays(g.created, 27)).help }
    return { g, cat: cat(g.catId), status, start: base, now, first: read(list, g, start, addDays(start, 27)), series, all: goalPoints(list, g, g.created, at).map(p => ({ date: p.session.date, value: p.value })), helpBy: months.map(([a, b]) => read(list, g, a, b).help), visits: series.length, plan: last && { text: PLAIN[last.act.next] ?? last.act.next, date: last.session.date }, reached: status === 'reached' ? g.closed : undefined, targetStep: g.method === 'level' ? Math.min(top, Math.ceil(g.target)) : top }
  })
  const inPeriod = goals.filter(x => !x.g.closed || x.g.closed >= start), reached = inPeriod.filter(x => x.status === 'reached'), rank: StatusKey[] = ['growing', 'same', 'help', 'early', 'paused'], open = inPeriod.filter(x => x.status !== 'reached').sort((a, b) => rank.indexOf(a.status) - rank.indexOf(b.status))
  const done = db.assessments.filter(a => a.childId === childId && a.status === 'completed' && a.date! <= end).sort((a, b) => a.date!.localeCompare(b.date!))
  const checks = [...new Set(done.map(a => a.templateId))].map(id => { const t = db.templates.find(x => x.id === id)!, runs = done.filter(a => a.templateId === id).map(a => ({ a, scores: sectionScores(a, t), who: who(a.therapistId) })); return { t, cat: cat(runs[0].a.catId), runs } })
  // If nobody has written home activities yet, start from the ones already used in sessions.
  const drafted = open.filter(x => x.series.length).slice(0, 3).map(x => { const act = docs.flatMap(s => s.activities).filter(a => a.goalId === x.g.id).at(-1); return act && { title: act.name, how: `Helps with: ${x.g.title}` } }).filter((x): x is { title: string; how: string } => !!x)
  return {
    child, first: child.name.split(' ')[0], centre, kind, start, end, months, notes: notes.home.length ? notes : { ...notes, home: drafted }, homeDraft: !notes.home.length, levels: set.levels, goals: inPeriod, reached, open, keptOnly: goals.filter(x => x.g.closed && x.g.closed < start), age: age(child.dob, end),
    att: attendance(days), hours: Math.round(days.filter(s => s.status === 'completed').reduce((n, s) => n + s.dur, 0) / 30) / 2, days, seen: docs.flatMap(s => s.activities.filter(a => a.obs).slice(0, 1).map(a => ({ text: `${a.name}: ${a.obs}`, date: s.date, who: who(s.therapistId) }))).slice(-2).reverse(), checks,
    team: db.assignments.filter(a => a.childId === childId && a.active).map(a => ({ t: db.therapists.find(t => t.id === a.therapistId)!, cat: cat(a.catId), lead: a.primary })),
  }
}
const familyEnd = (start: string, n: number) => { const m = addMonths(start, n), last = monthEnd(m), same = m.slice(0, 8) + start.slice(8); return addDays(same > last ? last : same, -1) }

/* Plain words */
/** Common therapist shorthand, reworded for families. Anything else is shown as the therapist wrote it. */
const PLAIN: Record<string, string> = { 'Fade physical support at the first step.': 'Give less hand help at the first step.', 'Reduce gestures and wait three seconds.': 'Point less. Wait 3 seconds first.', 'Space out verbal reminders.': 'Remind less often.', 'Return to an easier step and rebuild.': 'Go back to an easier step, then build up again.', 'Try the skill in a new setting.': 'Try it in a new place.' }
/** Never rounds an open goal up to its target: 88% against a goal of 90% shows as 8 of 10. */
export const nowTenths = (x: FGoal) => { const v = tenths(x.now.value), t = Math.round(x.g.target / 10); return v !== null && x.status !== 'reached' && x.now.value! < x.g.target ? Math.min(v, t - 1) : v }
export const tenths = (v: number | null) => v === null ? null : Math.round(v / 10)
export const isPct = (g: Goal) => g.method === 'percent'
/** Few tries are shown as a count; ten or more as "out of 10". */
export const countText = (r: Reading, g: Goal) => r.value === null ? 'not counted yet' : isPct(g) ? r.tries && r.tries < 10 ? `${r.good} of ${r.tries} tries` : `${tenths(r.value)} of 10 times` : ''
export const nameList = (a: string[]) => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`
export const num = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`
/** One honest headline, strongest true statement first. */
export function headline(f: Family): string {
  const up = f.open.filter(x => x.status === 'growing').length, hold = f.open.filter(x => x.status === 'same').length
  if (f.reached.length) return `${f.first} reached ${num(f.reached.length, 'goal')}${up ? ` and is getting better at ${up} more` : ''}.`
  if (up) return `${f.first} is getting better at ${num(up, 'goal')}.`
  if (hold) return `${f.first} is holding steady. We have a plan for the next step.`
  return f.goals.some(x => x.series.length) ? `Some goals need more help now. We have a plan.` : `It is too early to show progress. We are still collecting counts.`
}
/** Things a therapist should know before giving the report to a family. */
export function familyGaps(f: Family): string[] {
  const n = f.notes, out: string[] = []
  if (f.att.undocumented) out.push(`${num(f.att.undocumented, 'visit')} without finished notes`)
  if (f.att.unknown) out.push(`${num(f.att.unknown, 'past visit')} with no outcome recorded`)
  if (f.end >= TODAY) out.push('The period has not ended yet')
  if (f.homeDraft && n.home.length) out.push('Home activities are suggested from session records')
  if (!n.home.length) out.push('No home activities')
  if (!n.familyVoice) out.push('Nothing recorded from the family')
  if (!n.meeting) out.push('No meeting date')
  if (f.reached.length && f.reached.some(x => !n.used[x.g.id]?.length)) out.push('Where each reached goal is used')
  if (f.kind === 3 && !f.checks.some(c => c.runs.length > 1 && c.runs.at(-1)!.a.date! >= f.start)) out.push('No repeat assessment in this period')
  return out
}
export const period = (f: Pick<Family, 'start' | 'end'>) => `${fmt(f.start)} to ${fmt(f.end)}`
export const weeksBetween = (a: string, b: string) => Math.max(1, Math.round(diffDays(a, b) / 7))
