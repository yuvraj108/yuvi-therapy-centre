// Job titles, staff profiles and which parts of a profile are still empty.
import type { Category, DB, Profile, Therapist, User } from './types.ts'

const PERSON: Record<string, string> = { 'Occupational therapy': 'Occupational therapist', 'Speech therapy': 'Speech therapist', ABA: 'Behaviour therapist', 'Special education': 'Special educator', Physiotherapy: 'Physiotherapist' }
/** What a person who gives this therapy is called. Works for therapies a centre adds itself. */
export const personOf = (c: Pick<Category, 'name'>) => PERSON[c.name] ?? (/therapy$/i.test(c.name) ? c.name.replace(/therapy$/i, 'therapist') : `${c.name} therapist`)
export function therapyTitle(catIds: string[], cats: Category[], senior = false) {
  const n = catIds.map(i => cats.find(c => c.id === i)).filter(c => !!c).map(c => personOf(c)), t = n.length ? n.map((x, i) => i ? x[0].toLowerCase() + x.slice(1) : x).join(' and ') : 'Therapist'
  return senior ? `Senior ${t[0].toLowerCase()}${t.slice(1)}` : t
}
/** The full job title, for example "Senior speech therapist". */
export function jobTitle(u: Pick<User, 'role' | 'job' | 'therapistId'>, db: Pick<DB, 'therapists' | 'categories'>): string {
  if (u.role === 'admin') return 'Administrator'
  if (u.role === 'manager') return u.job ?? 'Program manager'
  if (u.role === 'parent') return 'Parent'
  return therapyTitle(db.therapists.find(t => t.id === u.therapistId)?.catIds ?? [], db.categories, u.role === 'reviewer')
}

export const BODIES = ['Rehabilitation Council of India (RCI)', 'Allied and healthcare council (NCAHP or state)', 'Behavior Analyst Certification Board (BACB)', 'International Behavior Analysis Organization (IBAO)', 'Other']
export const AGES = ['0 to 3', '4 to 6', '7 to 11', '12 to 18']
/** Only the office ticks these, after seeing the proof. */
export const CHECKS: [string, string][] = [['identity', 'Photo ID seen'], ['certificates', 'Certificates seen'], ['licence', 'Licence checked on the official register'], ['police', 'Police check done'], ['references', 'References called']]
export const checksFor = (therapist: boolean) => CHECKS.filter(c => therapist || c[0] !== 'licence')
export const blankProfile = (): Profile => ({ about: '', phone: '', languages: [], city: '', emergency: { name: '', relation: '', phone: '' }, education: [], courses: [], jobs: [], ages: [], years: 0, checks: {} })
/** Parts of a profile, and whether each is filled. */
export function parts(u: User, t?: Therapist): [string, boolean][] {
  const p = u.profile ?? blankProfile()
  return [['Photo', !!(p.photo ?? t?.photo)], ['About', !!p.about], ['Education', p.education.length > 0], ...(t ? [['Licence', !!p.licence?.number], ['Age groups', p.ages.length > 0]] as [string, boolean][] : []), ['Work history', p.jobs.length > 0], ['Languages', p.languages.length > 0], ['Phone', !!(p.phone || t?.phone)], ['Emergency contact', !!p.emergency.phone]]
}
