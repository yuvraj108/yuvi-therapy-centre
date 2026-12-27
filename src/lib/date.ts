// Dates are plain ISO strings; arithmetic runs in UTC so no time zone can shift a day.
// The prototype runs on a fixed demo day so the sample centre is always mid-operation.
export const TODAY = '2026-12-16'
export const NOW = '11:20'
const D = 86400000
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const ms = (d: string) => Date.parse(d + 'T00:00:00Z')
const iso = (n: number) => new Date(n).toISOString().slice(0, 10)
export const addDays = (d: string, n: number) => iso(ms(d) + n * D)
export const diffDays = (a: string, b: string) => Math.round((ms(b) - ms(a)) / D)
export const dow = (d: string) => new Date(ms(d)).getUTCDay()
export const weekStart = (d: string) => addDays(d, -((dow(d) + 6) % 7))
export const monthStart = (d: string) => d.slice(0, 7) + '-01'
export const addMonths = (d: string, n: number) => { const y = +d.slice(0, 4), m = +d.slice(5, 7) - 1 + n; return iso(Date.UTC(y, m, 1)) }
export const monthEnd = (d: string) => addDays(addMonths(monthStart(d), 1), -1)
export const quarterStart = (d: string) => `${d.slice(0, 4)}-${String(Math.floor((+d.slice(5, 7) - 1) / 3) * 3 + 1).padStart(2, '0')}-01`
export const quarterEnd = (d: string) => addDays(addMonths(quarterStart(d), 3), -1)
export const quarterLabel = (d: string) => `Q${Math.floor((+d.slice(5, 7) - 1) / 3) + 1} ${d.slice(0, 4)}`
export const fmt = (d?: string) => d ? `${+d.slice(8, 10)} ${MON[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}` : 'Not set'
export const fmtS = (d?: string) => d ? `${+d.slice(8, 10)} ${MON[+d.slice(5, 7) - 1]}` : 'None'
export const fmtDay = (d: string) => `${DAYS[dow(d)]}, ${fmtS(d)}`
export const monthName = (d: string) => `${MONL[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`
export const monthShort = (d: string) => MON[+d.slice(5, 7) - 1]
export const time12 = (t: string) => { const h = +t.slice(0, 2); return `${h % 12 || 12}:${t.slice(3)} ${h < 12 ? 'am' : 'pm'}` }
export const mins = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5)
export const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
export const age = (dob: string, at = TODAY) => { let y = +at.slice(0, 4) - +dob.slice(0, 4); if (at.slice(5) < dob.slice(5)) y--; return y }
export const stampFmt = (s: string) => `${fmt(s.slice(0, 10))}, ${time12(s.slice(11, 16))}`
export const relDay = (d: string) => { const n = diffDays(TODAY, d); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : fmtS(d) }
export const range = (a: string, b: string) => a === b ? fmt(a) : `${a.slice(0, 4) === b.slice(0, 4) ? fmtS(a) : fmt(a)} – ${fmt(b)}`
