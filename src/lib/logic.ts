// Derived metrics. Nothing here is stored: every summary is recomputed from session,
// goal and assessment records, so weekly, monthly and quarterly figures always agree.
import { otScores } from './ot/form.ts'
import { otDoc } from './ot/doc.ts'
import type { Level, Therapist, Activity, Assessment, Block, Child, DB, Doc, Goal, Report, ReportType, Session, Template } from './types.ts'
import { TODAY, NOW, addDays, addMonths, age, diffDays, fmt, fmtS, mins, monthEnd, monthName, monthShort, monthStart, quarterEnd, quarterLabel, quarterStart, range, weekStart } from './date.ts'

export const documented = (s: Session) => s.status === 'completed' && (s.doc === 'submitted' || s.doc === 'review' || s.doc === 'amending')
export const isPast = (s: Session) => s.date < TODAY || (s.date === TODAY && mins(s.start) + s.dur <= mins(NOW))
export const needsNotes = (s: Session) => s.status === 'completed' && (s.doc === 'none' || s.doc === 'draft')
export const noOutcome = (s: Session) => s.status === 'scheduled' && isPast(s)
export type DataState = 'Completed' | 'Not documented' | 'Missed' | 'Cancelled' | 'Rescheduled' | 'Scheduled' | 'In progress' | 'Data unavailable'
export const dataState = (s: Session): DataState =>
  s.status === 'completed' ? (documented(s) ? 'Completed' : 'Not documented')
    : s.status === 'missed' ? 'Missed' : s.status === 'cancelled' ? 'Cancelled' : s.status === 'rescheduled' ? 'Rescheduled'
      : s.status === 'in progress' ? 'In progress' : isPast(s) ? 'Data unavailable' : 'Scheduled'

export interface Attendance { total: number; completed: number; missed: number; cancelled: number; rescheduled: number; unknown: number; upcoming: number; pct: number | null; undocumented: number }
/** Attendance = completed / (completed + missed). Cancelled and moved sessions are not counted against the child. */
export function attendance(list: Session[]): Attendance {
  const c = (f: (s: Session) => boolean) => list.filter(f).length
  const completed = c(s => s.status === 'completed'), missed = c(s => s.status === 'missed'), unknown = c(noOutcome)
  return { total: list.length, completed, missed, cancelled: c(s => s.status === 'cancelled'), rescheduled: c(s => s.status === 'rescheduled'), unknown, upcoming: c(s => s.status === 'scheduled' && !isPast(s)), pct: completed + missed ? Math.round(100 * completed / (completed + missed)) : null, undocumented: c(needsNotes) }
}
export const between = (list: Session[], a: string, b: string) => list.filter(s => s.date >= a && s.date <= b)

export interface GoalPoint { session: Session; act: Activity; value: number }
export function goalPoints(sessions: Session[], g: Goal, a = '0', b = '9'): GoalPoint[] {
  const out: GoalPoint[] = []
  for (const s of sessions) if (s.date >= a && s.date <= b && documented(s)) for (const act of s.activities) if (act.goalId === g.id) {
    const value = g.method === 'percent' ? (act.attempts ? 100 * (act.success ?? 0) / act.attempts : null) : act.level
    if (value !== null) out.push({ session: s, act, value })
  }
  return out.sort((x, y) => x.session.date.localeCompare(y.session.date))
}
/** Percent goals pool successes over attempts; level goals average the prompt level. null = no data, never zero. */
export function goalValue(pts: GoalPoint[], g: Goal): number | null {
  if (!pts.length) return null
  if (g.method === 'percent') { const n = pts.reduce((t, p) => t + (p.act.attempts ?? 0), 0); return n ? Math.round(100 * pts.reduce((t, p) => t + (p.act.success ?? 0), 0) / n) : null }
  return Math.round(10 * pts.reduce((t, p) => t + p.value, 0) / pts.length) / 10
}
export type Trend = 'Improving' | 'Steady' | 'Needs attention' | 'Not enough data' | 'Achieved' | 'Paused' | 'Revised'
/** Compares the last four weeks with the four before. Needs two recorded sessions in each window. */
export function goalTrend(sessions: Session[], g: Goal, at = TODAY): Trend {
  if (g.status === 'achieved' && (!g.closed || g.closed <= at)) return 'Achieved'
  if (g.status === 'paused') return 'Paused'
  if (g.status === 'revised') return 'Revised'
  const now = goalPoints(sessions, g, addDays(at, -27), at), before = goalPoints(sessions, g, addDays(at, -55), addDays(at, -28))
  if (now.length < 2 || before.length < 2) return 'Not enough data'
  const d = goalValue(now, g)! - goalValue(before, g)!, step = g.method === 'percent' ? 4 : 0.25
  return d >= step ? 'Improving' : d <= -step ? 'Needs attention' : 'Steady'
}
export const goalFmt = (g: Goal, v: number | null, levels: string[]) => v === null ? 'No data' : g.method === 'percent' ? `${v}%` : `${v.toFixed(1)} of ${levels.length - 1}`
export const levelName = (levels: string[], v: number | null) => v === null ? 'Not recorded' : levels[Math.max(0, Math.min(levels.length - 1, Math.round(v)))]
export const goalPct = (g: Goal, v: number | null, levels: string[]) => v === null ? 0 : g.method === 'percent' ? v : 100 * v / (levels.length - 1)

/** Results by activity over the last eight weeks. Needs two activities, each used in three sessions or more. */
export function whatWorks(sessions: Session[], g: Goal, at = TODAY): { name: string; value: number; n: number }[] {
  const by = new Map<string, GoalPoint[]>(); for (const p of goalPoints(sessions, g, addDays(at, -55), at)) by.set(p.act.name, [...(by.get(p.act.name) ?? []), p])
  const l = [...by].filter(([, p]) => p.length > 2).map(([name, p]) => ({ name, value: goalValue(p, g)!, n: p.length })).sort((a, b) => b.value - a.value)
  return l.length > 1 && l[0].value - l[1].value >= (g.method === 'percent' ? 5 : 0.3) ? l : []
}
/** The last four weeks before a date, or before the goal closed. */
export const goalNow = (sessions: Session[], g: Goal, at = TODAY) => { const e = g.closed && g.closed < at ? g.closed : at; return goalValue(goalPoints(sessions, g, addDays(e, -27), e), g) }

/* Assessments */
export interface SectionScore { title: string; score: number | null; max: number; answered: number; total: number }
export const sectionScores = (a: Assessment, t: Template): SectionScore[] => t.form === 'ot' ? otScores(a.responses) : templateSections(t, a.templateVersion).map(s => {
  const r = s.questions.filter(q => q.type === 'rating'), got = r.filter(q => a.responses[q.id] !== undefined)
  return { title: s.title, score: t.scoring === 'none' || !r.length || got.length < r.length ? null : got.reduce((n, q) => n + +a.responses[q.id], 0), max: r.length * 4, answered: s.questions.filter(q => a.responses[q.id] !== undefined && a.responses[q.id] !== '').length, total: s.questions.length }
})
export const templateSections = (t: Template, v: number) => t.version === v ? t.sections : t.previous?.find(p => p.version === v)?.sections ?? t.sections
export const RATING = ['Not yet', 'Emerging', 'With support', 'Mostly', 'Consistent']
export const answerText = (type: string, v: string | number | undefined) => v === undefined || v === '' ? 'Not answered' : type === 'rating' ? `${v} – ${RATING[+v]}` : String(v)

/* Schedule */
export const overlaps = (a: { date: string; start: string; dur: number }, b: { date: string; start: string; dur: number }) => a.date === b.date && mins(a.start) < mins(b.start) + b.dur && mins(b.start) < mins(a.start) + a.dur
/** How much help a child needs. Chosen by a person; never worked out from scores. */
export const LEVEL: Record<Level, string> = { high: 'High support', medium: 'Medium support', mild: 'Mild support' }
/** True when nothing is chosen, or when one of the values is among the chosen ones. */
export const hit = (chosen: string[] | undefined, ...x: (string | undefined)[]) => !chosen?.length || x.some(v => v !== undefined && chosen.includes(v))
export const live = (s: Session) => s.status !== 'cancelled' && s.status !== 'rescheduled'
export function conflictsFor(sessions: Session[], x: { id?: string; date: string; start: string; dur: number; therapistId: string; childId: string }) {
  return sessions.filter(s => s.id !== x.id && live(s) && overlaps(s, x) && (s.therapistId === x.therapistId || s.childId === x.childId))
}
/** Overlaps nobody chose. A session booked over another on purpose carries a reason and is not a problem to fix. */
export const openClash = (sessions: Session[], x: Session) => x.overlap ? [] : conflictsFor(sessions, x).filter(s => !s.overlap)

/* Periods */
export function periodFor(type: ReportType, d: string): [string, string] {
  if (type === 'daily') return [d, d]
  if (type === 'weekly') { const w = weekStart(d); return [w, addDays(w, 6)] }
  if (type === 'monthly') return [monthStart(d), monthEnd(d)]
  return [quarterStart(d), quarterEnd(d)]
}
export const periodLabel = (type: ReportType, a: string, b: string) => type === 'monthly' ? monthName(a) : type === 'quarterly' ? `${quarterLabel(a)} (${monthShort(a)} – ${monthShort(b)})` : range(a, b)
export const reportName = (r: Pick<Report, 'type' | 'start' | 'end'>) => `${r.type[0].toUpperCase() + r.type.slice(1)} report, ${periodLabel(r.type, r.start, r.end)}`
export const weeksIn = (a: string, b: string) => { const out: [string, string][] = []; for (let w = weekStart(a); w <= b; w = addDays(w, 7)) out.push([w < a ? a : w, addDays(w, 6) > b ? b : addDays(w, 6)]); return out }
export const monthsIn = (a: string, b: string) => { const out: [string, string][] = []; for (let m = monthStart(a); m <= b; m = addMonths(m, 1)) out.push([m, monthEnd(m)]); return out }

export interface Summary { start: string; end: string; sessions: Session[]; docs: Session[]; att: Attendance; goalIds: string[]; activities: number; noSession: boolean }
export function summarise(sessions: Session[], start: string, end: string): Summary {
  const list = between(sessions, start, end), docs = list.filter(documented)
  return { start, end, sessions: list, docs, att: attendance(list), goalIds: [...new Set(docs.flatMap(s => s.activities.map(a => a.goalId)))], activities: docs.reduce((n, s) => n + s.activities.length, 0), noSession: !list.length }
}

/** Monthly and quarterly documents an active child should have, and whether each exists. */
export interface Due { child: Child; type: ReportType; start: string; end: string; due: string; report?: Report }
export function reportsDue(db: Pick<DB, 'children' | 'reports'>): Due[] {
  const q = quarterStart(TODAY), pm = addMonths(monthStart(TODAY), -1), out: Due[] = []
  const find = (c: Child, t: ReportType, a: string) => db.reports.find(r => r.childId === c.id && r.type === t && r.start === a)
  for (const c of db.children) if (c.status === 'active') {
    if (c.enrolled <= addDays(q, 45)) out.push({ child: c, type: 'quarterly', start: q, end: quarterEnd(q), due: c.reviewDue, report: find(c, 'quarterly', q) })
    if (c.enrolled <= monthEnd(pm)) { const r = find(c, 'monthly', pm); if (r) out.push({ child: c, type: 'monthly', start: pm, end: monthEnd(pm), due: addDays(monthEnd(pm), 18), report: r }) }
  }
  return out.sort((a, b) => a.due.localeCompare(b.due))
}

/** Daily reports stay drafts and are submitted together. The week closes on Saturday. */
export const weekDue = (d: string) => addDays(weekStart(d), 5)
/** The draft daily report for one documented session, or null when there is one already. */
export function dailyDraft(db: Pick<DB, 'reports' | 'therapists'>, s: Session, id: string, sections: string[]): Report | null {
  if (!documented(s) || db.reports.some(r => r.type === 'daily' && r.childId === s.childId && r.start === s.date && r.therapistId === s.therapistId && r.catIds.includes(s.catId))) return null
  return { id, centreId: s.centreId, childId: s.childId, type: 'daily', start: s.date, end: s.date, catIds: [s.catId], therapistId: s.therapistId, sections, narratives: {}, status: 'draft', version: 1, created: s.date, createdBy: db.therapists.find(t => t.id === s.therapistId)?.name ?? '', comments: [], versions: [] }
}

/* Report documents */
export const SECTIONS: [string, string][] = [['profile', 'Child profile'], ['period', 'Reporting period'], ['baseline', 'Assessment baseline'], ['goals', 'Therapy goals'], ['sessions', 'Session summaries'], ['progress', 'Progress'], ['observations', 'Therapist observations'], ['improve', 'Areas of improvement'], ['support', 'Areas requiring support'], ['recommend', 'Recommendations'], ['next', 'Next-quarter plan'], ['people', 'Assessor and reviewer']]
const V = '#6356C7', P = '#B8C0FF'
export interface ReportCfg { childId: string; type: ReportType; start: string; end: string; catIds: string[]; sections: string[]; therapistId: string; narratives: Record<string, string>; status: string; version: number; id: string; createdBy: string; created: string; reviewedBy?: string }

export function missingData(db: DB, c: Pick<ReportCfg, 'childId' | 'start' | 'end' | 'catIds' | 'type'>) {
  const list = between(db.sessions.filter(s => s.childId === c.childId && c.catIds.includes(s.catId)), c.start, c.end), a = attendance(list), out: { text: string; level: 'stop' | 'warn'; ids: string[] }[] = []
  if (!list.length) out.push({ text: 'No sessions were scheduled in this period', level: 'stop', ids: [] })
  else if (!list.some(documented)) out.push({ text: 'No documented sessions in this period', level: 'stop', ids: [] })
  if (a.undocumented) out.push({ text: `${a.undocumented} completed session${a.undocumented > 1 ? 's have' : ' has'} no submitted notes`, level: 'warn', ids: list.filter(needsNotes).map(s => s.id) })
  if (a.unknown) out.push({ text: `${a.unknown} past session${a.unknown > 1 ? 's have' : ' has'} no outcome recorded`, level: 'warn', ids: list.filter(noOutcome).map(s => s.id) })
  if (c.end > TODAY) out.push({ text: `The period runs to ${fmt(c.end)}; figures cover records up to ${fmt(TODAY)}`, level: 'warn', ids: [] })
  if (c.type === 'quarterly' && !db.assessments.some(x => x.childId === c.childId && x.status === 'completed' && x.date! >= addDays(c.start, -30) && x.date! <= c.end)) out.push({ text: 'No assessment was completed for this quarter, so there is no reassessment to compare', level: 'warn', ids: [] })
  return out
}
const join = (a: string[]) => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`
const n = (k: number, w: string) => `${k} ${w}${k === 1 ? '' : 's'}`

export function buildReport(db: DB, cfg: ReportCfg): Doc {
  const c = db.children.find(x => x.id === cfg.childId)!
  const centre = db.centres.find(x => x.id === c.centreId)!, set = db.settings.find(x => x.id === c.centreId)!, L = set.levels
  const mine = db.sessions.filter(s => s.childId === c.id && cfg.catIds.includes(s.catId))
  const sum = summarise(mine, cfg.start, cfg.end), a = sum.att
  const goals = db.goals.filter(g => g.childId === c.id && cfg.catIds.includes(g.catId) && g.created <= cfg.end && (!g.closed || g.closed >= cfg.start))
  const who = (id: string) => db.therapists.find(t => t.id === id)?.name ?? 'Unassigned', cat = (id: string) => db.categories.find(t => t.id === id)?.name ?? id
  const months = monthsIn(cfg.start, cfg.end), at = cfg.end < TODAY ? cfg.end : TODAY
  const gv = (g: Goal, s = cfg.start, e = cfg.end) => goalValue(goalPoints(mine, g, s, e), g)
  const row = goals.map(g => { const v = gv(g); return { g, v, trend: goalTrend(mine, g, at) } })
  const by = (t: Trend) => row.filter(r => r.trend === t)
  const src = `Drafted from ${n(sum.docs.length, 'documented session')}, ${range(cfg.start, cfg.end)}`
  const nar = (key: string, text: string, source = src): Block => ({ t: 'text', key, text: cfg.narratives[key] ?? text, source: cfg.narratives[key] !== undefined ? 'Edited by the care team' : source })
  const done = db.assessments.filter(x => x.childId === c.id && x.status === 'completed' && cfg.catIds.includes(x.catId) && x.date! <= cfg.end).sort((x, y) => x.date!.localeCompare(y.date!))
  const S: Record<string, () => Block[]> = {
    profile: () => [{ t: 'kv', rows: [['Name', c.name], ['Child ID', c.id], ['Date of birth', `${fmt(c.dob)} (age ${age(c.dob, at)})`], ['Enrolled', fmt(c.enrolled)], ['Therapies', join(cfg.catIds.map(cat))], ['Languages', c.languages], ['School', c.school], ['Guardian', `${c.guardian.name} (${c.guardian.relation})`]] }],
    period: () => [{ t: 'kv', rows: [['Period', range(cfg.start, cfg.end)], ['Sessions planned', String(a.total)], ['Completed', String(a.completed)], ['Missed', String(a.missed)], ['Cancelled or moved', String(a.cancelled + a.rescheduled)], ['Attendance', a.pct === null ? 'No data' : `${a.pct}%`]] },
      ...(a.undocumented || a.unknown || a.upcoming ? [{ t: 'note', text: [a.undocumented && `${n(a.undocumented, 'completed session')} not yet documented`, a.unknown && `${n(a.unknown, 'past session')} with no outcome recorded`, a.upcoming && `${n(a.upcoming, 'session')} still to come`].filter(Boolean).join('; ') + '. These are not counted as lack of progress.' } as Block] : []),
      { t: 'note', text: 'Attendance is completed sessions as a share of completed plus missed sessions.' }],
    baseline: () => {
      if (!done.length) return [{ t: 'note', text: 'No completed assessment is on record for the selected therapies.' }]
      const out: Block[] = []
      for (const tid of [...new Set(done.map(x => x.templateId))]) {
        const t = db.templates.find(x => x.id === tid)!, xs = done.filter(x => x.templateId === tid), A = xs[0], B = xs.length > 1 ? xs.at(-1)! : null
        const sa = sectionScores(A, t), sb = B && sectionScores(B, t)
        if (t.scoring === 'none' || t.kind === 'licensed') out.push({ t: 'kv', rows: [[t.title, `Completed ${fmt((B ?? A).date)} by ${who((B ?? A).therapistId)}. ${t.kind === 'licensed' ? 'Licensed instrument: see the source record form.' : 'Qualitative form: no score applies.'}`]] })
        else if (t.form) out.push({ t: 'table', head: [t.title, ...(B ? [A, B] : [A]).map(x => fmt(x.date))], rows: sa.map((s, i) => [s.title, ...[s, ...(sb ? [sb[i]] : [])].map(z => z.score === null ? 'Not rated' : `${z.score} of ${z.max}`)]) })
        else out.push({ t: 'bars', title: `${t.title}: section totals out of ${sa[0].max}`, unit: '', max: Math.max(...sa.map(s => s.max)), series: B ? [{ name: `${A.label}, ${fmt(A.date)}`, color: P }, { name: `${B.label}, ${fmt(B.date)}`, color: V }] : [{ name: `${A.label}, ${fmt(A.date)}`, color: V }], rows: sa.map((s, i) => ({ label: s.title, values: B ? [s.score, sb![i]?.score ?? null] : [s.score] })) })
        if (!B) out.push({ t: 'note', text: 'Baseline only. There is no reassessment on this form to compare with yet.' })
      }
      out.push({ t: 'note', text: 'Assessment results are measured on a set form. They are separate from the therapist observations later in this report.' })
      return out
    },
    goals: () => row.length ? [{ t: 'table', head: ['Goal', 'Therapy', 'Baseline', 'This period', 'Target', 'Status'], widths: [5, 2.4, 1.6, 1.8, 1.6, 2.2], rows: row.map(({ g, v, trend }) => [g.desc, db.categories.find(k => k.id === g.catId)?.short ?? '', goalFmt(g, g.baseline, L), goalFmt(g, v, L), goalFmt(g, g.target, L), trend]) }, { t: 'note', text: `Scores "of ${L.length - 1}" use the prompt scale, from ${L[0].toLowerCase()} (0) to ${L.at(-1)!.toLowerCase()} (${L.length - 1}).` }] : [{ t: 'note', text: 'No goals were in place during this period.' }],
    sessions: () => {
      if (!sum.sessions.length) return [{ t: 'note', text: 'No sessions were scheduled in this period.' }]
      if (cfg.type === 'daily' || cfg.type === 'weekly') return sum.sessions.map(s => ({ t: 'kv', rows: [[`${fmtS(s.date)} · ${cat(s.catId)}`, `${dataState(s)} · ${who(s.therapistId)}`], ...(documented(s) ? s.activities.map(x => [x.name, `${x.attempts ? `${x.success} of ${x.attempts} successful. ` : ''}${levelName(L, x.level)}. ${x.obs}`] as [string, string]) : [])] }) as Block)
      const parts = cfg.type === 'monthly' ? weeksIn(cfg.start, cfg.end) : months
      return [{ t: 'table', head: [cfg.type === 'monthly' ? 'Week' : 'Month', 'Planned', 'Completed', 'Missed', 'Attendance', 'Goals addressed', 'Not documented'], widths: [2.4, 1.2, 1.4, 1.1, 1.5, 1.7, 1.7], rows: parts.map(([x, y]) => { const q = summarise(mine, x, y); return [cfg.type === 'monthly' ? range(x, y).replace(/ \d{4}$/, '') : monthName(x), ...(q.noSession ? ['No session', '', '', '', '', ''] : [q.att.total, q.att.completed, q.att.missed, q.att.pct === null ? 'No data' : q.att.pct + '%', q.goalIds.length, q.att.undocumented].map(String))] }) }]
    },
    progress: () => {
      const pg = row.filter(r => r.g.method === 'percent'), lg = row.filter(r => r.g.method === 'level'), out: Block[] = []
      const cmp = cfg.type === 'quarterly' ? months : [periodFor(cfg.type, addDays(cfg.start, -1)), [cfg.start, cfg.end] as [string, string]]
      const names = cfg.type === 'quarterly' ? months.map(m => monthName(m[0]).split(' ')[0]) : ['Previous period', 'This period'], cols = names.length > 2 ? ['#DCD3FF', '#A99BEF', V] : [P, V]
      const mk = (rs: typeof row, title: string, unit: string, max: number) => rs.length && out.push({ t: 'bars', title, unit, max, series: names.map((name, i) => ({ name, color: cols[i] })), rows: rs.map(r => ({ label: r.g.title, values: cmp.map(m => gv(r.g, m[0], m[1])) })) })
      mk(pg, 'Success rate by goal', '%', 100); mk(lg, `Prompt level by goal, 0 to ${L.length - 1}`, '', L.length - 1)
      return out.length ? [...out, { t: 'note', text: 'A gap marked "No data" means no measured activity was recorded. It does not mean no progress.' }] : [{ t: 'note', text: 'No measured activity in this period.' }]
    },
    observations: () => { const l = sum.docs.filter(s => s.soap.a).slice(-(cfg.type === 'quarterly' ? 4 : 3)); return l.length ? [nar('observations', l.map(s => `${fmtS(s.date)}, ${who(s.therapistId)}: ${s.soap.a}`).join('\n'), `Quoted from ${n(l.length, 'session note')}`)] : [{ t: 'note', text: 'No therapist observations were submitted in this period.' }] },
    improve: () => { const x = [...by('Achieved'), ...by('Improving')]; return [nar('improve', x.length ? x.map(r => `${r.g.title}: ${r.trend === 'Achieved' ? `goal achieved${r.g.closed ? ` on ${fmt(r.g.closed)}` : ''}` : `${goalFmt(r.g, r.v, L)} this period, against a baseline of ${goalFmt(r.g, r.g.baseline, L)}`}.`).join('\n') : 'No goal shows a measured improvement over the last eight weeks of the period.')] },
    support: () => { const x = [...by('Needs attention'), ...by('Steady')]; return [nar('support', x.length ? x.map(r => `${r.g.title}: ${r.trend === 'Steady' ? 'holding steady' : 'lower than the previous four weeks'} at ${goalFmt(r.g, r.v, L)}.`).join('\n') : `No goal needs extra attention on the recorded data.`), ...(by('Not enough data').length ? [{ t: 'note', text: `Not enough data to judge: ${join(by('Not enough data').map(r => r.g.title))}.` } as Block] : [])] },
    recommend: () => { const last = cfg.catIds.map(k => sum.docs.filter(s => s.catId === k && s.soap.p).at(-1)).filter(Boolean) as Session[], ra = done.at(-1); return last.length || ra ? [nar('recommend', [...last.map(s => `${cat(s.catId)}: ${s.soap.p}`), ...(ra?.recommendations ? [`From the ${ra.label.toLowerCase()} of ${fmt(ra.date)}: ${ra.recommendations}`] : [])].join('\n'), 'Quoted from the latest session plans and assessment')] : [{ t: 'note', text: 'No recommendations are on record for this period.' }] },
    next: () => { const x = goals.filter(g => g.status === 'active'); return [nar('next', x.length ? x.map(g => `Continue "${g.title}" towards ${goalFmt(g, g.target, L)}.`).join('\n') : 'All goals in this period are closed. New goals should be agreed at the review meeting.', 'Drafted from active goals and their targets')] },
    people: () => [{ t: 'kv', rows: [['Prepared by', `${cfg.createdBy}, ${fmt(cfg.created)}`], ['Lead therapist', who(cfg.therapistId)], ['Therapists in this period', join([...new Set(sum.docs.map(s => who(s.therapistId)))]) || 'None recorded'], ['Reviewed by', cfg.reviewedBy ?? 'Not reviewed yet'], ['Status', (cfg.status === 'finalized' ? 'Finalised' : cfg.status[0].toUpperCase() + cfg.status.slice(1))], ['Signature', set.signature]] }],
  }
  const keys = SECTIONS.filter(([k]) => cfg.sections.includes(k) && (k !== 'next' || cfg.type === 'quarterly' || cfg.type === 'monthly'))
  return { title: `${cfg.type[0].toUpperCase() + cfg.type.slice(1)} progress report`, subtitle: c.name, meta: [['Child ID', c.id], ['Period', periodLabel(cfg.type, cfg.start, cfg.end)], ['Version', String(cfg.version)], ['Status', (cfg.status === 'finalized' ? 'Finalised' : cfg.status[0].toUpperCase() + cfg.status.slice(1))]], sections: keys.map(([key, title]) => ({ key, title: key === 'next' && cfg.type === 'monthly' ? 'Next steps' : title, blocks: S[key]() })), footer: centre.reportFooter, centre: set.reportHeader || centre.name, ref: `${cfg.id} v${cfg.version}`, draft: !['approved', 'finalized'].includes(cfg.status) }
}

export function buildAssessmentDoc(db: DB, a: Assessment, family = false): Doc {
  if (db.templates.find(x => x.id === a.templateId)?.form === 'ot') return otDoc(db, a, family)
  const c = db.children.find(x => x.id === a.childId)!, t = db.templates.find(x => x.id === a.templateId)!, centre = db.centres.find(x => x.id === a.centreId)!, who = db.therapists.find(x => x.id === a.therapistId)
  const sc = sectionScores(a, t), secs = templateSections(t, a.templateVersion), text = (v: string): Block => v ? { t: 'text', key: '', text: v, source: `Recorded by ${who?.name ?? 'the assessor'}` } : { t: 'note', text: 'Not recorded.' }
  return {
    title: 'Assessment report', subtitle: c.name, meta: [['Form', `${t.title}, version ${a.templateVersion}`], ['Type', a.label], ['Date', fmt(a.date)], ['Assessor', who?.name ?? 'Unassigned']], centre: centre.name, footer: centre.reportFooter, ref: `${a.id} v${a.templateVersion}`, draft: a.status !== 'completed',
    sections: [
      { key: 'c', title: 'Child details', blocks: [{ t: 'kv', rows: [['Name', c.name], ['Child ID', c.id], ['Date of birth', `${fmt(c.dob)} (age ${age(c.dob, a.date ?? TODAY)})`], ['Languages', c.languages]] }] },
      { key: 's', title: 'Scoring', blocks: sc.some(x => x.score !== null) ? [{ t: 'bars', title: 'Section totals', unit: '', max: Math.max(...sc.map(x => x.max)), series: [{ name: a.label, color: V }], rows: sc.filter(x => x.max).map(x => ({ label: `${x.title} (of ${x.max})`, values: [x.score] })) }, { t: 'note', text: 'Totals add 0 to 4 ratings on a centre-created form. They are not norm-referenced scores.' }] : [{ t: 'note', text: t.kind === 'licensed' ? 'Licensed instrument. Item content and scoring rules stay with the publisher; only recorded totals appear here.' : 'This is a qualitative form. No score applies.' }] },
      ...secs.map(s => ({ key: s.id, title: s.title, blocks: [{ t: 'table', head: ['Question', 'Response'], widths: [3, 2], rows: s.questions.map(q => [q.text, answerText(q.type, a.responses[q.id])]) } as Block, ...(a.notes[s.id] ? [text(a.notes[s.id])] : [])] })),
      { key: 'st', title: 'Strengths', blocks: [text(a.strengths)] }, { key: 'n', title: 'Areas needing support', blocks: [text(a.needs)] }, { key: 'r', title: 'Recommendations', blocks: [text(a.recommendations)] },
    ],
  }
}
export const daysUntil = (d: string) => diffDays(TODAY, d)
/** Sessions of one therapist in the week of `ref`, and whether that is more than agreed. */
export const weekLoad = (t: Therapist, sessions: Session[], ref = TODAY) => { const w = weekStart(ref), l = sessions.filter(s => s.therapistId === t.id && s.date >= w && s.date <= addDays(w, 6) && live(s)); return { n: l.length, list: l, over: l.length > t.capacity } }
