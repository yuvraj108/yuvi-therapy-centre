// The occupational therapy assessment: five pages, twelve sections. One list drives the form on screen,
// the results, the report and the PDF, so a question can never be in one and missing from another.
// Two published tests are left out on purpose. Child Sensory Profile 2 belongs to Pearson, and M-CHAT-R/F
// may not be put in software without a licence. Only their results are recorded here, never their questions.
import type { Child, ProfilePart, Section, Template } from '../types.ts'
import { TODAY, fmt } from '../date.ts'

export type Kind = 'text' | 'area' | 'num' | 'date' | 'one' | 'many' | 'yn' | 'rate' | 'sketch'
export type Scale = 'motor' | 'mile' | 'adl'
/** One question. `c` adds a comment box, kept under `<k>_c`. `span` lets a field take more of the row. */
export interface F { k: string; l: string; t: Kind; o?: string[]; c?: string; ph?: string; scale?: Scale; req?: boolean; tag?: string; note?: string; span?: boolean; unit?: string }
/** `yn` and `rate` groups are tables in the report. `cols` is how many fields share a row. */
export interface Group { title?: string; hint?: string; fs: F[]; cols?: 1 | 2 | 3 | 4; safety?: boolean }
/** `staff` sections stay out of the copy a family gets. */
export interface OtSection { n: number; id: string; title: string; sub: string; groups: Group[]; custom?: 'record' | 'extra' | 'plan'; staff?: boolean }
export interface OtPage { title: string; short: string; secs: OtSection[] }
export type Ans = Record<string, string | number>

const text = (k: string, l: string, ph = '', x: Partial<F> = {}): F => ({ k, l, t: 'text', ph, ...x })
const area = (k: string, l: string, ph = '', x: Partial<F> = {}): F => ({ k, l, t: 'area', ph, ...x })
const num = (k: string, l: string, unit = '', x: Partial<F> = {}): F => ({ k, l, t: 'num', unit, ...x })
const one = (k: string, l: string, o: string, c?: string, x: Partial<F> = {}): F => ({ k, l, t: 'one', o: o.split('|'), c, ...x })
const many = (k: string, l: string, o: string, c?: string, x: Partial<F> = {}): F => ({ k, l, t: 'many', o: o.split('|'), c, ...x })
const yn = (k: string, l: string, c = 'Details', x: Partial<F> = {}): F => ({ k, l, t: 'yn', c, ...x })
const rate = (scale: Scale, k: string, l: string, x: Partial<F> = {}): F => ({ k, l, t: 'rate', scale, c: 'Comment', ...x })
const C = 'Comment'

const mile = (k: string, tag: string, l: string, note: string) => rate('mile', k, l, { tag, note })
const gm = (k: string, l: string) => rate('motor', k, l)
const adl = (i: number, tag: string, l: string) => rate('adl', `adl_${i}`, l, { tag })

export const PAGES: OtPage[] = [
  { title: 'Intake, complaints and history', short: 'Intake', secs: [
    { n: 1, id: 's1', title: 'Child and consent', sub: 'Who the child is, who told us, and what the family agreed to', custom: 'record', groups: [
      { cols: 3, fs: [text('s1_pref', 'Preferred name', 'What the child likes to be called'), { k: 's1_assessDate', l: 'Assessment date', t: 'date' }, text('s1_inf', 'Who gave the information', 'Name (relation)'), one('s1_evalType', 'Type of visit', 'Initial assessment|Reassessment|Progress review'), one('s1_hand', 'Hand the child uses most', 'Right|Left|Mixed'), one('s1_rel', 'How reliable the information is', 'Good|Fair|Limited')] },
      { cols: 3, fs: [text('s1_addr', 'Address', 'Home address'), text('s1_ref', 'Referring doctor or source', 'Doctor or clinic'), text('s1_refC', 'Referral comment', C)] },
      { title: 'Consent', fs: [yn('s1_interp', 'Is an interpreter needed?', 'Language'), yn('s1_consent', 'Was written informed consent given?', 'Name and date', { req: true }), yn('s1_conf', 'Were privacy and recording rules explained?', C)] }] },
    { n: 2, id: 's2', title: 'Complaints, strengths and needs', sub: 'What worries the family, what they hope for, and what calms the child', groups: [
      { cols: 3, fs: [area('s2_cc', 'Chief complaints', 'What the family is worried about', { req: true, span: true }), area('s2_ccDur', 'For how long', 'For example, one year')] },
      { cols: 1, fs: [area('s2_felt', 'What the family hopes therapy will help with most', 'Family priorities')] },
      { cols: 3, fs: [area('s2_str', 'Strengths and things the child enjoys', 'Skills and strengths', { req: true }), area('s2_mot', 'What motivates the child', 'Interests and rewards'), area('s2_calm', 'What calms the child', 'Activities and places')] }] },
    { n: 3, id: 's3', title: 'Medical, birth and family history', sub: 'Before, during and after birth, health, medicines, allergies and family', groups: [
      { title: 'Before birth', cols: 2, fs: [text('s3_bo', 'Birth order or gravida-para', 'For example, first of two'), text('s3_pn', 'Comment on the pregnancy', C)] },
      { fs: [yn('s3_consang', 'Parents related by blood', 'Degree'), yn('s3_gen', 'Genetic conditions or recessive traits'), yn('s3_abort', 'Earlier miscarriages or abortions', 'How many'), yn('s3_fall', 'Falls, accidents, jerks or bleeding in pregnancy', 'Which trimester'), yn('s3_stress', 'Stressful events in the family during pregnancy'), yn('s3_htn', 'High blood pressure or diabetes in pregnancy'), yn('s3_pmed', 'Medicines before or during pregnancy', 'Folic acid, calcium, iron or others'), yn('s3_sub', 'Self-medication, alcohol, tobacco, fever or infection')] },
      { title: 'At birth', cols: 4, fs: [num('s3_ma', 'Mother’s age at birth', 'years'), num('s3_pa', 'Father’s age at birth', 'years'), num('s3_bw', 'Birth weight', 'kg'), text('s3_cryT', 'Cry delay', 'If delayed')] },
      { cols: 1, fs: [one('s3_term', 'Length of pregnancy', 'Preterm (under 36 weeks)|Full term (36 to 42 weeks)|Post term (over 42 weeks)', C), one('s3_cry', 'Birth cry', 'Immediate|Delayed', C), one('s3_del', 'Type of delivery', 'Normal vaginal|Caesarean (LSCS)|Forceps or vacuum', C), one('s3_pres', 'Position at birth', 'Cephalic|Breech|Other', C)] },
      { fs: [yn('s3_nicu', 'Stay in intensive care (NICU) after birth', 'Days and reason'), yn('s3_nsz', 'Seizures soon after birth')] },
      { title: 'After birth, medicines and allergies', cols: 1, fs: [many('s3_post', 'Events after birth', 'None|Infections|Seizures|Jaundice|Aspiration', C)] },
      { cols: 2, fs: [text('s3_cage', 'Child’s age when parents first had concerns', 'Age'), text('s3_fsign', 'First sign they noticed', 'Describe it')] },
      { cols: 1, fs: [many('s3_tx', 'Therapies before now', 'Occupational therapy|Speech therapy|Physiotherapy|Behaviour therapy|Special education|Psychiatry or psychology', C), many('s3_ill', 'Other medical conditions', 'None|Heart|Asthma or breathing|Thyroid|Epilepsy|Vision or hearing|Stomach|Other', C)] },
      { cols: 1, fs: [area('s3_meds', 'Medicines now, with doses', 'List each one')] },
      { fs: [yn('s3_alg', 'Any known allergies?', 'What to, and the reaction')] },
      { title: 'Family', fs: [yn('s3_sib', 'Brothers or sisters with developmental, medical or mental health conditions'), yn('s3_fsim', 'A similar condition in the family', 'Who')] },
      { cols: 2, fs: [area('s3_cg', 'Main carers and support', 'Who looks after the child'), area('s3_fn', 'Comment on family history', C)] },
      { cols: 1, fs: [{ k: 's3_ped', l: 'Family tree sketch, three generations (optional)', t: 'sketch' }] }] }] },
  { title: 'Routine, milestones and observation', short: 'Routine', secs: [
    { n: 4, id: 's4', title: 'School, routine, sleep and screens', sub: 'School, sleep, screen time and meals', groups: [
      { fs: [yn('s4_sch', 'Does the child go to school?', 'School name, or why not'), yn('s4_slp', 'Any sleep problems?', 'Bedtime, night waking, nightmares'), yn('s4_scrI', 'Does screen time affect mood or sleep?')] },
      { cols: 3, fs: [one('s4_stype', 'Type of school', 'Regular|Special|Integrated|Home school'), text('s4_curr', 'Curriculum', 'CBSE, ICSE, IB or State'), text('s4_grade', 'Class', 'Class or grade')] },
      { cols: 4, fs: [one('s4_acad', 'School work', 'Above average|Average|Struggling'), num('s4_sHrs', 'Sleep each night', 'hours'), num('s4_swk', 'Screens on a weekday', 'hours'), num('s4_swe', 'Screens on a weekend day', 'hours')] },
      { cols: 1, fs: [many('s4_diet', 'Eating pattern', 'Varied|Picky|Avoids textures|Mouths or eats non-food items', C), area('s4_teach', 'What the teacher says, and support at school', 'Learning plan, shadow teacher, changes in class')] }] },
    { n: 5, id: 's5', title: 'Developmental milestones', sub: 'The usual age, and the age this child did it', groups: [
      { fs: [mile('m_head', 'Movement', 'Head control', '3 months'), mile('m_roll', 'Movement', 'Rolls over', '4 to 5 months'), mile('m_sit', 'Movement', 'Sits without support', '7 months'), mile('m_crawl', 'Movement', 'Crawls', '7 months'), mile('m_stand', 'Movement', 'Stands', '10 months'), mile('m_walk', 'Movement', 'Walks', '12 months'), mile('m_smile', 'Social', 'Social smile', '3 months'), mile('m_coo', 'Social', 'Coos', '3 months'), mile('m_babble', 'Social', 'Babbles', '6 to 8 months'), mile('m_words', 'Social', 'First words', '12 months'), mile('m_toilet', 'Self-care', 'Toilet trained, day and night', '2.5 to 4 years')] },
      { fs: [yn('s5_regression', 'Has the child lost any skill they once had?', 'Which skill, and at what age')] },
      { cols: 1, fs: [area('s5_note', 'Comment on delays', C)] }] },
    { n: 6, id: 's6', title: 'Observation', sub: 'How the child looked, moved and behaved in the room', groups: [
      { cols: 3, fs: [one('s6_built', 'Build', 'Thin|Average|Heavy'), one('s6_hyg', 'Grooming', 'Adequate|Needs support'), text('s6_appN', 'Comment on appearance', C)] },
      { cols: 1, fs: [many('s6_st', 'Repeated movements', 'None|Hand or finger flapping|Head or body rocking|Fidgeting|Eye blinking|Spinning or pacing|Other', C), one('s6_ent', 'How the child came in', 'Walked alone|Held a hand|Was carried|Used a mobility aid', C), one('s6_aw', 'Awareness', 'Alert|Distractible|Drowsy or withdrawn', C), one('s6_coop', 'Cooperation', 'Cooperative|Warmed up slowly|Anxious|Resistant', C), one('s6_act', 'Activity level', 'Low|Typical|High', C), many('s6_aff', 'Mood', 'Calm|Changes quickly|Irritable|Flat|Anxious', C), area('s6_obsN', 'Notes on the session', 'Rapport, changes between activities, attention')] },
      { title: 'Safety check', safety: true, hint: 'Answer all five. These answers never appear in the family copy.', fs: [yn('s6_sib', 'Hurts themself, such as head banging, biting or scratching', 'How often, and triggers', { req: true }), yn('s6_aggr', 'Hurts others or breaks things', 'Details', { req: true }), yn('s6_elope', 'Runs off, climbs unsafely or is at risk near traffic', 'Safety plan', { req: true }), yn('s6_suicidal', 'Thoughts of suicide or self-harm (older children and teens)', 'Who you told, and when', { req: true }), yn('s6_abuse', 'Possible abuse, neglect or an unsafe home', 'Who you told, and when', { req: true })] }] }] },
  { title: 'Movement, thinking, play and daily living', short: 'Skills', secs: [
    { n: 7, id: 's7', title: 'Movement, hands and handwriting', sub: 'Big movements, hand use, coordination and writing', groups: [
      { title: 'Big movements', fs: [gm('gm_walk', 'Walking: pattern, toe walking, balance'), gm('gm_jump', 'Jumping: same and different level'), gm('gm_run', 'Running: speed, stopping, turning'), gm('gm_stairs', 'Stairs: same and alternate step'), gm('gm_obs', 'Crossing obstacles')] },
      { title: 'Hand function', cols: 2, fs: [text('s7_pos', 'Position for testing', 'Sitting, on the floor'), many('s7_obj', 'Objects used', 'Small cube|Ring|Pegs|Pellets|Other')] },
      { cols: 1, fs: [many('s7_rch', 'Reach', 'Forward|Backward|Sideways|Crosses midline|Overhead', C), many('s7_np', 'Hand use without grasp', 'Pushing|Pulling|Clapping|Tapping|Scratching|Cascading', C), many('s7_dg', 'Developmental grasps', 'Grasp reflex|Palmar (3 to 6 months)|Radial or ulnar palmar|Radial digital|Raking|Thumb in and out|Inferior scissor|Scissor or key|Inferior pincer|Pincer (pad)|Superior pincer (tip)', C), many('s7_pre', 'Grasp', 'Cylindrical|Spherical|Diagonal|Hook', C), many('s7_pin', 'Pinch', 'Pulp to pulp|Tip to tip|Lateral|Tripod', C), many('s7_rel', 'Release', 'Immature|Mature|Voluntary|Involuntary|Precise', C), many('s7_ihm', 'Moving objects within the hand', 'Translation|Shift|Simple rotation|Complex rotation', C), area('s7_fmn', 'Comment on hand function', C)] },
      { title: 'Coordination, both sides doing the same', hint: 'Both hands or both sides make the same movement.', fs: [gm('co_gb_sym', 'Big movements, two sides'), gm('co_fb_sym', 'Hand movements, two sides'), gm('co_gu_sym', 'Big movements, one side'), gm('co_fu_sym', 'Hand movements, one side')] },
      { title: 'Coordination, each side doing something different', hint: 'For example, one hand holds the paper while the other cuts.', fs: [gm('co_gb_asym', 'Big movements, two sides'), gm('co_fb_asym', 'Hand movements, two sides'), gm('co_gu_asym', 'Big movements, one side'), gm('co_fu_asym', 'Hand movements, one side')] },
      { title: 'Handwriting and tools', cols: 1, fs: [many('s7_hws', 'Stage', 'Dots|No clear scribble|Scribbles lines and circles|Free strokes|Colouring|Letters and numbers'), many('s7_pg', 'Pencil grasp', 'Palmar cross|Digital pronate|Static tripod|Dynamic tripod|Other'), area('s7_hwn', 'Comment on handwriting', 'Pressure, tiredness, reversed letters, spacing')] }] },
    { n: 8, id: 's8', title: 'Thinking, social skills, language and play', sub: 'Tick what you saw or the family reported', groups: [
      { title: 'Early thinking, first year', cols: 1, fs: [many('s8_03', '0 to 3 months', 'Knows mother|Notices strong differences|Cries for needs', C), many('s8_36', '3 to 6 months', 'Hand to mouth|Mouths objects|Plays with a rattle|Knows family from strangers', C), many('s8_69', '6 to 9 months', 'Varied play|Shakes, throws, bangs|Common objects|What objects are for|Space|Keeps trying', C), many('s8_912', '9 to 12 months', 'Trial and error|Identifies sounds|Object permanence|Expects routines', C)] },
      { title: 'Thinking and planning', cols: 1, fs: [many('s8_c', 'Core skills', 'Attention|Memory|Object permanence|Recognises things|Familiar and unfamiliar', C), many('s8_ps', 'Solving problems', 'Sees the problem|Asks an adult for help|Copies|Puzzles and logic|Uses tools|Finds the way', C), many('s8_con', 'Ideas', 'Own things|What things are for|Living and not living|Groups things|Shapes, colours, sizes|Letters and numbers|Sums, time, money|Words and pictures|Reads|Tells a story', C), area('s8_cn', 'Comment on thinking', C)] },
      { title: 'Social and emotional skills', cols: 1, fs: [one('s8_eq', 'Eye contact', 'Typical|Brief|Avoids', 'For how many seconds'), one('sc_sm', 'Social smile', 'Without prompting|When asked|Absent', C), one('sc_rc', 'Knows parents from strangers', 'Yes|Emerging|No', C), one('sc_st', 'Fear of strangers', 'Appropriate|Too much|Absent', C), one('sc_at', 'Attachment to carer', 'Secure|Anxious|Indifferent', C), one('sc_em', 'Response to others’ feelings', 'Appropriate|Limited|Absent', C), one('sc_gr', 'Greets people they know', 'Without prompting|When asked|Greets strangers too', C), one('sc_pr', 'Friendships', 'Appropriate|Struggles|Avoids', C), one('sc_nd', 'Says what they need in words', 'Yes|Uses gestures|Cries or pulls', C), many('sc_sh', 'Sharing and copying', 'Shares|Takes turns|Copies adults', C)] },
      { title: 'Communication', cols: 1, fs: [many('s8_ex', 'Speaking', 'Names objects|Names 2 to 6 pictures|One to three words|Sentences or gestures|Asks questions|Grammar mistakes|Repeats words (echolalia)|Talks to self', C), many('s8_rc', 'Understanding', 'One-step instruction|Two-step instruction|Gestures|Yes and no|Who, where, what', C)] },
      { title: 'Play', cols: 1, fs: [many('s8_pe', 'What play is like', 'Engaging|Playful|Feels in control|Plays for fun|Plays for a reward|Pretends freely|Does not pretend', C), many('s8_tk', 'Type of play (Takata)', 'Sensory motor (0 to 2)|Simple symbolic (2 to 4)|Complex dramatic (4 to 7)|Games (7 to 11)|Recreation', C), many('s8_pt', 'Play with others (Parten)', 'Unoccupied|Alone|Watches others|Beside others|Joins others|Plays together', C), area('s8_pn', 'Comment on play', C)] }] },
    { n: 9, id: 's9', title: 'Daily living skills', sub: 'How much help the child needs with each task', groups: [
      { fs: [adl(1, 'Feeding', 'Holds a bottle, shows hunger'), adl(2, 'Feeding', 'Brings hand to mouth on purpose'), adl(3, 'Feeding', 'Holds a cup and drinks alone'), adl(4, 'Feeding', 'Takes food, dips it and puts it in the mouth'), adl(5, 'Feeding', 'Mixes, pours water, serves from a bowl'), adl(6, 'Feeding', 'Uses all cutlery'), adl(7, 'Toilet', 'Bowel and bladder control'), adl(8, 'Toilet', 'Shows the need to go, accidents'), adl(9, 'Dressing', 'Dresses and undresses the upper body'), adl(10, 'Dressing', 'Dresses and undresses the lower body'), adl(11, 'Grooming', 'Brushes teeth, washes face and hands'), adl(12, 'Grooming', 'Combs hair, cuts nails'), adl(13, 'Grooming', 'Shaving or makeup, if old enough'), adl(14, 'Bathing', 'Pours water over the head, crosses midline'), adl(15, 'Bathing', 'Soap, shampoo, towel and dressing')] },
      { cols: 1, fs: [area('s9_sum', 'Comment on daily living', 'Special equipment, help from carers')] }] }] },
  { title: 'Tools and other assessments', short: 'Tools', secs: [
    { n: 10, id: 's10', title: 'Behaviour, family and standard tools', sub: 'Behaviour, how ready the family is, and tests used', staff: true, groups: [
      { cols: 1, fs: [area('s10_beh', 'Behaviour seen or reported', 'Patterns, triggers, what helps'), many('s10_att', 'How parents feel about it', 'Supportive and accepting|Anxious or overprotective|Frustrated or worn out|Not ready to accept it', C), one('s10_rdy', 'Ready for a home programme', 'High|Moderate|Needs coaching', 'What gets in the way, what helps'), many('s10_tools', 'Standard tools used or recommended', 'Sensory Profile 2|M-CHAT-R/F|ADHD screener|SCOPE|COPM|Vineland-3|Beery VMI|PDMS-2|BOT-2|WeeFIM|Other', 'Other tools and comments')] }] },
    { n: 11, id: 's11', title: 'Other assessments', sub: 'Add one only if this child needs it. Only the ones you add go in the report.', custom: 'extra', groups: [] }] },
  { title: 'Summary and plan', short: 'Plan', secs: [
    { n: 12, id: 's12', title: 'Priorities, goals and plan', sub: 'What matters most, what to aim for, and who signs', custom: 'plan', groups: [
      { title: 'Goals', cols: 3, fs: [area('s12_stg', 'Short-term, 4 to 6 weeks', 'What, how well, by when', { req: true }), area('s12_ig', 'Middle, 8 to 12 weeks', 'What, how well, by when'), area('s12_ltg', 'Long-term, 3 to 6 months', 'What, how well, by when')] },
      { title: 'Treatment plan', cols: 1, fs: [many('s12_fr', 'Approaches', 'Sensory integration|MOHO|CO-OP or cognitive|Behavioural|Developmental|Play based|Task oriented|Family coaching')] },
      { cols: 3, fs: [num('s12_freq', 'Sessions a week'), num('s12_mins', 'Minutes a session'), num('s12_wks', 'Weeks planned')] },
      { cols: 1, fs: [area('s12_home', 'Home programme and advice for school', 'What the family and teacher can do', { req: true }), many('s12_ref', 'Refer to', 'Child psychiatrist|Speech therapist|Clinical psychologist|Special educator|Child neurologist|Hearing or vision clinic')] }] }] },
]
export const SECS = PAGES.flatMap(p => p.secs)
export const FIELDS = SECS.flatMap(s => s.groups.flatMap(g => g.fs))
const byKey = new Map(FIELDS.map(f => [f.k, f]))
export const field = (k: string) => byKey.get(k)!
export const pageOf = (k: string) => PAGES.findIndex(p => p.secs.some(s => s.groups.some(g => g.fs.some(f => f.k === k)) || (s.id === 's12' && /^(p\d_|s12_)/.test(k))))

/* Ratings. Every choice has a word, so colour is never the only sign. */
export type Tone = 'mint' | 'blue' | 'brand' | 'sand' | 'pink' | 'rose' | 'grey'
export const SCALES: Record<Scale, { name: string; key: [v: string, full: string, tone: Tone, points: number | null][] }> = {
  motor: { name: 'How well the child does it', key: [['Intact', 'Smooth and right for their age', 'mint', 2], ['Emerging', 'Starting, or not every time', 'sand', 1], ['Impaired', 'Cannot do it, or finds it hard', 'rose', 0], ['N/A', 'Not expected at this age', 'grey', null]] },
  mile: { name: 'When the child did it', key: [['On time', 'About the usual age', 'mint', null], ['Delayed', 'Later than usual', 'sand', null], ['N/A', 'Not expected yet, or not known', 'grey', null]] },
  adl: { name: 'How much help the child needs', key: [['Ind', 'Independent', 'mint', 5], ['Sup', 'Supervision', 'blue', 4], ['Min', 'A little help', 'brand', 3], ['Mod', 'Moderate help', 'sand', 2], ['Max', 'A lot of help', 'pink', 1], ['Dep', 'Does not do it alone', 'rose', 0], ['N/A', 'Not expected at this age', 'grey', null]] },
}
const points = (s: Scale, v: unknown) => SCALES[s].key.find(x => x[0] === v)?.[3] ?? null

/* Answers. Several choices are kept in one value, split by a bar. */
export const list = (v: unknown): string[] => typeof v === 'string' && v ? v.split(' | ') : []
export const join = (l: string[]) => l.join(' | ')
export const has = (r: Ans, k: string) => r[k] !== undefined && String(r[k]).trim() !== ''
const str = (r: Ans, k: string) => has(r, k) ? String(r[k]).trim() : ''

/* Add-on assessments */
export const EXTRA = [
  { k: 'sp', name: 'Sensory Profile 2', what: 'Record the totals from your own paper form', by: 'Pearson' },
  { k: 'mc', name: 'M-CHAT-R/F', what: 'Autism screen for 16 to 30 months. Record the score.', by: 'Robins, Fein and Barton' },
  { k: 'ad', name: 'ADHD screener', what: '18 questions, answered here', by: '' },
] as const
export const SP_PARTS = { 'Four patterns': [['sp_sk', 'Seeking'], ['sp_av', 'Avoiding'], ['sp_sn', 'Sensitivity'], ['sp_rg', 'Registration']], 'Nine sections': [['sp_1', 'Hearing'], ['sp_2', 'Seeing'], ['sp_3', 'Touch'], ['sp_4', 'Movement'], ['sp_5', 'Body position'], ['sp_6', 'Mouth'], ['sp_7', 'Conduct'], ['sp_8', 'Social and emotional'], ['sp_9', 'Attention']] } as const
export const SP_RESULT = ['Much less than others', 'Less than others', 'Like most children', 'More than others', 'Much more than others']
// Everyday wording written for YUVi. It covers the eighteen areas most attention checks ask about and is not copied from a published scale.
export const ADHD: [title: string, key: string, qs: string[]][] = [
  ['Attention', 'ad_i', ['Misses small details or rushes through work', 'Finds it hard to stay with one task or game', 'Seems not to hear when someone talks to them', 'Starts a task or chore but leaves it half done', 'Finds it hard to get things in order', 'Puts off work that needs long thinking', 'Loses things they need, such as books or pencils', 'Is pulled away by sounds or things nearby', 'Forgets everyday things']],
  ['Activity and waiting', 'ad_h', ['Moves hands or feet, or wriggles on the chair', 'Gets up when they should stay seated', 'Runs or climbs at the wrong time', 'Finds quiet play hard', 'Is always on the move', 'Talks much more than others', 'Answers before the question is finished', 'Finds it hard to wait for a turn', 'Breaks into other people’s talk or games']],
]
export const ADHD_SCALE = ['Never', 'Sometimes', 'Often', 'Very often']
export function adhd(r: Ans) {
  const g = ADHD.map(([title, k, qs]) => { const v = qs.map((_, i) => r[k + i]).filter(x => x !== undefined).map(Number); return { title, done: v.length, often: v.filter(x => x > 1).length } }), done = g[0].done + g[1].done
  // No result until every question is answered, so a half-filled screen never looks clear.
  const over = g.filter(x => x.often > 5)
  return { g, done, over: over.length > 0, say: done < 18 ? `${done} of 18 answered. The result shows when all are done.` : over.length ? `${over.map(x => x.title).join(' and ')}: 6 or more answers are often. Talk about a full evaluation.` : 'Fewer than 6 often answers in each part.' }
}
export function mchat(r: Ans) { const n = has(r, 'mc_score') ? Number(r.mc_score) : null; return n === null || n < 0 || n > 20 || !Number.isInteger(n) ? null : n < 3 ? { n, risk: 'Low', tone: 'mint' as Tone, say: 'If the child is under 24 months, screen again after the second birthday.' } : n < 8 ? { n, risk: 'Medium', tone: 'sand' as Tone, say: 'Do the follow-up interview. Refer if the concern stays.' } : { n, risk: 'High', tone: 'rose' as Tone, say: 'Refer now for a full evaluation and early help.' } }

/* Priority problems */
export const PRI = [1, 2, 3, 4, 5]
const score = (v: unknown) => { const n = Number(v); return v === undefined || v === '' || Number.isNaN(n) || n < 1 || n > 10 ? null : n }
export function priorities(r: Ans) {
  const rows = PRI.map(i => { const imp = score(r[`p${i}_i`]), perf = score(r[`p${i}_p`]), sat = score(r[`p${i}_s`]), pr = imp !== null && perf !== null ? Math.round(imp * (10 - perf)) : null; return { i, text: str(r, `p${i}_d`), imp, perf, sat, pr, level: pr === null ? null : pr >= 45 ? 'High' as const : pr >= 25 ? 'Medium' as const : 'Low' as const } })
  const avg = (k: 'imp' | 'perf' | 'sat') => { const l = rows.map(x => x[k]).filter((x): x is number => x !== null); return l.length ? Math.round(10 * l.reduce((a, b) => a + b, 0) / l.length) / 10 : null }
  return { rows, filled: rows.filter(x => x.text || x.imp !== null || x.perf !== null || x.sat !== null), avg: { imp: avg('imp'), perf: avg('perf'), sat: avg('sat') } }
}

/* Totals. Only rated rows count. A blank or an N/A row is left out of both the points and the maximum. */
const MOTOR = FIELDS.filter(f => f.scale === 'motor'), MILES = FIELDS.filter(f => f.scale === 'mile'), ADL = FIELDS.filter(f => f.scale === 'adl')
const AREAS: [string, F[]][] = [['Big movements', MOTOR.filter(f => f.k.startsWith('gm_'))], ['Coordination', MOTOR.filter(f => f.k.startsWith('co_'))], ...[...new Set(ADL.map(f => f.tag!))].map((t): [string, F[]] => [t, ADL.filter(f => f.tag === t)])]
export const otScores = (r: Ans) => AREAS.map(([title, fs]) => { const p = fs.map(f => points(f.scale!, r[f.k])).filter((x): x is number => x !== null), top = fs[0].scale === 'adl' ? 5 : 2; return { title, score: p.length ? p.reduce((a, b) => a + b, 0) : null, max: p.length * top, answered: fs.filter(f => has(r, f.k)).length, total: fs.length } })

export const SAFETY = FIELDS.filter(f => f.t === 'yn' && f.k.startsWith('s6_'))
export function summary(r: Ans) {
  const n = (fs: F[], v: string) => fs.filter(f => r[f.k] === v).length
  const motor = { ok: n(MOTOR, 'Intact'), some: n(MOTOR, 'Emerging'), hard: n(MOTOR, 'Impaired') }, mN = motor.ok + motor.some + motor.hard
  const miles = { ok: n(MILES, 'On time'), late: n(MILES, 'Delayed') }, lN = miles.ok + miles.late
  const a = ADL.filter(f => points('adl', r[f.k]) !== null), pts = a.reduce((x, f) => x + points('adl', r[f.k])!, 0), help = a.filter(f => points('adl', r[f.k])! < 3)
  const good: string[] = [], needs: string[] = []
  if (mN && !motor.hard && (motor.ok + motor.some / 2) / mN >= .8) good.push(`Movement: ${motor.ok} of ${mN} rated skills are intact.`)
  if (motor.hard || (mN && (motor.ok + motor.some / 2) / mN < .65)) needs.push(`Movement and coordination: ${motor.hard} impaired, ${motor.some} emerging.`)
  if (lN && !miles.late) good.push(`Milestones: ${miles.ok} of ${lN} were on time.`)
  if (miles.late) needs.push(`Milestones: ${miles.late} ${miles.late > 1 ? 'were' : 'was'} late.`)
  if (r.s5_regression === 'Yes') needs.push('The child has lost a skill they once had.')
  if (a.length && !help.length && pts / (a.length * 5) >= .8) good.push(`Daily living: ${pts} of ${a.length * 5} points for independence.`)
  if (help.length) needs.push(`Daily living: needs moderate help or more with ${help.length} ${help.length > 1 ? 'tasks' : 'task'}.`)
  else if (a.length && pts / (a.length * 5) < .7) needs.push(`Daily living: ${pts} of ${a.length * 5} points for independence.`)
  if (r.s4_slp === 'Yes') needs.push('Sleep problems were reported.')
  return { motor, miles, adl: { pts, max: a.length * 5, rated: a.length, help: help.length }, good, needs, safety: SAFETY.filter(f => r[f.k] === 'Yes') }
}

/** Every required answer that is still empty, in the order of the form. */
export const missing = (r: Ans) => [...FIELDS.filter(f => f.req && !has(r, f.k)).map(f => ({ k: f.k, l: f.l })), ...(has(r, 's12_sig') ? [] : [{ k: 's12_sig', l: 'Therapist’s signature' }])]
export const answered = (s: OtSection, r: Ans) => { const l = s.groups.flatMap(g => g.fs); return { n: l.filter(f => has(r, f.k)).length + (s.custom === 'plan' ? priorities(r).filled.length + +has(r, 's12_sig') : s.custom === 'extra' ? EXTRA.filter(x => r[x.k + '_on']).length : 0), of: l.length } }

/** Answers the centre already holds, so nobody types them twice. The therapist checks each one. */
export function prefill(c: Child, parts: ProfilePart[], label: string): Ans {
  const r: Ans = { s1_assessDate: TODAY, s1_evalType: label.startsWith('Re') ? 'Reassessment' : 'Initial assessment' }, set = (k: string, v?: string) => { if (v) r[k] = v }
  const part = (k: ProfilePart['part']) => parts.find(p => p.childId === c.id && p.part === k)?.items.join('\n'), known = (s?: string) => !!s && s !== 'Not recorded'
  set('s1_inf', `${c.guardian.name} (${c.guardian.relation.toLowerCase()})`)
  if (c.consent.care) { r.s1_consent = 'Yes'; set('s1_consent_c', c.consent.by && `${c.consent.by}, ${fmt(c.consent.date)}`) }
  set('s2_str', part('strengths')); const likes = (part('likes') ?? '').split('\n'); set('s2_mot', likes.filter(x => !/^calms/i.test(x)).join('\n')); set('s2_calm', likes.filter(x => /^calms/i.test(x)).join('\n')); set('s2_felt', part('family'))
  if (known(c.allergies)) { const none = c.allergies === 'None reported'; r.s3_alg = none ? 'No' : 'Yes'; if (!none) r.s3_alg_c = c.allergies }
  if (known(c.health) && !c.health.startsWith('No current')) set('s3_ill_c', c.health)
  set('s3_tx_c', c.dev.previous); set('s9_sum', c.dev.adaptive); set('s7_fmn', c.dev.fineMotor)
  if (known(c.school)) { const home = /home/i.test(c.school), no = /^not/i.test(c.school); r.s4_sch = no || home ? 'No' : 'Yes'; if (!no) r.s4_sch_c = c.school; if (home) r.s4_stype = 'Home school' }
  for (const [k, l] of [['m_sit', 'Sat without support'], ['m_walk', 'Walked alone'], ['m_words', 'First words']]) { const m = c.dev.milestones?.find(x => x.label === l); if (m) r[k + '_a'] = `${m.months} months` }
  return r
}

/* The form as a template, so the library, its preview and the version record work the same as for every other form. */
export const OT_TITLE = 'Occupational therapy assessment'
const sections = (): Section[] => SECS.map(s => ({ id: s.id, title: s.title, instructions: s.sub, questions: [
  ...s.groups.flatMap(g => g.fs).filter(f => f.t !== 'sketch').map(f => ({ id: f.k, text: f.l, required: !!f.req, type: f.t === 'yn' ? 'yesno' as const : f.t === 'num' ? 'number' as const : f.o || f.scale ? 'choice' as const : 'text' as const, ...(f.o || f.scale ? { options: f.o ?? SCALES[f.scale!].key.map(x => x[0]) } : {}) })),
  ...(s.custom === 'extra' ? EXTRA.map(x => ({ id: x.k + '_on', type: 'yesno' as const, text: `${x.name}, if needed`, required: false })) : []),
  ...(s.custom === 'plan' ? [...PRI.map(i => ({ id: `p${i}_d`, type: 'text' as const, text: `Priority problem ${i}`, required: false })), { id: 's12_sig', type: 'text' as const, text: 'Therapist’s signature', required: true }] : [])] }))
export const otTemplate = (centreId: string, pre = ''): Template => ({ id: pre + 'T11', centreId, title: OT_TITLE, area: 'Occupational therapy', kind: 'centre', version: 1, status: 'published', createdBy: 'Ananya Kulkarni', updated: '2026-12-16', scoring: 'section totals', sections: sections(), catIds: [pre + 'OT'], form: 'ot' })
