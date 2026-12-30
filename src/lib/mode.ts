/** The "explore" file opens without a sign-in. The publish script marks it with a meta tag; the code is the same. */
export const EXPLORE = typeof document !== 'undefined' && !!document.querySelector('meta[name="yuvi-mode"][content="explore"]')
export const FREE = { children: 3, therapists: 3 }
export type PlanId = 'free' | 'forty' | 'eighty' | 'more'
/** Children and therapists are counted together. Free is 3 of each. */
export const planFor = (children: number, therapists: number): PlanId => children <= FREE.children && therapists <= FREE.therapists ? 'free' : children + therapists <= 40 ? 'forty' : children + therapists <= 80 ? 'eighty' : 'more'
