// Fictional sample centre. Deterministic: the same data is generated on every load.
import { allOften, sensorySections } from './sensory.ts'
import { AGES, BODIES } from './people.ts'
import { goalTrend } from './logic.ts'
import type { Profile, Activity, Assessment, Assignment, Audit, Category, Child, DB, DocFile, Goal, Permissions, Question, Report, Section, Session, Settings, Template, Therapist, User, FamilyReport, PartKey, ProfilePart } from './types.ts'
import { TODAY, addDays, addMonths, diffDays, dow, fmt, monthEnd, monthStart, quarterStart, weekStart } from './date.ts'
import { SECTIONS, buildReport, dailyDraft, documented, isPast } from './logic.ts'

function rng(seed: number) { let a = seed; const f = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }; return f }
const C = 'YC1'
export const LEVELS = ['Not demonstrated', 'Physical assistance', 'Gestural prompts', 'Verbal prompts', 'Independent']

export const makeCategories = (centreId: string, pre = ''): Category[] => ([
  ['OT', 'Occupational therapy', 'OT', '#6356C7', 'Daily living, sensory regulation and hand skills.', ['Sensory integration', 'Handwriting', 'Feeding'], ['Regulation on arrival', 'Equipment used']],
  ['ST', 'Speech therapy', 'Speech', '#C2509B', 'Speech, language and communication.', ['Early language', 'Articulation', 'AAC'], ['Communication mode', 'Language used']],
  ['ABA', 'ABA', 'ABA', '#2F86C9', 'Skill building through structured teaching.', ['Early intervention', 'Social skills'], ['Reinforcer used', 'Behaviour noted']],
  ['SE', 'Special education', 'Special ed', '#B7791F', 'Learning support and school readiness.', ['Literacy', 'Numeracy', 'School readiness'], ['Learning material']],
  ['PT', 'Physiotherapy', 'Physio', '#2E9A7A', 'Strength, balance and movement.', ['Paediatric physiotherapy', 'Gait'], ['Equipment used', 'Fatigue noted']],
] as [string, string, string, string, string, string[], string[]][]).map(([id, name, short, color, desc, specialisms, noteFields]) => ({ id: pre + id, centreId, name, short, color, desc, active: true, specialisms, noteFields }))

export const makeSettings = (id: string): Settings => ({
  id, duration: 45, workDays: [1, 2, 3, 4, 5, 6], open: '09:00', close: '18:00', breakAt: '13:00', recurringWeeks: 4, cancelHours: 24, allowTherapistReschedule: true,
  holidays: [{ date: '2026-08-15', name: 'Independence Day' }, { date: '2026-10-02', name: 'Gandhi Jayanti' }, { date: '2026-11-09', name: 'Diwali' }, { date: '2026-12-25', name: 'Christmas' }],
  levels: LEVELS, reportSections: SECTIONS.map(s => s[0]), reportHeader: '', signature: 'Signed by the lead therapist and centre administrator', reportLanguage: 'English', defaultReport: 'quarterly',
  notify: { 'Appointment reminders': { app: true, email: true, lead: 1 }, 'Missing documentation': { app: true, email: true, lead: 1 }, 'Assessment reminders': { app: true, email: false, lead: 7 }, 'Quarterly report due': { app: true, email: true, lead: 14 }, 'Approval requests': { app: true, email: false, lead: 0 }, 'Therapist invitations': { app: true, email: false, lead: 3 } },
})
export const defaultPerms = (): Permissions => ({ allChildren: false, assess: true, document: true, goals: true, contribute: true, approve: false, analytics: true, download: true, records: true, schedule: false, team: false, staff: false, childProfile: true })
/** Starting switches for an office login. One login type covers three jobs; the switches make the difference. */
export const JOBS: Record<string, { note: string; perms: Permissions }> = {
  'Program manager': { note: 'Runs the calendar, care teams and staff logins, and approves reports', perms: { allChildren: true, assess: false, document: false, goals: false, contribute: true, approve: true, analytics: true, download: true, records: true, schedule: true, team: true, staff: true, childProfile: false } },
  'Front desk': { note: 'Books sessions. Cannot read therapy notes', perms: { allChildren: true, assess: false, document: false, goals: false, contribute: false, approve: false, analytics: false, download: false, records: false, schedule: true, team: false, staff: false, childProfile: false } },
  HR: { note: 'Adds and removes staff logins. Cannot see children', perms: { allChildren: false, assess: false, document: false, goals: false, contribute: false, approve: false, analytics: false, download: false, records: false, schedule: false, team: false, staff: true, childProfile: false } },
}

const TH: [string, string, string, string, number, number, number][] = [
  ['Ananya Kulkarni', 'OT', 'BOT, MOT (Paediatrics)', 'Sensory integration', 7, 18, 6], ['Vikram Shetty', 'OT', 'BOT', 'Handwriting and fine motor', 4, 18, 1], ['Farah Siddiqui', 'OT', 'BOT, MOT', 'Feeding and daily living', 9, 16, 2],
  ['Rohan Iyer', 'ST', 'MASLP', 'AAC and early language', 12, 16, 6], ['Nisha Fernandes', 'ST', 'BASLP', 'Articulation', 5, 18, 5], ['Harpreet Gill', 'ST', 'BASLP, MASLP', 'Fluency and language', 6, 18, 1],
  ['Meghna Rao', 'ABA', 'MSc Psychology, RBT', 'Early intervention', 6, 20, 6], ['Arvind Nair', 'ABA', 'MA Applied Psychology', 'Social skills', 3, 20, 3],
  ['Sunita Bhosale', 'SE', 'BEd Special Education', 'School readiness', 14, 20, 6], ['Joel Mathew', 'PT', 'BPT, MPT (Paediatrics)', 'Gait and balance', 8, 18, 5],
]
// name | gender | date of birth | therapies | guardian | relation | languages
const KIDS = `Aarav Deshmukh|M|2019-04-12|OT,ST|Sneha Deshmukh|Mother|Marathi, English
Ishita Menon|F|2020-08-03|ST,OT|Prakash Menon|Father|Malayalam, English
Kabir Ansari|M|2018-11-21|ABA,ST|Rukhsar Ansari|Mother|Hindi, Urdu
Diya Patwardhan|F|2021-01-17|OT|Kedar Patwardhan|Father|Marathi
Reyansh Gupta|M|2017-06-09|SE,OT|Pooja Gupta|Mother|Hindi, English
Zoya Khan|F|2019-09-28|ST|Imran Khan|Father|Hindi, English
Advait Joshi|M|2020-02-14|OT,PT|Mrunal Joshi|Mother|Marathi, English
Tara D'Souza|F|2018-03-30|SE,ST|Melwyn D'Souza|Father|English, Konkani
Vihaan Reddy|M|2021-05-22|ABA,OT|Lavanya Reddy|Mother|Telugu, English
Myra Chatterjee|F|2019-12-05|ST,ABA|Sourav Chatterjee|Father|Bengali, English
Arjun Pillai|M|2016-07-18|SE|Radhika Pillai|Mother|Malayalam, English
Saanvi Bhatt|F|2020-10-11|PT,OT|Hiren Bhatt|Father|Gujarati, Hindi
Neil Fernandes|M|2018-01-25|OT,SE|Carol Fernandes|Mother|English
Anvi Kale|F|2021-07-07|ST|Sameer Kale|Father|Marathi, Hindi
Yash Thakur|M|2017-10-02|ABA,SE|Kiran Thakur|Mother|Hindi
Kiara Bajaj|F|2019-02-19|OT,ST|Nitin Bajaj|Father|Hindi, English
Dev Malhotra|M|2015-12-13|SE,ST|Ritu Malhotra|Mother|Hindi, English
Riya Sawant|F|2020-06-26|PT|Ganesh Sawant|Father|Marathi
Atharv Kamble|M|2018-08-15|ABA,OT,ST|Vaishali Kamble|Mother|Marathi, Hindi
Pari Agarwal|F|2021-03-09|ST,OT|Mohit Agarwal|Father|Hindi, English
Omkar Jadhav|M|2017-04-04|OT|Sangeeta Jadhav|Mother|Marathi
Naina Kapoor|F|2018-12-29|ABA|Varun Kapoor|Father|Hindi, English
Rudra Naik|M|2019-07-23|ST,SE|Shilpa Naik|Mother|Konkani, Marathi
Aadhya Srinivasan|F|2020-04-16|OT,ST|Karthik Srinivasan|Father|Tamil, English
Ibrahim Shaikh|M|2016-09-08|PT,SE|Nazneen Shaikh|Mother|Hindi, Marathi
Meher Sandhu|F|2019-05-31|ST|Gurdeep Sandhu|Father|Punjabi, English
Aryan Kulshreshtha|M|2018-06-20|OT,ABA|Anjali Kulshreshtha|Mother|Hindi, English
Trisha Gowda|F|2021-09-14|PT,ST|Naveen Gowda|Father|Kannada, English
Shaurya Pandit|M|2017-02-27|SE,OT|Madhuri Pandit|Mother|Marathi, English
Inaya Qureshi|F|2020-12-01|ABA,ST|Salman Qureshi|Father|Urdu, Hindi
Pranav Hegde|M|2019-10-10|ST,OT|Deepa Hegde|Mother|Kannada, English
Avni Shah|F|2018-05-06|OT,SE|Jignesh Shah|Father|Gujarati, English
Krish Wagh|M|2016-03-15|ABA,SE|Archana Wagh|Mother|Marathi
Siya Dutta|F|2021-11-24|ST,PT|Anirban Dutta|Father|Bengali, Hindi
Hridaan Mishra|M|2020-01-08|OT,ABA|Shweta Mishra|Mother|Hindi
Leah Varghese|F|2019-06-12|ST|Thomas Varghese|Father|Malayalam, English
Samar Chauhan|M|2017-08-30|PT,OT|Preeti Chauhan|Mother|Hindi, Gujarati
Anaya Borkar|F|2018-10-19|SE,ST|Milind Borkar|Father|Marathi, English
Veer Rathod|M|2020-07-04|ABA,OT|Jyoti Rathod|Mother|Hindi, Marathi
Mishka Arora|F|2019-01-29|ST,ABA|Sahil Arora|Father|Hindi, English
Tanish Gokhale|M|2015-05-11|SE|Amruta Gokhale|Mother|Marathi, English
Navya Krishnan|F|2021-04-02|OT,ST|Raghav Krishnan|Father|Tamil, English
Eshan Bose|M|2018-02-08|OT,PT|Moushumi Bose|Mother|Bengali, English
Rhea Pinto|F|2016-11-17|SE|Glen Pinto|Father|English, Konkani
Laksh Solanki|M|2019-08-21|ABA|Bhavna Solanki|Mother|Gujarati, Hindi
Amaira Sethi|F|2020-03-25|ST,OT|Rajat Sethi|Father|Punjabi, Hindi`.split('\n').map(l => l.split('|'))

type G = [string, string, 'percent' | 'level', number, number, string[]]
const GOALS: Record<string, G[]> = {
  OT: [['Pencil grip', 'Holds a pencil with a tripod grip for a 5-minute task', 'percent', 25, 80, ['Tripod grip with short crayons', 'Dot-to-dot tracing']], ['Buttoning', 'Fastens four large buttons on a shirt', 'level', 1, 4, ['Button board', 'Dressing practice']], ['Seated attention', 'Stays seated at a table activity for 10 minutes', 'percent', 30, 85, ['Timed table task', 'Heavy work then puzzle']], ['Scissor skills', 'Cuts along a 15 cm straight line within 1 cm', 'percent', 20, 75, ['Snipping paper strips', 'Line cutting']], ['Texture tolerance', 'Explores three new textures without distress', 'level', 1, 3.5, ['Sensory bin exploration', 'Finger painting']], ['Spoon feeding', 'Scoops and brings a spoon to the mouth without spilling', 'percent', 35, 85, ['Scooping rice and dal', 'Spoon transfer game']]],
  ST: [['Two-word requests', 'Requests items with two-word phrases', 'percent', 20, 80, ['Snack-time requesting', 'Choice boards']], ['/s/ in words', 'Says /s/ clearly at the start of words', 'percent', 30, 85, ['Picture naming', 'Minimal pairs cards']], ['Following directions', 'Follows two-step spoken directions', 'percent', 35, 85, ['Simon says', 'Obstacle directions']], ['Answering questions', 'Answers who, what and where questions about a story', 'percent', 25, 75, ['Shared book reading', 'Question cards']], ['Turn-taking talk', 'Takes three turns in a conversation', 'level', 1, 3.5, ['Puppet conversation', 'News-time sharing']], ['Picture exchange', 'Uses a picture card or device to ask for help', 'level', 1, 4, ['Picture exchange practice', 'Device exploration']]],
  ABA: [['Responding to name', 'Looks up within 3 seconds when called', 'percent', 30, 90, ['Name-call trials', 'Play-based name calling']], ['Matching objects', 'Matches 10 identical objects', 'percent', 40, 90, ['Object matching', 'Sorting trays']], ['Waiting', 'Waits one minute for a preferred item', 'percent', 20, 80, ['Wait card practice', 'Timer game']], ['Imitation', 'Copies ten gross motor actions', 'percent', 35, 85, ['Copy-me songs', 'Mirror actions']], ['Shared play', 'Plays alongside a peer for 5 minutes', 'level', 1, 3.5, ['Block building with a peer', 'Board game turns']]],
  SE: [['Letter sounds', 'Names the sounds of 20 letters', 'percent', 30, 90, ['Sound cards', 'Sand tray letters']], ['Counting objects', 'Counts out up to 20 objects', 'percent', 35, 90, ['Bead counting', 'Shopkeeper game']], ['Sight words', 'Reads 25 common sight words', 'percent', 20, 80, ['Flash card reading', 'Word hunt']], ['Classroom routine', 'Follows a four-step visual schedule', 'level', 1, 4, ['Visual schedule', 'Bag packing routine']]],
  PT: [['Single-leg balance', 'Balances on one leg for 5 seconds', 'percent', 20, 75, ['Stepping stones', 'Flamingo stand']], ['Stair climbing', 'Climbs stairs with alternate feet', 'level', 1, 4, ['Stair practice', 'Step-ups']], ['Core strength', 'Holds a seated posture on a therapy ball for 2 minutes', 'percent', 30, 80, ['Therapy ball sitting', 'Wheelbarrow walk']], ['Ball skills', 'Catches a large ball from 2 metres', 'percent', 25, 80, ['Catch and throw', 'Target rolling']]],
}
const OBS = [['Did not attempt the task today.', 'Turned away from the materials.'], ['Needed hand-over-hand support throughout.', 'Began with help, then tired.'], ['Followed pointing and modelled actions.', 'Looked to the therapist for cues.'], ['Completed the steps with spoken reminders.', 'Needed one or two reminders to finish.'], ['Finished without help.', 'Started the task on their own.']]
const NEXT = ['Return to an easier step and rebuild.', 'Fade physical support at the first step.', 'Reduce gestures and wait three seconds.', 'Space out verbal reminders.', 'Try the skill in a new setting.']
const SUBJ = ['Slept well and ate breakfast. No concerns from home.', 'Parent reports practice at home three times this week.', 'Arrived tired after a school event.', 'Parent shared that mornings have been smoother.', 'Mild cold; parent asked for a lighter session.', 'Settled quickly after a five-minute transition.', 'Family is travelling next week and asked for home activities.']
const ASM = { up: ['Accuracy is building and fewer prompts are needed.', 'Skill is carrying over between activities.', 'Engagement was longer than in the previous session.'], flat: ['Performance is holding at the same level.', 'Skill is present but depends on the setting.', 'Consistent with recent sessions.'], down: ['More support was needed than last week.', 'Attention was shorter and errors increased towards the end.', 'Fatigue appeared to affect performance.'] }
const PLAN = { OT: ['Keep heavy work before table tasks. Send home a fine motor activity.', 'Continue with adapted tools and add a dressing task.'], ST: ['Continue snack-time requesting and share the picture cards with home.', 'Add new target words and practise in play.'], ABA: ['Keep trials short with frequent breaks.', 'Introduce a peer into the last ten minutes.'], SE: ['Repeat this week’s words and add two new ones.', 'Send the visual schedule to the class teacher.'], PT: ['Increase hold time by five seconds.', 'Add stair practice at home with supervision.'] } as Record<string, string[]>

export const SENIOR = ['T03', 'T04', 'T07']
/* Staff profiles. Every college, workplace and licence number here is made up. */
type P = [about: string, languages: string, study: string, licence: string, job: string, course: string, emergency: string, years: number]
const STAFF: P[] = [
  ['I help children feel calm and ready to play. I love swings, textures and messy play.', 'English,Hindi,Marathi', 'Master of Occupational Therapy, Paediatrics|Banyan Tree College of Therapy, Pune|2019;Bachelor of Occupational Therapy|Banyan Tree College of Therapy, Pune|2017', '1|SAMPLE-OT-101|2029-03-31', 'Little Steps Clinic, Mumbai|Occupational therapist|2019|2021', 'Sensory integration, level 1|Play and Senses Academy|2022', 'Mohan Kulkarni|Father', 7],
  ['I make handwriting fun, one small finger game at a time.', 'English,Kannada,Hindi', 'Bachelor of Occupational Therapy|Coastal Health Sciences College, Mangaluru|2022', '1|SAMPLE-OT-102|2028-06-30', '', 'Handwriting skills for children|Play and Senses Academy|2024', 'Asha Shetty|Mother', 4],
  ['I work with feeding and daily living. Every small bite is a win.', 'English,Hindi,Urdu', 'Master of Occupational Therapy|Lakeview Institute of Rehabilitation, Bhopal|2017;Bachelor of Occupational Therapy|Lakeview Institute of Rehabilitation, Bhopal|2015', '1|SAMPLE-OT-103|2028-11-30', 'Sunrise Children’s Hospital, Bhopal|Occupational therapist|2017|2021', 'Feeding therapy basics|Child Meals Network|2020;Guiding junior therapists|Therapy Leaders Forum|2023', 'Imran Siddiqui|Spouse', 9],
  ['I help children find their voice, with words, signs, pictures or a device.', 'English,Hindi,Malayalam', 'Master of Audiology and Speech-Language Pathology|Hill Station Speech Institute, Coonoor|2014;Bachelor of Audiology and Speech-Language Pathology|Hill Station Speech Institute, Coonoor|2012', '0|SAMPLE-ST-104|2027-01-20', 'Clear Voice Centre, Kochi|Speech therapist|2014|2018;Bright Words Clinic, Pune|Speech therapist|2018|2021', 'Picture and device communication|Every Voice Institute|2019;Guiding junior therapists|Therapy Leaders Forum|2022', 'Divya Iyer|Spouse', 12],
  ['Clear sounds, brave talking. I use songs and stories in every session.', 'English,Konkani,Hindi', 'Bachelor of Audiology and Speech-Language Pathology|Coastal Health Sciences College, Mangaluru|2021', '0|SAMPLE-ST-105|2028-08-31', '', 'Speech sound therapy|Every Voice Institute|2023', 'Peter Fernandes|Father', 5],
  ['I work with children who stammer and with late talkers.', 'English,Punjabi,Hindi', 'Master of Audiology and Speech-Language Pathology|Five Rivers College, Ludhiana|2020;Bachelor of Audiology and Speech-Language Pathology|Five Rivers College, Ludhiana|2018', '0|SAMPLE-ST-106|2029-01-31', '', 'Helping children who stammer|Every Voice Institute|2022', 'Simran Gill|Sister', 6],
  ['I teach new skills in tiny steps and celebrate each one.', 'English,Telugu,Hindi', 'Master of Science, Psychology|Deccan Hills College, Hyderabad|2020', '2|SAMPLE-ABA-107|2027-09-30', 'Next Step Early Centre, Hyderabad|Behaviour therapist|2020|2022', 'Early intervention with families|Small Steps Institute|2021', 'Srinivas Rao|Father', 6],
  ['I run friendship games and social skills groups.', 'English,Malayalam,Hindi', 'Master of Arts, Applied Psychology|Backwater College, Kochi|2023', '', '', '', 'Latha Nair|Mother', 3],
  ['I help children get ready for school, at their own speed.', 'Marathi,Hindi,English', 'Bachelor of Education, Special Education|Banyan Tree College of Therapy, Pune|2012', '0|SAMPLE-SE-109|2028-02-28', 'Rainbow Inclusive School, Pune|Special educator|2012|2021', 'Teaching children with reading difficulty|Open Books Institute|2018', 'Ganesh Bhosale|Spouse', 14],
  ['Strong legs, steady steps. I love obstacle courses.', 'English,Malayalam,Marathi', 'Master of Physiotherapy, Paediatrics|Backwater College, Kochi|2018;Bachelor of Physiotherapy|Backwater College, Kochi|2016', '1|SAMPLE-PT-110|2028-12-31', 'Active Kids Clinic, Kochi|Physiotherapist|2018|2021', 'Walking and balance in children|Movement Learning Academy|2021', 'Anna Mathew|Mother', 8],
  ['I started this centre so families can find every therapy in one place.', 'English,Tamil,Marathi,Hindi', 'Master of Business Administration, Healthcare|Deccan Hills College, Hyderabad|2008', '', 'Sunrise Children’s Hospital, Bhopal|Operations manager|2008|2016', 'Child safety for centre leaders|Safe Childhood Forum|2025', 'Karthik Ramanathan|Spouse', 18],
  ['I keep the calendar full, the teams balanced and the reports on time.', 'English,Hindi,Gujarati', 'Master of Social Work|Riverfront College, Ahmedabad|2015', '', 'Little Steps Clinic, Mumbai|Centre coordinator|2015|2021', 'Child safety for centre leaders|Safe Childhood Forum|2025', 'Nikhil Bhatt|Spouse', 11],
  ['I am the first hello at the door and on the phone.', 'Marathi,Hindi,English,Malayalam', 'Bachelor of Commerce|Riverfront College, Ahmedabad|2018', '', '', '', 'Rekha Pillai|Mother', 7],
  ['I help good people join us, and feel at home here.', 'English,Hindi,Malayalam', 'Master of Human Resource Management|Lakeview Institute, Bhopal|2019', '', '', '', '', 6],
]
function sampleProfile(i: number): Profile {
  const [about, lang, study, lic, job, course, em, years] = STAFF[i], rows = (s: string) => s ? s.split(';').map(x => x.split('|')) : [], [b, number, until] = lic.split('|'), [name, relation] = em.split('|'), ther = i < 10, start = `20${26 - Math.min(years, 5)}-0${1 + i % 9}-15`
  const seen = (on: string) => ({ by: i === 10 ? 'Deepa Nambiar' : 'Leela Ramanathan', on })
  return { about, languages: lang.split(','), city: 'Pune', phone: ther ? '' : `+91 90000 555${40 + i}`, emergency: { name: name ?? '', relation: relation ?? '', phone: em ? `+91 90000 556${String(10 + i)}` : '' }, education: rows(study).map(([c, college, year]) => ({ course: c, college, year })), ...(lic ? { licence: { body: BODIES[+b], number, until } } : {}), courses: rows(course).map(([n, by, year]) => ({ name: n, by, year })), jobs: rows(job).map(([place, role, from, to]) => ({ place, role, from, to })), ages: ther ? AGES.slice(i % 2, 3 + i % 2) : [], years, ...(ther ? {} : { joined: start, employeeId: `SCD-${111 + i - 10}` }), checks: { identity: seen(start), certificates: seen(start), ...(lic ? { licence: seen(start) } : {}), ...(i === 7 ? {} : { police: seen(start) }), ...(i % 3 ? { references: seen(start) } : {}) } }
}

/* Words only people can supply, for the worked example (Krish Wagh, a fictional child). */
const sampleFamily = (centreId: string): FamilyReport[] => ([1, 2, 3] as const).map(kind => ({ id: `F-C033-${kind}-2026-12-15`, centreId, childId: 'C033', kind, end: '2026-12-15',
  childVoice: 'I like the shop game. I want to play it with Aai.', familyVoice: 'Krish now sorts the spoons and bowls at home without being asked. Homework time is still hard after school.', health: 'No changes in health. Sleeps about nine hours.',
  home: [{ title: 'Play shop', how: 'Ask for 5 potatoes, then 8. Count them out loud together. 5 minutes a day.' }, { title: 'Name, then wait', how: 'Say “Krish” once. Wait 3 seconds. Smile when he looks up. 5 times a day.' }, { title: 'Find the word', how: 'Hide 3 word cards at home. Find and read them together. 3 days a week.' }],
  upcoming: [{ title: 'Match a picture to the real thing', why: 'Krish can match things that look the same, so pictures are the next small step.', after: 'G144' }, { title: 'Pack the school bag using picture cards', why: 'Krish follows four picture steps in class. Now we use the skill at home.', after: 'G147' }],
  used: { G144: ['Centre', 'Home'], G147: ['Centre', 'School'] }, kept: { G147: { date: '2026-12-04', ok: true, text: 'Followed all four steps in class without help.' } },
  meeting: 'Wednesday 30 December, 11:00 am', suggestion: kind === 3 ? 'Continue' : '', checkedBy: 'Leela Ramanathan', checkedOn: '2026-12-16' }))

let qn = 0
const q = (s: string): Question => { const id = `Q${++qn}`; const m = s.match(/^([YTNMF]):(.*)$/); if (!m) return { id, type: 'rating', text: s, required: true }; const [text, opts] = m[2].split('||'); return { id, text, type: ({ Y: 'yesno', T: 'text', N: 'number', M: 'choice', F: 'file' } as const)[m[1] as 'Y'], required: m[1] !== 'T' && m[1] !== 'F', ...(opts ? { options: opts.split('/') } : {}) } }
const sec = (title: string, instructions: string, qs: string[]): Section => ({ id: `X${qn}`, title, instructions, questions: qs.map(q) })
export function makeTemplates(centreId: string, pre = ''): Template[] {
  qn = 0
  const t = (id: string, title: string, area: string, cats: string, by: string, updated: string, sections: Section[], o: Partial<Template> = {}): Template => ({ id: pre + id, centreId, title, area, kind: 'centre', version: 1, status: 'published', createdBy: by, updated, scoring: 'section totals', sections, catIds: cats.split(',').map(c => pre + c), ...o })
  const list = [
    t('T1', 'Sensory processing checklist', 'Sensory', 'OT', 'Ananya Kulkarni', '2026-06-10', [sec('Touch and texture', 'Rate what you observe during play with mixed materials.', ['Accepts light touch on the hands', 'Explores wet or sticky materials', 'Tolerates clothing changes', 'Y:Avoids specific textures at mealtimes']), sec('Movement', 'Use the swing and the floor mat.', ['Enjoys being moved or lifted', 'Regulates after vigorous movement', 'Moves safely around obstacles']), sec('Sound and sight', 'Observe in the main therapy room.', ['Stays settled with background noise', 'Tracks a moving object', 'Copes with bright or busy rooms', 'T:Triggers noted by the family'])], { version: 2 }),
    t('T2', 'Fine motor skills review', 'Fine motor', 'OT', 'Vikram Shetty', '2026-05-22', [sec('Grasp', 'Offer crayons, beads and blocks.', ['Uses a pincer grasp', 'Holds a crayon with fingers', 'Stacks six blocks']), sec('Two-hand skills', 'Offer paper, scissors and lacing.', ['Holds paper while drawing', 'Snips with scissors', 'Threads three beads', 'M:Preferred hand||Left/Right/Not established'])]),
    t('T3', 'Communication profile', 'Communication', 'ST', 'Rohan Iyer', '2026-06-18', [sec('Understanding', 'Give each direction once, without gestures.', ['Responds to simple questions', 'Follows one-step directions', 'Follows two-step directions', 'Identifies common objects']), sec('Expression', 'Use free play and picture naming.', ['Names familiar objects', 'Combines two words', 'Asks for help', 'M:Main way of communicating||Speech/Gestures/Pictures/Device']), sec('Social use of language', 'Observe a shared activity.', ['Greets familiar people', 'Takes turns in talk', 'Stays on a shared topic', 'T:Languages heard at home'])], { version: 2 }),
    t('T4', 'Learning readiness review', 'Cognitive', 'SE', 'Sunita Bhosale', '2026-04-30', [sec('Attention and memory', 'Use the table corner with few distractions.', ['Attends to an adult-led task', 'Recalls three items', 'Finishes a short task']), sec('Early learning', 'Use letter and number cards.', ['Names letters', 'Counts with one-to-one matching', 'Sorts by two features', 'N:Minutes on task before a break'])]),
    t('T5', 'Gross motor screen', 'Gross motor', 'PT', 'Joel Mathew', '2026-05-05', [sec('Balance', 'Use the marked floor line. Stand within reach.', ['Stands on one leg', 'Walks along a line', 'Stops and turns safely']), sec('Coordination', 'Use a size 3 ball.', ['Kicks a rolling ball', 'Catches with two hands', 'Jumps with both feet', 'Y:Tires within ten minutes'])]),
    t('T6', 'Social play observation', 'Social skills', 'ABA', 'Arvind Nair', '2026-06-02', [sec('Joining in', 'Observe ten minutes of group play.', ['Shows interest in peers', 'Shares materials', 'Responds to a peer’s invitation']), sec('Playing together', 'Offer a simple turn-taking game.', ['Waits for a turn', 'Follows simple rules', 'Recovers after losing'])]),
    t('T7', 'Behaviour observation record', 'Behavioural observations', 'ABA', 'Meghna Rao', '2026-03-28', [sec('Observation', 'Describe what you see. Avoid interpretation.', ['T:What happened just before', 'T:What the child did', 'T:What happened next', 'M:How often this was seen||Once/A few times/Often']), sec('Context', 'Note the setting.', ['Y:Child was unwell or tired', 'T:People and activity at the time'])], { scoring: 'none' }),
    t('T8', 'Daily living skills checklist', 'Adaptive skills', 'OT,SE', 'Farah Siddiqui', '2026-06-25', [sec('Self-care', 'Ask the guardian and confirm by observation.', ['Eats with a spoon', 'Washes and dries hands', 'Puts on a shirt', 'Uses the toilet with reminders']), sec('Home and community', 'Ask the guardian.', ['Puts toys away', 'Follows a morning routine', 'Stays close in public places'])]),
    t('T9', 'Standardised adaptive behaviour scale', 'Adaptive skills', 'ABA,SE', 'Publisher (licensed)', '2026-02-14', [sec('Recorded totals', 'Administer with the publisher’s printed form. Enter totals only; do not copy items here.', ['N:Raw total from the printed form', 'N:Standard score from the manual', 'F:Scanned record form'])], { kind: 'licensed', scoring: 'none' }),
    t('T10', 'Mealtime skills review', 'Adaptive skills', 'OT', 'Farah Siddiqui', '2026-12-08', [sec('At the table', 'Observe one snack.', ['Sits for the meal', 'Tries a new food', 'Chews and swallows safely'])], { status: 'draft' }),
    t('T11', 'Sensory questionnaire for parents', 'Sensory', 'OT', 'YUVi', '2026-12-16', sensorySections(), { form: 'sensory', scoring: 'none' }),
    t('T12', 'Child Sensory Profile 2: results only', 'Sensory', 'OT', 'Pearson (licensed)', '2026-12-16', [
      ...([['Four quadrants', ['Seeking', 'Avoiding', 'Sensitivity', 'Registration']], ['Six sensory sections', ['Auditory', 'Visual', 'Touch', 'Movement', 'Body position', 'Oral']], ['Three behaviour sections', ['Conduct', 'Social emotional', 'Attentional']]] as const).map(([title, l]) => sec(title, 'Copy the totals from the completed paper form. Do not copy the questions.', l.flatMap(x => [`N:${x}: raw score total`, `M:${x}: result on the form||Much less than others/Less than others/Just like the majority/More than others/Much more than others`]))),
      sec('Record form', 'Keep the paper form as the publisher requires.', ['F:Scanned record form'])], { kind: 'licensed', scoring: 'none' }),
  ]
  for (const x of list) if (x.version === 2) x.previous = [{ version: 1, updated: '2025-11-12', sections: x.sections.map(s => ({ ...s, questions: s.questions.filter(z => z.type === 'rating') })) }]
  return list
}

export function seed(): { db: DB; perms: Record<string, Permissions> } {
  const r = rng(4627), pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)], int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1))
  const categories = makeCategories(C), templates = makeTemplates(C), settings = [makeSettings(C)]
  const mail = (s: string, d = 'saathi.example') => s.toLowerCase().replace(/[^a-z ]/g, '').replace(/ /g, '.') + '@' + d
  const therapists: Therapist[] = TH.map(([name, cat, qual, focus, years, cap, off], i) => ({ id: `T${String(i + 1).padStart(2, '0')}`, centreId: C, name, email: mail(name), phone: `+91 90000 555${String(10 + i)}`, employeeId: `SCD-${101 + i}`, qualifications: qual, catIds: [cat], focus, years, employment: i === 7 ? 'Part time' : 'Full time', joined: `20${26 - Math.min(years, 5)}-0${1 + i % 9}-15`, capacity: cap, offDay: off, status: 'active' }))
  const users: User[] = [
    { id: 'U01', name: 'Leela Ramanathan', email: 'admin@saathi.example', role: 'admin', profile: sampleProfile(10), centreIds: [C], status: 'active', lastLogin: TODAY + 'T08:42' },
    ...therapists.map((t, i) => ({ id: `U${String(i + 2).padStart(2, '0')}`, name: t.name, email: t.email, role: (SENIOR.includes(t.id) ? 'reviewer' : 'therapist') as User['role'], therapistId: t.id, profile: sampleProfile(i), centreIds: [C], status: 'active' as const, lastLogin: i % 4 === 3 ? addDays(TODAY, -1) + 'T17:20' : TODAY + 'T08:5' + i % 10 })),
    { id: 'U12', name: 'Kavita Bhatt', email: 'manager@saathi.example', role: 'manager', job: 'Program manager', profile: sampleProfile(11), centreIds: [C], status: 'active', lastLogin: TODAY + 'T08:47' },
    { id: 'U13', name: 'Suresh Pillai', email: 'frontdesk@saathi.example', role: 'manager', job: 'Front desk', profile: sampleProfile(12), centreIds: [C], status: 'active', lastLogin: TODAY + 'T08:31' },
    { id: 'U14', name: 'Deepa Nambiar', email: 'hr@saathi.example', role: 'manager', job: 'HR', profile: sampleProfile(13), centreIds: [C], status: 'active', lastLogin: addDays(TODAY, -1) + 'T16:05' },
  ]
  const perms: Record<string, Permissions> = Object.fromEntries(therapists.map(t => [t.id, defaultPerms()]))
  perms.U12 = JOBS['Program manager'].perms; perms.U13 = JOBS['Front desk'].perms; perms.U14 = JOBS.HR.perms
  for (const id of SENIOR) Object.assign(perms[id], { allChildren: true, approve: true }); Object.assign(perms.T08, { analytics: false, download: false })

  /* Children, guardians, development */
  const assignments: Assignment[] = [], goals: Goal[] = [], assessments: Assessment[] = [], sessions: Session[] = [], documents: DocFile[] = [], load: Record<string, number> = {}
  const q0 = quarterStart(TODAY)
  const children: Child[] = KIDS.map(([name, g, dob, th, gn, rel, lang], i) => {
    const catIds = th.split(','), id = `C${String(i + 1).padStart(3, '0')}`
    const enrolled = i === 43 ? '2026-11-23' : i === 36 ? '2026-10-12' : i === 27 ? '2026-09-07' : addDays('2025-02-03', (i * 37) % 470)
    const status = i === 21 || i === 40 ? 'inactive' : i === 17 ? 'on hold' : 'active'
    const has = (c: string) => catIds.includes(c), yrs = 2026 - +dob.slice(0, 4)
    return {
      id, centreId: C, name, dob, gender: g === 'M' ? 'Male' : 'Female', enrolled, status, catIds, languages: lang,
      guardian: { name: gn, relation: rel, phone: `+91 90000 55${String(500 + i * 7)}`, email: mail(gn, 'mail.example') }, emergency: { name: `${pick(['Asha', 'Suresh', 'Mina', 'Ramesh', 'Latha'])} ${name.split(' ').at(-1)}`, phone: `+91 90000 55${String(100 + i * 5)}` },
      school: yrs < 4 ? 'Not yet in school' : pick(['Green Meadow School', 'Little Banyan Preschool', 'Sunrise Public School', 'Riverbank School', 'Home schooled']), allergies: i % 9 === 2 ? 'Peanuts' : i % 11 === 4 ? 'Dust' : 'None reported', health: i % 7 === 3 ? 'Wears glasses' : i % 10 === 6 ? 'Mild asthma; inhaler in bag' : 'No current concerns reported',
      dev: {
        milestones: [{ label: 'Sat without support', months: int(6, 11), typical: '6 to 9' }, { label: 'Walked alone', months: int(12, has('PT') ? 24 : 17), typical: '11 to 15' }, { label: 'First words', months: int(12, has('ST') ? 30 : 16), typical: '10 to 14' }, { label: 'Two-word phrases', months: int(22, has('ST') ? 44 : 28), typical: '18 to 24' }],
        ...(has('ST') ? { communication: `Uses ${pick(['single words and gestures', 'short phrases', 'pictures and some words'])}. Hearing last checked ${fmt(addDays(enrolled, -40))}.` } : {}),
        ...(has('OT') ? { sensory: `${pick(['Seeks movement and deep pressure', 'Sensitive to loud sounds', 'Avoids sticky textures'])}. Calms with ${pick(['heavy work', 'a quiet corner', 'slow swinging'])}.`, fineMotor: `${pick(['Whole-hand grasp on crayons', 'Avoids writing tasks', 'Tires quickly when drawing'])}.` } : {}),
        ...(has('PT') ? { grossMotor: `${pick(['Unsteady on uneven ground', 'Low endurance on stairs', 'Frequent trips when running'])}.` } : {}),
        ...(has('ABA') ? { social: `${pick(['Prefers playing alone', 'Watches peers but rarely joins', 'Enjoys adult-led games'])}.` } : {}),
        adaptive: `${pick(['Needs help with dressing', 'Eats independently with a spoon', 'Follows a bedtime routine with reminders'])}.`,
        ...(yrs >= 4 ? { education: `${has('SE') ? 'School has asked for classroom strategies.' : 'Attends regular class.'}` } : {}),
        ...(i % 7 === 3 || i % 10 === 6 ? { medical: i % 7 === 3 ? 'Glasses prescribed at age three.' : 'Mild asthma, managed by family doctor.' } : {}),
        ...(i % 3 === 0 ? { previous: `${pick(['Speech therapy for six months at another centre', 'Early intervention programme for one year', 'Home programme for three months'])}.` } : {}),
      },
      consent: { care: true, data: true, photos: i % 3 !== 1, date: enrolled, by: gn }, reviewDue: addDays('2026-12-14', (i * 5) % 18 + (dow(addDays('2026-12-14', (i * 5) % 18)) === 0 ? 1 : 0)),
    }
  })

  /* Assignments: spread each therapy across its therapists */
  children.forEach((c, i) => c.catIds.forEach((k, j) => {
    const ts = therapists.filter(t => t.catIds.includes(k) && t.capacity).sort((a, b) => (load[a.id] ?? 0) - (load[b.id] ?? 0))
    const t = ts[0]; load[t.id] = (load[t.id] ?? 0) + 1
    assignments.push({ id: `A${i + 1}-${j + 1}`, centreId: C, childId: c.id, therapistId: t.id, catId: k, primary: j === 0, since: c.enrolled, active: c.status !== 'inactive', ...(c.status === 'inactive' ? { until: '2026-11-14' } : {}) })
  }))

  /* Goals, each with a hidden skill curve used only to generate session results */
  type Curve = { g: Goal; kind: 'up' | 'flat' | 'down'; peak: number; tick: number }
  const curves: Record<string, Curve[]> = {}
  let gi = 0
  for (const a of assignments) {
    const bank = GOALS[a.catId], off = int(0, bank.length - 1), k = r() < .55 ? 3 : 2
    curves[a.id] = Array.from({ length: k }, (_, j) => {
      const [title, desc, method, b0, target] = bank[(off + j) % bank.length], roll = r(), created = a.since < '2026-07-01' ? addDays('2026-07-01', -int(0, 20)) : a.since
      const baseline = method === 'percent' ? Math.max(10, b0 + int(-2, 3) * 5) : b0, kind = roll < .6 ? 'up' as const : roll < .84 ? 'flat' as const : 'down' as const
      const g: Goal = { id: `G${String(++gi).padStart(3, '0')}`, centreId: C, childId: a.childId, catId: a.catId, therapistId: a.therapistId, title, desc, method, baseline, target, reviewWeeks: 12, status: 'active', created, version: 1, history: [{ date: created, by: therapists.find(t => t.id === a.therapistId)!.name, text: 'Goal created with the family' }] }
      if (j === 2 && a.since < '2026-07-01' && r() < .6) { g.status = 'achieved'; g.closed = addDays('2026-09-20', int(0, 80)); g.history.push({ date: g.closed, by: g.history[0].by, text: 'Agreed as reached at the team review' }) }
      else if (j === 1 && gi % 23 === 0) { g.status = 'paused'; g.history.push({ date: '2026-11-30', by: g.history[0].by, text: 'Paused while the family focuses on sleep routine' }) }
      goals.push(g); return { g, kind, peak: baseline + (target - baseline) * (.55 + r() * .4), tick: r() }
    })
  }

  /* Weekly timetable: no therapist or child is ever double-booked by this step */
  const busy = new Set<string>(), HOURS = ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00'], slots: { a: Assignment; day: number; start: string }[] = []
  assignments.forEach((a, i) => {
    const t = therapists.find(x => x.id === a.therapistId)!, freq = a.primary ? 2 : r() < .45 ? 2 : 1, off = int(0, 7)
    let day = (a.therapistId === 'T01' && i % 2 === 0) || i % 9 === 0 ? 3 : 1 + int(0, 5)
    for (let f = 0; f < freq; f++, day = 1 + (day + 1) % 6) {
      let ok = false
      for (let d = 0; d < 6 && !ok; d++) for (let h = 0; h < 8 && !ok; h++) {
        const D = 1 + (day - 1 + d) % 6, H = HOURS[(off + h) % 8], kt = `${t.id}${D}${H}`, kc = `${a.childId}${D}${H}`
        if (D === t.offDay || busy.has(kt) || busy.has(kc) || slots.some(s => s.a === a && s.day === D)) continue
        busy.add(kt).add(kc); slots.push({ a, day: D, start: H }); day = D; ok = true
      }
    }
  })

  const hol = new Set(settings[0].holidays.map(h => h.date)), END = addDays(weekStart(TODAY), 26)
  const raw: { a: Assignment; date: string; start: string }[] = []
  for (let w = '2026-06-29'; w <= END; w = addDays(w, 7)) for (const s of slots) { const date = addDays(w, s.day - 1); if (date >= '2026-07-01' && date >= s.a.since && !hol.has(date) && !(s.a.until && date > s.a.until)) raw.push({ a: s.a, date, start: s.start }) }
  raw.sort((x, y) => x.date.localeCompare(y.date) || x.start.localeCompare(y.start) || x.a.id.localeCompare(y.a.id))
  let ai = 0
  raw.forEach(({ a, date, start }, i) => {
    const c = children.find(x => x.id === a.childId)!, cs = curves[a.id]
    const s: Session = { id: `S${String(i + 1).padStart(4, '0')}`, centreId: C, childId: a.childId, therapistId: a.therapistId, catId: a.catId, date, start, dur: 45, status: 'scheduled', doc: 'none', plan: [], soap: { s: '', o: '', a: '', p: '' }, response: '', prompts: '', extra: {}, activities: [], attachments: [], version: 1, versions: [] }
    const open = cs.filter(x => x.g.created <= date && (!x.g.closed || x.g.closed >= date) && !(x.g.status === 'paused' && date > '2026-11-30'))
    const use = open.length > 2 ? [open[i % 3], open[(i + 1) % 3]] : open
    s.plan = use.map(x => x.g.id + '|' + pick(GOALS[a.catId].find(z => z[0] === x.g.title)![5]))
    sessions.push(s)
    if (c.status === 'on hold' && date > '2026-12-01') { s.status = 'cancelled'; s.reason = 'Family asked to pause until January'; return }
    if (!isPast(s)) return
    const demo = a.therapistId === 'T01' && date === TODAY, z = demo ? r() * 0 + .5 : r()
    if (z < .065) { s.status = 'missed'; s.reason = pick(['Child unwell', 'Family did not arrive', 'Transport problem']); return }
    if (z < .1) { s.status = 'cancelled'; s.reason = pick(['Family travelling', 'Therapist on leave', 'School event']); return }
    if (z < .118) { s.status = 'rescheduled'; s.reason = 'Moved at the family’s request'; return }
    if (z < .123 && date < addDays(TODAY, -3)) return // outcome never recorded
    s.status = 'completed'
    const ago = diffDays(date, TODAY)
    if (demo ? start !== '09:00' : ago === 0 ? r() < .55 : ago < 6 ? r() < .09 : z > .9955) { if (r() < .35) { s.doc = 'draft'; s.soap.s = pick(SUBJ) } return }
    const span = diffDays('2026-07-01', TODAY), f = diffDays('2026-07-01', date) / span, moods: string[] = []
    s.activities = use.map((x, j): Activity => {
      const g = x.g, end = g.closed ? diffDays('2026-07-01', g.closed) / span : 1, u = Math.min(1, f / end), up = g.closed ? g.baseline + (g.target - g.baseline) * Math.min(1.04, u * 1.08) : x.kind === 'up' ? g.baseline + (x.peak - g.baseline) * u : x.kind === 'flat' ? g.baseline + (x.peak - g.baseline) * .55 * Math.min(1, u * 2.2) : g.baseline + (x.peak - g.baseline) * (u < .75 ? u : .75 - (u - .75) * 1.5)
      moods.push(g.closed ? 'up' : x.kind)
      const pct = g.method === 'percent', att = pct ? pick([8, 10, 10, 12]) : null, val = up + (r() - .5) * (pct ? 16 : .7), suc = att ? Math.max(0, Math.min(att, Math.round(att * val / 100))) : null
      const level = pct ? Math.max(0, Math.min(4, Math.round((suc! / att!) * 4))) : Math.max(0, Math.min(4, Math.round(val)))
      return { id: `X${++ai}`, name: s.plan[j].split('|')[1], goalId: g.id, attempts: att, success: suc, level, obs: pick(OBS[level]), next: NEXT[level] }
    })
    const mood = (moods[0] === 'down' && u01(date) > .6 ? 'down' : moods[0] === 'flat' ? 'flat' : 'up') as keyof typeof ASM
    s.soap = { s: pick(SUBJ), o: s.activities.map(x => `${x.name}: ${x.attempts ? `${x.success} of ${x.attempts} successful, ` : ''}${LEVELS[x.level!].toLowerCase()}.`).join(' '), a: `${use[0]?.g.title}: ${pick(ASM[mood]).replace(/^./, m => m.toLowerCase())}`, p: pick(PLAN[a.catId]) }
    s.response = pick(['Engaged', 'Engaged', 'Settled with support', 'Variable', 'Tired']); s.prompts = LEVELS[Math.max(1, s.activities[0]?.level ?? 3)]
    s.extra = Object.fromEntries(categories.find(k => k.id === a.catId)!.noteFields.map(k => [k, ({ 'Regulation on arrival': pick(['Calm', 'Alert', 'Restless']), 'Equipment used': a.catId === 'OT' ? 'Platform swing, table tools' : 'Therapy ball, step', 'Communication mode': pick(['Speech', 'Speech and pictures']), 'Language used': c.languages.split(',')[0], 'Reinforcer used': pick(['Bubbles', 'Toy cars', 'Music']), 'Behaviour noted': pick(['None of note', 'Left seat twice']), 'Learning material': pick(['Flash cards', 'Sand tray', 'Beads']), 'Fatigue noted': pick(['No', 'Towards the end']) } as Record<string, string>)[k] ?? '']))
    s.doc = 'submitted'; s.submittedAt = `${date}T${String(+start.slice(0, 2) + 1).padStart(2, '0')}:05`
  })
  function u01(d: string) { return Math.min(1, diffDays('2026-07-01', d) / diffDays('2026-07-01', TODAY)) }
  // One deliberate clash next week, so the conflict checks have something real to flag.
  const nx = sessions.filter(s => s.therapistId === 'T04' && s.date === addDays(TODAY, 5)); if (nx.length > 1) nx[1].start = nx[0].start.replace(':00', ':15')

  /* Assessments: an initial for every therapy, then reassessments */
  const TPL: Record<string, string[]> = { OT: ['T1', 'T2'], ST: ['T3'], ABA: ['T6'], SE: ['T4'], PT: ['T5'] }
  let sn = 0
  const areas = (t: Template, res: Record<string, string | number>) => t.sections.map(s => { const x = s.questions.filter(z => z.type === 'rating'); return { s, m: x.reduce((n, z) => n + +(res[z.id] ?? 0), 0) / (x.length || 1) } }).sort((a, b) => b.m - a.m)
  const assess = (c: Child, k: string, tid: string, label: string, date: string, base?: Record<string, string | number>, state: Assessment['status'] = 'completed') => {
    const t = templates.find(x => x.id === tid)!, res: Record<string, string | number> = {}, all = t.sections.flatMap(s => s.questions)
    all.forEach((z, i) => { if (state === 'pending' || (state === 'in progress' && i > all.length / 2)) return; res[z.id] = z.type === 'rating' ? Math.min(4, base?.[z.id] !== undefined ? +base[z.id] + (r() < .55 ? 1 : 0) : int(0, 2)) : z.type === 'yesno' ? pick(['Yes', 'No']) : z.type === 'choice' ? pick(z.options!) : z.type === 'number' ? int(4, 14) : pick(['As described by the guardian at intake.', 'Mostly in the evening.', c.languages]) })
    const o = areas(t, res), done = state === 'completed'
    const a: Assessment = { id: `E${String(++sn).padStart(3, '0')}`, centreId: C, childId: c.id, templateId: tid, templateVersion: t.version, catId: k, therapistId: assignments.find(x => x.childId === c.id && x.catId === k)!.therapistId, label, due: date, status: state, ...(state === 'pending' ? {} : { date }), responses: res, notes: done ? { [t.sections[0].id]: 'Settled well in the room and took part with short breaks.' } : {}, strengths: done ? `${o[0].s.title} is the strongest area on this form.` : '', needs: done ? `${o.at(-1)!.s.title} needs the most support.` : '', recommendations: done ? `Focus next goals on ${o.at(-1)!.s.title.toLowerCase()} and repeat this form in three months.` : '' }
    assessments.push(a); return res
  }
  children.forEach((c, i) => c.catIds.forEach((k, j) => {
    const tid = TPL[k][i % TPL[k].length], d0 = addDays(c.enrolled, 3 + j * 2)
    const base = assess(c, k, tid, 'Initial assessment', d0)
    if (c.status === 'inactive') return
    if (c.enrolled < '2026-04-15' && (j === 0 || i % 3 === 0)) {
      const r1 = assess(c, k, tid, 'Reassessment 1', addDays('2026-09-14', (i * 3) % 14), base)
      if (j === 0 && i % 2 === 0 && i > 0) assess(c, k, tid, 'Reassessment 2', addDays('2026-12-01', (i * 5) % 14), r1)
      else if (j === 0) assess(c, k, tid, 'Reassessment 2', addDays('2026-12-14', (i * 3) % 17), r1, i % 9 === 3 ? 'in progress' : 'pending')
    }
  }))
  assess(children[2], 'ABA', 'T7', 'Behaviour observation', '2026-10-21'); assess(children[14], 'ABA', 'T7', 'Behaviour observation', '2026-11-04')
  /* Parent questionnaire: two finished for one child, so the change can be seen, and one waiting. Fixed answers, so the other sample records stay the same. */
  const kid = children.find(c => c.id === 'C005')!, ids = allOften(templates.find(t => t.form === 'sensory')!.sections).map(z => z.id), by = { name: kid.guardian.name, relation: kid.guardian.relation, how: 'parent' as const, done: true }
  const ask = (childId: string, label: string, date: string, digits: string, o: Partial<Assessment> = {}) => assessments.push({ id: `E${String(++sn).padStart(3, '0')}`, centreId: C, childId, templateId: 'T11', templateVersion: 1, catId: 'OT', therapistId: assignments.find(x => x.childId === childId && x.catId === 'OT')!.therapistId, label, due: date, status: 'pending', responses: Object.fromEntries([...digits].map((v, i) => [ids[i], +v])), notes: {}, strengths: '', needs: '', recommendations: '', ...o })
  ask('C005', 'Initial assessment', '2026-07-08', '245142313424515513152452431231425314121452435', { status: 'completed', date: '2026-07-08', by, strengths: 'Enjoys movement and heavy play. Tells an adult when a sound is too loud.', needs: 'Sudden loud sound and sticky textures make routines hard.', recommendations: 'Start each session with movement. Bring in new textures one at a time.' })
  ask('C005', 'Reassessment 1', '2026-12-09', '234132313323414412252342431131324213111432334', { status: 'completed', date: '2026-12-09', by, notes: { SN1: 'Now covers both ears and stays, instead of running out when the cooker whistles.', SN3: 'Glue is still hard. Dough is fine.' }, strengths: 'Copes with more sounds and textures than in July.', needs: 'Glue and paint on the hands. Settling after a noisy day.', recommendations: 'Keep the movement break before table work. Plan a quiet half hour after school.' })
  ask('C024', 'Initial assessment', '2026-12-23', '')

  /* Documents */
  let dn = 0
  const doc = (childId: string, name: string, category: string, by: string, date: string, access: DocFile['access'] = 'Care team', version = 1) => documents.push({ id: `D${String(++dn).padStart(3, '0')}`, centreId: C, childId, name, category, uploadedBy: by, date, version, access, size: 40000 + int(0, 400) * 1000 })
  children.forEach((c, i) => {
    doc(c.id, 'Guardian consent form', 'Consent forms', 'Leela Ramanathan', c.enrolled); doc(c.id, 'Referral letter', 'Medical documents', 'Leela Ramanathan', c.enrolled, 'Admins only')
    const a = assignments.find(x => x.childId === c.id)!, t = therapists.find(x => x.id === a.therapistId)!.name
    doc(c.id, 'Individual therapy plan', 'Therapy plans', t, c.enrolled < '2026-07-01' ? '2026-07-06' : addDays(c.enrolled, 10), 'Care team', c.enrolled < '2026-07-01' ? 2 : 1)
    if (i % 3 === 0) doc(c.id, 'Hearing test summary', 'Medical documents', 'Leela Ramanathan', addDays(c.enrolled, 12)); if (i % 4 === 0) doc(c.id, 'School observation notes', 'Other', t, '2026-10-08')
  })

  /* Reports */
  const db: DB = { centres: [{ id: C, name: 'Saathi Child Development Centre', type: 'Multidisciplinary therapy centre', address: '14 Banyan Lane, Aundh', city: 'Pune, Maharashtra', phone: '+91 90000 55001', email: 'hello@saathi.example', website: 'saathi.example', languages: ['English', 'Hindi', 'Marathi'], reportFooter: 'Confidential. Contains information about a child. Share only with the family and care team.', status: 'active' }], users, therapists, children, assignments, categories, templates, assessments, goals, sessions, reports: [], documents, profileParts: [], familyReports: sampleFamily(C), audit: [], settings }
  let rn = 0
  const rep = (c: Child, type: Report['type'], start: string, end: string, status: Report['status'], created: string, comments: Report['comments'] = []) => {
    const lead = assignments.find(a => a.childId === c.id && a.primary)!.therapistId, by = therapists.find(t => t.id === lead)!.name
    const x: Report = { id: `R${String(++rn).padStart(3, '0')}`, centreId: C, childId: c.id, type, start, end, catIds: c.catIds, therapistId: lead, sections: settings[0].reportSections, narratives: {}, status, version: 1, created, createdBy: by, reviewedBy: status === 'approved' || status === 'finalized' ? lead === 'T04' ? 'Leela Ramanathan' : 'Rohan Iyer' : undefined, comments, versions: [] }
    if (status === 'finalized') x.versions.push({ version: 1, at: addDays(created, 3) + 'T16:10', by: x.reviewedBy ?? 'Rohan Iyer', doc: buildReport(db, { ...x }) })
    db.reports.push(x)
  }
  const elig = children.filter(c => c.status === 'active')
  elig.filter(c => c.enrolled < '2026-08-01').forEach((c, i) => rep(c, 'quarterly', '2026-07-01', '2026-09-30', 'finalized', addDays('2026-10-01', i % 9)))
  const nov = addMonths(monthStart(TODAY), -1)
  elig.filter(c => c.enrolled < '2026-10-20').forEach((c, i) => { if (i % 5 === 4) return; const st = (['finalized', 'finalized', 'approved', 'submitted', 'finalized', 'under review', 'finalized', 'needs revision', 'finalized', 'draft'] as const)[i % 10]; rep(c, 'monthly', nov, monthEnd(nov), st, addDays('2026-12-02', i % 8), st === 'needs revision' ? [{ at: '2026-12-12T15:30', by: 'Rohan Iyer', text: 'Please add how the family is practising at home before I approve this.' }] : []) })
  const byDue = [...elig].sort((a, b) => a.reviewDue.localeCompare(b.reviewDue))
  byDue.slice(0, 6).forEach((c, i) => rep(c, 'quarterly', q0, '2026-12-31', (['submitted', 'under review', 'draft', 'submitted', 'approved', 'draft'] as const)[i], '2026-12-14'))
  elig.slice(0, 6).forEach(c => rep(c, 'weekly', '2026-12-07', '2026-12-13', 'finalized', '2026-12-13'))

  db.profileParts = sampleParts(db)

  /* Audit trail */
  const au: Omit<Audit, 'id' | 'centreId'>[] = []
  for (const u of users) au.push({ at: u.lastLogin!, by: u.name, type: 'login', text: 'Signed in' })
  au.push({ at: TODAY + 'T08:39', by: 'admin@saathi.example', type: 'failed login', text: 'Wrong password' }, { at: addDays(TODAY, -1) + 'T21:14', by: 'unknown@mail.example', type: 'failed login', text: 'No account with this email' }, { at: addDays(TODAY, -4) + 'T10:02', by: 'Vikram Shetty', type: 'failed login', text: 'Wrong password' })
  for (const s of sessions.filter(s => s.submittedAt).slice(-14)) au.push({ at: s.submittedAt!, by: therapists.find(t => t.id === s.therapistId)!.name, type: 'record change', text: `Submitted session notes for ${children.find(c => c.id === s.childId)!.name}`, ref: `session-review--${s.id}` })
  for (const x of db.reports.slice(-16)) au.push({ at: x.created + 'T16:20', by: x.createdBy, type: 'report', text: `Created ${x.type} report for ${children.find(c => c.id === x.childId)!.name}`, ref: `report--${x.id}` })
  for (const c of [...children].sort((a, b) => b.enrolled.localeCompare(a.enrolled)).slice(0, 8)) au.push({ at: c.enrolled + 'T11:00', by: 'Leela Ramanathan', type: 'consent', text: `Recorded care and data consent for ${c.name}`, ref: `child--${c.id}--family` })
  au.push({ at: '2026-12-11T14:20', by: 'Rohan Iyer', type: 'document', text: 'Viewed Hearing test summary for Aarav Deshmukh', ref: 'child-documents--C001' }, { at: '2026-12-10T12:05', by: 'Leela Ramanathan', type: 'export', text: 'Exported children directory (46 records)' }, { at: '2026-12-09T09:48', by: 'Leela Ramanathan', type: 'access', text: 'Turned off document downloads for Arvind Nair', ref: 'permissions--T08' })
  db.audit = au.sort((a, b) => b.at.localeCompare(a.at)).map((x, i) => ({ ...x, id: `L${i}`, centreId: C }))
  // Daily drafts for every therapist: their last four working days with submitted notes, today included.
  for (const t of therapists) {
    const l = sessions.filter(s => s.therapistId === t.id && documented(s)), days = [...new Set(l.map(s => s.date))].sort().slice(-4)
    for (const s of l) if (days.includes(s.date)) { const r = dailyDraft(db, s, `R${String(rn + 1).padStart(3, '0')}`, settings[0].reportSections); if (r) { rn++; db.reports.push(r) } }
  }
  return { db, perms }
}

/* Child page wording. Made up, but each line agrees with the goals, sessions and history of the same sample child. */
const LOVES = ['Building towers and knocking them down', 'Songs with actions', 'Toy trains and cars', 'Bubbles and water play', 'Picture books about animals', 'Drawing with big chalk']
const HOPES: Record<string, string> = { OT: 'To get dressed for school with less help', ST: 'To tell us what is wrong instead of crying', ABA: 'To play with cousins and wait for a turn', SE: 'To follow the class and enjoy school', PT: 'To climb the stairs at home safely' }
const HOME: Record<string, string[]> = { OT: ['Let the child do the last button or zip alone. Once a day.', 'Play with dough for 5 minutes before homework.'], ST: ['Hold up two snacks and wait 5 seconds for a word or a point.', 'Read one picture book together at bedtime.'], ABA: ['Call the name once, wait 3 seconds, then smile. 5 times a day.', 'Take turns in one short game every evening.'], SE: ['Put three picture cards by the door for the school bag.', 'Count the spoons together at dinner.'], PT: ['Stand on one leg while brushing teeth. Hold a hand if needed.', 'Take the stairs together once a day.'] }
function sampleParts(db: DB): ProfilePart[] {
  const out: ProfilePart[] = []
  db.children.forEach((c, i) => {
    if (c.status !== 'active' || i % 6 === 5) return
    const l = db.sessions.filter(s => s.childId === c.id), gs = db.goals.filter(g => g.childId === c.id).map(g => ({ g, t: goalTrend(l, g) })), lead = db.assignments.find(a => a.childId === c.id && a.active && a.primary); if (!lead) return
    const by = db.therapists.find(t => t.id === lead.therapistId)!.name, day = addDays(TODAY, -(2 + i % 20)), at = (day < c.enrolled ? c.enrolled : day) + 'T16:10', d = c.dev, first = (x?: string) => x?.split('. ')[0].replace(/\.$/, ''), name = (t: string) => /^\W/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1), of = (...t: string[]) => gs.filter(x => t.includes(x.t))
    const add = (part: PartKey, items: (string | undefined)[], old: ProfilePart['old'] = []) => { const x = items.filter((v): v is string => !!v); if (x.length) out.push({ id: `${c.id}-${part}`, centreId: c.centreId, childId: c.id, part, items: x.slice(0, 4), by, at, old }) }
    if (c.id === 'C005') {
      add('strengths', ['Sits and works at the table for longer than in July', 'Names more letter sounds with sound cards', 'Touches new textures without getting upset', 'Follows the bedtime routine with reminders'], [{ items: ['Sits at the table for short activities', 'Follows the bedtime routine with reminders'], by, at: '2026-09-18T15:40' }])
      add('needs', ['Cutting along a straight line with scissors', 'Moving to the next step of the class routine without a pointer', 'Starting writing tasks'])
      add('likes', ['Sand tray letters', 'Toy trains and cars', 'Calms in a quiet corner']); add('family', ['To follow the class routine like the other children', 'To write a name without getting upset'])
      add('home', ['Cut one paper strip together after school. 5 minutes.', 'Put four picture cards by the door for the morning routine.', 'Find three things that start with the same sound.']); add('next', ['Cut along a thick line first, then a thin one', 'Use the four-step picture schedule in class and at home', 'Move from letter sounds to short words']); return
    }
    add('strengths', [...of('Achieved').map(x => x.g.desc), ...of('Improving').map(x => `Getting better at ${name(x.g.title)}`), /independently|reminders/.test(d.adaptive ?? '') ? first(d.adaptive) : undefined])
    add('needs', [...of('Needs attention', 'Steady', 'Not enough data').map(x => `More practice with ${name(x.g.title)}`), /help/.test(d.adaptive ?? '') ? first(d.adaptive) : undefined, first(d.fineMotor), first(d.grossMotor)])
    add('likes', [LOVES[i % LOVES.length], d.sensory?.split('. ')[1]?.replace(/\.$/, '')]); add('family', [HOPES[lead.catId]]); add('home', HOME[lead.catId]); add('next', of('Needs attention', 'Steady', 'Improving').slice(0, 3).map(x => `Keep working on ${name(x.g.title)}`))
  })
  return out
}
