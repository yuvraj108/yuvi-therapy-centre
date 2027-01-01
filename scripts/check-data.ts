// Data integrity checks for the sample centre. Run with: npm run test:data
import { seed } from '../src/lib/seed.ts'
import { FIELDS, SAFETY, adhd, mchat, missing, priorities } from '../src/lib/ot/form.ts'
import { buildAssessmentDoc, attendance, buildReport, conflictsFor, documented, goalTrend, live, monthsIn, needsNotes, noOutcome, reportsDue, summarise, weeksIn } from '../src/lib/logic.ts'
import { TODAY } from '../src/lib/date.ts'
const { db } = seed(); let bad = 0
const ok = (name: string, pass: boolean, info: unknown = '') => { console.log(pass ? 'ok  ' : 'FAIL', name, info); if (!pass) bad++ }
ok('46 unique children', new Set(db.children.map(c => c.name)).size === 46); ok('10 therapists', db.therapists.length === 10)
ok('ids unique', Object.values(db).every(l => new Set((l as { id: string }[]).map(x => x.id)).size === l.length))
ok('every record has a centre', Object.entries(db).every(([k, l]) => k === 'centres' || k === 'users' || k === 'settings' || (l as { centreId?: string }[]).every(x => x.centreId)))
ok('some children have several therapists', db.children.filter(c => db.assignments.filter(a => a.childId === c.id).length > 1).length > 20)
ok('therapist matches discipline', db.assignments.every(a => db.therapists.find(t => t.id === a.therapistId)!.catIds.includes(a.catId)))
ok('no future session has results', db.sessions.every(s => s.date <= TODAY || (s.status !== 'completed' && !s.activities.length)))
ok('successes never exceed attempts', db.sessions.every(s => s.activities.every(a => (a.success ?? 0) <= (a.attempts ?? 99))))
ok('activities link to the same child', db.sessions.every(s => s.activities.every(a => db.goals.find(g => g.id === a.goalId)?.childId === s.childId)))
const clash = db.sessions.filter(s => live(s) && s.date >= TODAY && conflictsFor(db.sessions, s).length); ok('only the deliberate clash', clash.length === 2, clash.map(s => s.id))
let wk = true, mo = true
for (const c of db.children) { const l = db.sessions.filter(s => s.childId === c.id); for (const [a, b] of monthsIn('2026-07-01', '2026-12-31')) { const m = summarise(l, a, b).att.completed; if (weeksIn(a, b).reduce((n, [x, y]) => n + summarise(l, x, y).att.completed, 0) !== m) wk = false } if (monthsIn('2026-10-01', '2026-12-31').reduce((n, [a, b]) => n + summarise(l, a, b).att.completed, 0) !== summarise(l, '2026-10-01', '2026-12-31').att.completed) mo = false }
ok('weekly totals add up to monthly', wk); ok('monthly totals add up to quarterly', mo)
ok('every therapist has four days of daily drafts', db.therapists.every(t => new Set(db.reports.filter(r => r.type === 'daily' && r.status === 'draft' && r.therapistId === t.id).map(r => r.start)).size === 4))
ok('no daily report without submitted notes', db.reports.filter(r => r.type === 'daily').every(r => db.sessions.some(s => s.childId === r.childId && s.date === r.start && s.therapistId === r.therapistId && documented(s))))
ok('reports build for all children', db.reports.every(r => buildReport(db, { ...r }).sections.length >= 11))
const otT = db.templates.filter(t => t.form === 'ot'), otE = db.assessments.filter(a => a.templateId === otT[0]?.id)
ok('one occupational therapy form', otT.length === 1 && otT[0].status === 'published'); ok('no other form can be started for OT', db.templates.filter(t => t.status === 'published' && t.catIds.includes('OT')).every(t => t.form === 'ot'), db.templates.filter(t => t.status === 'published' && t.catIds.includes('OT')).map(t => t.title))
ok('open OT assessments use the new form', db.assessments.filter(a => a.catId === 'OT' && a.status !== 'completed').every(a => a.templateId === otT[0].id)); ok('finished older results are kept', db.assessments.some(a => a.templateId === 'T1' && a.status === 'completed'))
ok('sample answers are clean', otE.every(a => Object.values(a.responses).every(v => v === v && v !== ''))); ok('sample answers are on the form', otE.every(a => Object.keys(a.responses).every(k => FIELDS.some(f => f.k === k || f.k + '_c' === k || f.k + '_a' === k) || /^(sp|mc|ad|p\d)_|^s12_(sig|rev)$/.test(k))), otE.flatMap(a => Object.keys(a.responses).filter(k => !FIELDS.some(f => f.k === k || f.k + '_c' === k || f.k + '_a' === k) && !/^(sp|mc|ad|p\d)_|^s12_(sig|rev)$/.test(k))))
const E9 = db.assessments.find(a => a.id === 'E900')!, team = JSON.stringify(buildAssessmentDoc(db, E9)), fam = JSON.stringify(buildAssessmentDoc(db, E9, true))
ok('the finished sample is complete', !missing(E9.responses).length, missing(E9.responses)); ok('the family copy leaves out safety and staff notes', SAFETY.every(f => !fam.includes(f.l)) && !fam.includes('How parents feel') && SAFETY.some(f => team.includes(f.l)))
ok('half an ADHD screen gives no result', !adhd({ ad_i0: 0, ad_i1: 0 }).over && /answer/i.test(adhd({ ad_i0: 0 }).say), adhd({ ad_i0: 0 }).say); ok('M-CHAT bands', [0, 2, 3, 7, 8, 20].map(n => mchat({ mc_score: n })?.risk).join() === 'Low,Low,Medium,Medium,High,High' && mchat({ mc_score: 21 }) === null)
ok('priority sums', priorities({ p1_i: 9, p1_p: 3 }).rows[0].pr === 63 && priorities({ p1_i: 9, p1_p: 3 }).rows[0].level === 'High')
const count = (f: (x: string) => boolean, l: string[]) => l.filter(f).length
const tr = db.goals.map(g => goalTrend(db.sessions.filter(s => s.childId === g.childId), g))
console.log({ sessions: db.sessions.length, today: db.sessions.filter(s => s.date === TODAY).length, documented: db.sessions.filter(documented).length, needNotes: db.sessions.filter(needsNotes).length, noOutcome: db.sessions.filter(noOutcome).length, att: attendance(db.sessions).pct, goals: db.goals.length, trends: Object.fromEntries([...new Set(tr)].map(t => [t, count(x => x === t, tr)])), reports: db.reports.length, due: reportsDue(db).filter(d => d.type === 'quarterly' && !d.report).length, assess: Object.fromEntries(['completed', 'pending', 'in progress'].map(k => [k, db.assessments.filter(a => a.status === k).length])), T01today: db.sessions.filter(s => s.therapistId === 'T01' && s.date === TODAY).map(s => s.start + s.status + s.doc), perTher: db.therapists.map(t => t.id + ':' + db.sessions.filter(s => s.therapistId === t.id && s.date >= '2026-12-14' && s.date <= '2026-12-19').length + '/' + t.capacity).join(' ') })
process.exit(bad ? 1 : 0)
