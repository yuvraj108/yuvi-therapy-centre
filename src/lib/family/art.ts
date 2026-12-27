// Pictures for family reports. Section pictures are drawn here for YUVi on a 100-unit grid.
import { BRAND, type Pen } from './draw.ts'
import { GLYPHS, type Glyph } from './glyphs.ts'

export const glyph = (p: Pen, g: Glyph, x: number, y: number, size: number, color: string, sw = 2) => { for (const d of GLYPHS[g]) p.path(d, { s: color, sw: sw * size / 24 }, x - size / 2, y - size / 2, size / 24) }
/** A white glyph in a filled disc. */
export const disc = (p: Pen, g: Glyph, x: number, y: number, r: number, color: string) => { p.circle(x, y, r, { f: color }); glyph(p, g, x, y, r * 1.15, '#FFFFFF', 2.2) }

const C = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`
const R = (x: number, y: number, w: number, h: number, r = 0) => `M${x + r} ${y}h${w - 2 * r}a${r || .01} ${r || .01} 0 0 1 ${r} ${r}v${h - 2 * r}a${r || .01} ${r || .01} 0 0 1 ${-r} ${r}h${2 * r - w}a${r || .01} ${r || .01} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r || .01} ${r || .01} 0 0 1 ${r} ${-r}Z`
const star = (x: number, y: number, r: number) => 'M' + Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; return `${(x + q * Math.cos(a)).toFixed(2)} ${(y + q * Math.sin(a)).toFixed(2)}` }).join('L') + 'Z'
type Part = [string, string] | [string, string, number]          // path, fill — or path, stroke, stroke width
const SKIN = '#C98A5E', HAIR = '#33264A', GOLD = '#F4B62B', GOLD2 = '#D9920B', VIO = '#6356C7', PERI = '#B8C0FF', LAV = '#C8B6FF', PINK = '#F3A6EE', TEAL = '#1F9E84', WHITE = '#FFFFFF', NIGHT = '#3E338F'
/** A standing child about h units tall with feet at (x, y). */
const kid = (x: number, y: number, h: number, shirt = VIO, up = false): Part[] => { const u = h / 50; return [
  [`M${x - 5 * u} ${y - 14 * u}V${y - 1.5 * u}M${x + 5 * u} ${y - 14 * u}V${y - 1.5 * u}`, NIGHT, 6 * u],
  [up ? `M${x - 7 * u} ${y - 26 * u}L${x - 15 * u} ${y - 38 * u}M${x + 7 * u} ${y - 26 * u}L${x + 15 * u} ${y - 38 * u}` : `M${x - 7 * u} ${y - 26 * u}L${x - 13 * u} ${y - 16 * u}M${x + 7 * u} ${y - 26 * u}L${x + 13 * u} ${y - 16 * u}`, SKIN, 4.6 * u],
  [R(x - 9 * u, y - 31 * u, 18 * u, 20 * u, 6 * u), shirt], [C(x, y - 40 * u, 9.5 * u), SKIN],
  [`M${x - 10 * u} ${y - 40 * u}a${10 * u} ${10 * u} 0 0 1 ${20 * u} 0c${-4 * u} ${-1 * u} ${-7 * u} ${-3 * u} ${-9 * u} ${-5 * u}c${-2 * u} ${3 * u} ${-6 * u} ${5 * u} ${-11 * u} ${5 * u}Z`, HAIR]] }

export const PICS = {
  child: [[C(50, 50, 46), LAV], [`M20 86c2-18 14-26 30-26s28 8 30 26a46 46 0 0 1-60 0Z`, VIO], [R(43, 52, 14, 14, 5), '#B87B52'], [C(50, 40, 19), SKIN], ['M30 40a20 20 0 0 1 40 0c-8-1-15-5-19-11c-4 6-12 10-21 11Z', HAIR], [C(43, 42, 2.2), HAIR], [C(57, 42, 2.2), HAIR], ['M43 49c4 4 10 4 14 0', HAIR, 2.2]],
  climb: [[R(8, 74, 84, 18, 3), PERI], [R(31, 58, 61, 20, 3), '#95A0F5'], [R(54, 42, 38, 22, 3), '#7A78E0'], [R(75, 28, 17, 20, 3), VIO], ['M84 29V8', NIGHT, 3], ['M85 8h-17l5 6l-5 6h17Z', GOLD], ...kid(42, 58, 40, PINK)],
  graph: [['M12 10V88H92', NIGHT, 5], [R(22, 64, 13, 21, 3), PERI], [R(42, 50, 13, 35, 3), '#95A0F5'], [R(62, 34, 13, 51, 3), VIO], ['M24 46L44 32L64 14', GOLD2, 5.5], ['M54 9L72 6L70 24Z', GOLD2]],
  trophy: [['M28 24H12c0 16 8 24 20 25M72 24h16c0 16-8 24-20 25', GOLD2, 6], ['M26 12h48v22c0 18-10 28-24 28s-24-10-24-28Z', GOLD], [R(45, 58, 10, 18), GOLD2], [R(30, 74, 40, 14, 4), VIO], [star(50, 34, 13), WHITE]],
  road: [['M20 94C20 70 78 76 74 54S30 48 40 28', LAV, 17], ['M20 94C20 70 78 76 74 54S30 48 40 28', WHITE, 2.6], ['M42 32V6', NIGHT, 3.6], ['M43 6h32l-8 9l8 9H43Z', GOLD], [C(20, 86, 7), VIO]],
  visits: [[R(10, 18, 80, 74, 9), WHITE], [R(10, 18, 80, 74, 9), VIO, 5], ['M10 40V27a9 9 0 0 1 9-9h62a9 9 0 0 1 9 9v13Z', VIO], ['M30 9v16M70 9v16', NIGHT, 6], [C(30, 54, 7), TEAL], [C(50, 54, 7), TEAL], [C(70, 54, 7), TEAL], [C(30, 75, 7), TEAL], [C(50, 75, 7), PERI], [C(70, 75, 7), PERI]],
  home: [[R(68, 14, 10, 24), NIGHT], [R(20, 44, 60, 46, 4), '#FBE3FA'], ['M8 50L50 12L92 50', VIO, 9], ['M50 80C34 68 34 54 43 54c4 0 7 4 7 6c0-2 3-6 7-6c9 0 9 14-7 26Z', '#C0399F']],
  sun: [...Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); return [`M${50 + 34 * c} ${50 + 34 * s}L${50 + 44 * c} ${50 + 44 * s}`, GOLD2, 6] as Part }), [C(50, 50, 25), GOLD], [star(50, 51, 14), WHITE]],
  hill: [['M4 90L38 28L62 66L70 54L96 90Z', '#95A0F5'], ['M38 28L27 48l7-3l5 6l5-6l7 4Z', WHITE], ['M24 90c8-10 22-6 20-18', WHITE, 3.5], ...kid(76, 90, 38, PINK), ...kid(60, 91, 50, TEAL)],
  check: [[R(16, 14, 68, 78, 8), VIO], [R(23, 24, 54, 61, 4), WHITE], [R(35, 7, 30, 15, 6), GOLD], ['M30 40l5 5l9-10', TEAL, 4.4], ['M30 57l5 5l9-10', TEAL, 4.4], ['M30 74l5 5l9-10', TEAL, 4.4], ['M52 41h18M52 58h18M52 75h12', PERI, 5]],
  voices: [['M12 14h48a8 8 0 0 1 8 8v22a8 8 0 0 1-8 8H32L18 65V52h-6a8 8 0 0 1-8-8V22a8 8 0 0 1 8-8Z', VIO], ['M48 44h40a8 8 0 0 1 8 8v20a8 8 0 0 1-8 8h-4v12L70 80H48a8 8 0 0 1-8-8V52a8 8 0 0 1 8-8Z', PINK], ['M16 27h36M16 38h24', WHITE, 4.5], [C(56, 62, 4), NIGHT], [C(68, 62, 4), NIGHT], [C(80, 62, 4), NIGHT]],
  hands: [...kid(28, 90, 74, TEAL), ...kid(68, 90, 52, PINK), ['M44 64L56 64', SKIN, 6]],
  meet: [...kid(24, 84, 66, TEAL), ...kid(76, 84, 66, VIO), [R(28, 58, 44, 8, 3), GOLD], ['M36 66V90M64 66V90', GOLD2, 5], [R(42, 48, 16, 10, 2), WHITE], [R(42, 48, 16, 10, 2), NIGHT, 2]],
  doc: [[R(16, 8, 54, 80, 6), WHITE], [R(16, 8, 54, 80, 6), VIO, 5], ['M28 26h30M28 40h30M28 54h16', PERI, 5], [C(64, 64, 17), '#E9EDFF'], [C(64, 64, 17), NIGHT, 5], ['M77 77L91 91', NIGHT, 8]],
  tree: [[R(45, 56, 11, 34, 2), '#8A5A3B'], [C(50, 34, 25), TEAL], [C(31, 46, 16), TEAL], [C(69, 46, 16), TEAL], ['M38 38l9 9l17-19', WHITE, 6], ['M22 91h56', NIGHT, 5]],
} satisfies Record<string, Part[]>
export type Pic = keyof typeof PICS
export const pic = (p: Pen, name: Pic, x: number, y: number, size: number) => { for (const [d, c, w] of PICS[name] as Part[]) p.path(d, w ? { s: c, sw: w * size / 100 } : { f: c }, x, y, size / 100) }
/** Child marker with feet at (x, y). */
export const marker = (p: Pen, x: number, y: number, h: number, up = false) => { for (const [d, c, w] of kid(0, 0, 50, PINK, up)) p.path(d, w ? { s: c, sw: w * h / 50 } : { f: c }, x, y, h / 50) }
export const starAt = (p: Pen, x: number, y: number, r: number, f = GOLD) => p.path(star(0, 0, r), { f, s: GOLD2, sw: r * .07 }, x, y)

export const GOAL_GLYPH: Record<string, Glyph> = { 'Pencil grip': 'pencil', Buttoning: 'shirt', 'Seated attention': 'armchair', 'Scissor skills': 'scissors', 'Texture tolerance': 'hand', 'Spoon feeding': 'soup', 'Two-word requests': 'message-circle', '/s/ in words': 'mic', 'Following directions': 'milestone', 'Answering questions': 'message-circle-question-mark', 'Turn-taking talk': 'messages-square', 'Picture exchange': 'image', 'Responding to name': 'ear', 'Matching objects': 'shapes', Waiting: 'hourglass', Imitation: 'users', 'Shared play': 'blocks', 'Letter sounds': 'case-sensitive', 'Counting objects': 'apple', 'Sight words': 'book-open', 'Classroom routine': 'list-checks', 'Single-leg balance': 'person-arms-spread', 'Stair climbing': 'footprints', 'Core strength': 'dumbbell', 'Ball skills': 'volleyball' }
export const goalGlyph = (title: string): Glyph => GOAL_GLYPH[title] ?? 'target'

/* One status = one shape + one word + one colour, so it survives black and white printing. */
export const STATUS = {
  reached: { word: 'Goal reached', g: 'star', c: '#5546BD', bg: '#EDE8FF' }, growing: { word: 'Getting better', g: 'trending-up', c: '#0F766E', bg: '#DDF5F0' },
  same: { word: 'Same for now', g: 'equal', c: '#2F5FB3', bg: '#E1ECFF' }, help: { word: 'Needs more help', g: 'hand-helping', c: '#A8480A', bg: '#FFEBDC' },
  early: { word: 'Too early to say', g: 'hourglass', c: '#526077', bg: '#EDF1F6' }, paused: { word: 'Resting', g: 'clock', c: '#526077', bg: '#EDF1F6' },
} as const satisfies Record<string, { word: string; g: Glyph; c: string; bg: string }>
export type StatusKey = keyof typeof STATUS
/** Five amounts of help, least independent first. Light to dark violet. */
export const HELP: { word: string; g: Glyph; f: string; ink: string }[] = [{ word: 'Not yet', g: 'circle-dashed', f: '#F1EFFC', ink: '#3E338F' }, { word: 'Hand help', g: 'hand-heart', f: '#DAD3FB', ink: '#3E338F' }, { word: 'Pointing', g: 'pointer', f: '#B5A8F2', ink: '#2A2168' }, { word: 'Reminding', g: 'message-circle', f: '#7D6EDB', ink: '#FFFFFF' }, { word: 'By self', g: 'person-arms-spread', f: '#4A3CB0', ink: '#FFFFFF' }]
/* The four kinds of evidence, always labelled the same way. */
export const VOICE = { measured: ['We counted', 'ruler', '#5546BD'], saw: ['We saw', 'eye', '#2F5FB3'], told: ['You told us', 'house', '#A2348F'], think: ['What we think', 'lightbulb', '#A8480A'] } as const satisfies Record<string, readonly [string, Glyph, string]>
export { BRAND, GOLD }
