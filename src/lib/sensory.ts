/** YUVi's own sensory questionnaire. Every question was written for YUVi. Do not paste items or score tables from a published test here. */
import type { Glyph } from './family/glyphs.ts'
import type { Assessment, Question, Section } from './types.ts'

export type Pattern = 'S' | 'A' | 'N' | 'M'
export const PATTERNS: Record<Pattern, { title: string; text: string; g: Glyph; ink: string; bg: string }> = {
  S: { title: 'Looks for more', text: 'Enjoys strong sound, touch or movement and goes to find it.', g: 'sparkles', ink: '#9A4A05', bg: '#FFF1E0' },
  A: { title: 'Stays away', text: 'Moves away from things that feel like too much.', g: 'shield-check', ink: '#1D4ED8', bg: '#EAF1FF' },
  N: { title: 'Notices quickly', text: 'Picks up small sounds, sights or feelings that others miss.', g: 'eye', ink: '#166534', bg: '#E7F6EC' },
  M: { title: 'Does not notice', text: 'Needs stronger or repeated signals before responding.', g: 'circle-dashed', ink: '#A21457', bg: '#FDEAF3' },
}
export const OFTEN = ['Almost never', 'Sometimes', 'About half the time', 'Often', 'Nearly always']
export const CANNOT = 'I cannot say'
export const AGE = [3, 14] as const

const AREAS: [string, Glyph, string[]][] = [
  ['Hearing', 'ear', ['S:asks for the same song or sound again and again', 'A:leaves the room when the mixer, pressure cooker or drill starts', 'N:hears a far-off scooter or bird before anyone else does', 'M:does not turn when the doorbell or phone rings', 'A:asks to go home from weddings, festivals or other loud places']],
  ['Seeing', 'eye', ['S:spends a long time with things that spin, shine or flash', 'A:turns away from a busy screen or a crowded shelf', 'N:spots a tiny change at home, such as a moved photo', 'M:leaves part of a page or plate untouched without noticing it', 'N:loses the place when a page has many pictures']],
  ['Touch', 'hand', ['S:digs both hands into rice, sand or dough at every chance', 'A:pulls away from a hug or a hand on the shoulder', 'N:complains about labels, seams or a new school uniform', 'M:does not notice a twisted sock or a shirt worn back to front', 'A:refuses to have glue, paint or oil on the skin']],
  ['Moving', 'footprints', ['S:asks for one more turn on the swing or slide, many times', 'A:keeps both feet on the ground when others climb or jump', 'N:feels sick or upset in a car, lift or auto-rickshaw', 'M:does not put out a hand when starting to fall', 'S:runs or spins when there is nothing else to do']],
  ['Body and strength', 'dumbbell', ['S:pushes, pulls or carries heavy things for fun', 'M:presses too hard or too softly with a pencil', 'M:slides down in the chair during a meal or homework', 'M:knocks over a glass when reaching for it', 'S:asks for tight hugs or squeezes into small spaces']],
  ['Food and smell', 'utensils', ['S:asks for very spicy, sour or crunchy food', 'A:leaves the table because of how the food looks or smells', 'N:can tell when a brand or recipe has changed', 'M:does not notice when food is too hot', 'A:keeps different foods from touching on the plate']],
  ['Daily routines', 'house', ['S:turns dressing or bathing into a chasing or jumping game', 'A:puts off bath time or tooth brushing', 'N:wakes at a small sound or a little light', 'M:needs reminders to drink, eat or use the toilet', 'A:wants to wear the same few clothes every day']],
  ['Feelings', 'heart', ['N:cries or gets angry at the end of a noisy day', 'A:goes to a quiet corner when visitors come', 'S:gets louder and more excited as play goes on', 'M:shows little on the face when something exciting happens', 'N:takes a long time to settle after a fright']],
  ['Attention', 'target', ['N:stops working when someone talks nearby', 'M:seems far away in thought during group time', 'S:fiddles with something while listening', 'A:asks to work alone, away from the group', 'M:starts a task only after the second or third reminder']],
]
export const sensorySections = (): Section[] => AREAS.map(([title, glyph, qs], i) => ({ id: `SN${i + 1}`, title, glyph, instructions: 'Think about the last month, at home and outside.', questions: qs.map((q, k) => ({ id: `SN${i + 1}-${k + 1}`, type: 'often', text: q.slice(2), required: true, pattern: q[0] as Pattern })) }))

/** 0 means "cannot say": it is an answer, but it adds no points and is left out of the possible total. */
export interface Tally { points: number; of: number; often: number; asked: number; skipped: number; values: (number | undefined)[] }
export function tally(qs: Question[], r: Assessment['responses']): Tally {
  const values = qs.map(q => r[q.id] === undefined ? undefined : +r[q.id]), got = values.filter((v): v is number => !!v)
  return { points: got.reduce((a, b) => a + b, 0), of: got.length * 5, often: got.filter(v => v >= 4).length, asked: got.length, skipped: values.filter(v => v === 0).length, values }
}
export const allOften = (secs: Section[]) => secs.flatMap(s => s.questions.filter(q => q.type === 'often'))
export const byPattern = (secs: Section[], r: Assessment['responses']) => (Object.keys(PATTERNS) as Pattern[]).map(k => ({ k, ...PATTERNS[k], t: tally(allOften(secs).filter(q => q.pattern === k), r) }))
