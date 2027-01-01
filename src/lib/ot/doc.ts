// The occupational therapy report. It lists every answered question in the order of the form, and nothing that was left blank.
import type { Assessment, Block, DB, Doc } from '../types.ts'
import { TODAY, age, diffDays, fmt } from '../date.ts'
import { ADHD_SCALE, ADHD, SCALES, SECS, SP_PARTS, adhd, has, list, mchat, otScores, priorities, summary, type Ans, type F, type Group } from './form.ts'

const V = '#6356C7'
export const shown = (f: F, r: Ans) => f.t === 'many' ? list(r[f.k]).join(', ') : f.t === 'date' ? fmt(String(r[f.k])) : has(r, f.k) ? `${r[f.k]}${f.unit ? ' ' + f.unit : ''}` : ''
const note = (f: F, r: Ans) => f.c && has(r, f.k + '_c') ? String(r[f.k + '_c']).trim() : ''
/** Age in years and months on the day of the assessment. */
export const ageText = (dob: string, at: string) => { const m = (+at.slice(0, 4) - +dob.slice(0, 4)) * 12 + +at.slice(5, 7) - +dob.slice(5, 7) - (at.slice(8) < dob.slice(8) ? 1 : 0); return `${Math.floor(m / 12)} years ${m % 12} months` }
export const ageMonths = (dob: string, at: string) => Math.floor(diffDays(dob, at) / 30.44)

function groupBlocks(g: Group, r: Ans): Block[] {
  const out: Block[] = [], kv: [string, string][] = [], yes: string[][] = [], rated: string[][] = [], any = (f: F) => has(r, f.k) || note(f, r) || has(r, f.k + '_a')
  const miles = g.fs.some(f => f.scale === 'mile')
  for (const f of g.fs.filter(any)) {
    const v = shown(f, r), n = note(f, r)
    if (f.t === 'sketch') out.push({ t: 'img', src: String(r[f.k]), alt: f.l })
    else if (f.t === 'yn') yes.push([f.l, v || 'No answer', n])
    else if (f.t === 'rate') { const full = SCALES[f.scale!].key.find(x => x[0] === v); rated.push(miles ? [f.l, f.note!, String(r[f.k + '_a'] ?? ''), v, n] : [f.tag ? `${f.tag}: ${f.l}` : f.l, v ? f.scale === 'adl' && v !== 'N/A' ? `${v}: ${full![1].toLowerCase()}` : v : '', n]) }
    else kv.push([f.l, [v, n].filter(Boolean).join('. ')])
  }
  if (g.title && (kv.length || yes.length || rated.length || out.length)) out.unshift({ t: 'head', text: g.title })
  if (kv.length) out.push({ t: 'kv', rows: kv })
  if (rated.length) out.push(miles ? { t: 'table', head: ['Milestone', 'Usual age', 'This child', 'Result', 'Comment'], widths: [3, 1.8, 1.8, 1.5, 3], rows: rated } : { t: 'table', head: ['Skill', 'Result', 'Comment'], widths: [3.4, 2.2, 3], rows: rated })
  if (yes.length) out.push({ t: 'table', head: ['Question', 'Answer', 'Comment'], widths: [3.6, 1, 3], rows: yes })
  return out
}

/** What was recorded for the optional assessments. Empty when none was added. */
export function extraBlocks(r: Ans): Block[] {
  const out: Block[] = []
  if (r.sp_on) { out.push({ t: 'head', text: 'Sensory Profile 2' }); for (const [title, l] of Object.entries(SP_PARTS)) { const rows = l.filter(([k]) => has(r, k) || has(r, k + '_r')).map(([k, n]) => [n, String(r[k] ?? ''), String(r[k + '_r'] ?? '')]); if (rows.length) out.push({ t: 'table', head: [title, 'Raw total', 'Result on the paper form'], widths: [3, 1.4, 3], rows }) } if (has(r, 'sp_note')) out.push({ t: 'kv', rows: [['Comment', String(r.sp_note)]] }); out.push({ t: 'note', text: 'Totals were copied from the centre’s own paper form. The questions and scoring belong to Pearson and are not kept here.' }) }
  if (r.mc_on) { const m = mchat(r); out.push({ t: 'head', text: 'M-CHAT-R/F' }, { t: 'kv', rows: [['Score', m ? `${m.n} of 20. ${m.risk} risk.` : 'Not entered'], ...(m ? [['Next step', m.say] as [string, string]] : []), ...(has(r, 'mc_fu') ? [['Follow-up interview', String(r.mc_fu)] as [string, string]] : []), ...(has(r, 'mc_note') ? [['Comment', String(r.mc_note)] as [string, string]] : [])] }, { t: 'note', text: 'M-CHAT-R/F © 2009 Diana Robins, Deborah Fein and Marianne Barton. A screen is not a diagnosis.' }) }
  if (r.ad_on) { const a = adhd(r); out.push({ t: 'head', text: 'ADHD screener' }, ...(a.done ? [{ t: 'table', head: ['Part', 'Often or very often', 'Answered'], rows: a.g.map(x => [x.title, `${x.often} of 9`, `${x.done} of 9`]) } as Block, { t: 'table', head: ['Question', 'Answer'], widths: [4, 1.3], rows: ADHD.flatMap(([, k, qs]) => qs.flatMap((q, i) => r[k + i] === undefined ? [] : [[q, ADHD_SCALE[+r[k + i]]]])) } as Block] : []), { t: 'kv', rows: [['Result', a.say], ...(has(r, 'ad_age') ? [['Several signs before age 12', String(r.ad_age)] as [string, string]] : []), ...(has(r, 'ad_two') ? [['Seen in two or more places', String(r.ad_two)] as [string, string]] : []), ...(has(r, 'ad_note') ? [['Comment', String(r.ad_note)] as [string, string]] : [])] }, { t: 'note', text: 'A screen only. A diagnosis needs a full evaluation by a qualified clinician.' }) }
  return out
}

/** `family` leaves out the safety check, the family’s attitude and behaviour notes, and the family tree. */
export function otDoc(db: DB, a: Assessment, family = false): Doc {
  const c = db.children.find(x => x.id === a.childId)!, centre = db.centres.find(x => x.id === a.centreId)!, who = db.therapists.find(x => x.id === a.therapistId)?.name ?? 'Unassigned', r = a.responses, at = String(r.s1_assessDate || a.date || TODAY), s = summary(r), sc = otScores(r).filter(x => x.score !== null), p = priorities(r), extra = extraBlocks(r)
  const sections: Doc['sections'] = []
  for (const x of SECS) {
    if (family && x.staff) continue
    const blocks = x.custom === 'extra' ? extra : x.groups.filter(g => !(family && g.safety)).flatMap(g => groupBlocks(family ? { ...g, fs: g.fs.filter(f => f.t !== 'sketch') } : g, r))
    if (x.id === 's1') blocks.unshift({ t: 'kv', rows: [['Name', c.name], ['Child ID', c.id], ['Date of birth', `${fmt(c.dob)} (${ageText(c.dob, at)})`], ['Gender', c.gender], ['Languages', c.languages], ['Parent or guardian', `${c.guardian.name} (${c.guardian.relation.toLowerCase()})`], ['Contact', [c.guardian.phone, c.guardian.email].filter(Boolean).join(', ')]] })
    if (x.custom === 'plan') {
      if (p.filled.length) blocks.unshift({ t: 'head', text: 'Priority problems' }, { t: 'table', head: ['Problem or goal area', 'Importance', 'Performance', 'Satisfaction', 'Priority'], widths: [4, 1.5, 1.6, 1.5, 1.7], rows: p.filled.map(y => [y.text || `Problem ${y.i}`, String(y.imp ?? ''), String(y.perf ?? ''), String(y.sat ?? ''), y.pr === null ? '' : `${y.pr}, ${y.level!.toLowerCase()}`]) }, { t: 'note', text: 'Each rating is 1 to 10. Priority is importance times (10 minus performance). It helps with order and is not a standard score.' })
      sections.push({ key: 'sum', title: 'Results at a glance', blocks: [
        ...(s.motor.ok + s.motor.some + s.motor.hard ? [{ t: 'kv', rows: [['Movement and coordination', `${s.motor.ok} intact, ${s.motor.some} emerging, ${s.motor.hard} impaired`]] } as Block] : []),
        ...(s.miles.ok + s.miles.late ? [{ t: 'kv', rows: [['Milestones', `${s.miles.ok} on time, ${s.miles.late} delayed`]] } as Block] : []),
        ...(sc.length ? [{ t: 'bars', title: 'Points in each area', unit: '', max: 1, share: true, series: [{ name: a.label, color: V }], rows: sc.map(y => ({ label: y.title, values: [y.score! / y.max], show: `${y.score} of ${y.max}` })) } as Block, { t: 'note', text: 'Movement: intact 2, emerging 1, impaired 0. Daily living: independent 5, down to dependent 0. Blank and N/A rows are left out. These are not standard scores.' } as Block] : []),
        ...(s.good.length ? [{ t: 'head', text: 'Going well' }, { t: 'list', items: s.good }] as Block[] : []), ...(s.needs.length ? [{ t: 'head', text: 'Needs support' }, { t: 'list', items: s.needs }] as Block[] : []),
        ...(!family && s.safety.length ? [{ t: 'head', text: 'Safety' }, { t: 'list', items: s.safety.map(f => f.l + (has(r, f.k + '_c') ? `. ${r[f.k + '_c']}` : '')) }] as Block[] : []),
      ] })
    }
    if (blocks.length) sections.push({ key: x.id, title: x.title, blocks })
  }
  sections.push({ key: 'sign', title: 'Signature', blocks: [{ t: 'kv', rows: [['Prepared by', who], ['Signed', has(r, 's12_sig') ? `${r.s12_sig}, ${fmt(a.status === 'completed' ? a.date : at)}` : 'Not signed yet'], ...(family ? [] : [['Reviewer', has(r, 's12_rev') ? `${r.s12_rev}. Review not recorded.` : 'None chosen'] as [string, string]])] }] })
  return { title: 'Occupational therapy assessment', subtitle: c.name, meta: [['Date', fmt(at)], ['Age', `${age(c.dob, at)} years`], ['Type', String(r.s1_evalType ?? a.label)], ['Copy for', family ? 'Family' : 'Care team']], centre: centre.name, footer: centre.reportFooter, ref: `${a.id} v${a.templateVersion}`, draft: a.status !== 'completed', sections: sections.filter(x => x.blocks.length) }
}
