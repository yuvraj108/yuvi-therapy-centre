// Sample support levels, staff attendance and chats. Fixed rules, no random numbers, so the other sample records stay the same.
import type { ChildLevel, DB, DayStatus, Message, Room, StaffDay } from './types.ts'
import { TODAY, addDays, dow, mins, toTime } from './date.ts'
import { live } from './logic.ts'

export function sampleLevels(db: DB) {
  // Three children have no level yet, so the "Not set" state can be seen.
  return db.children.map((c, i) => {
    const a = db.assignments.find(x => x.childId === c.id && x.primary) ?? db.assignments.find(x => x.childId === c.id)
    if (!a || [27, 36, 43].includes(i)) return c
    const by = db.therapists.find(t => t.id === a.therapistId)!.name, v: ChildLevel['v'] = (['medium', 'mild', 'high', 'medium', 'mild'] as const)[(i * 7 + 3) % 5]
    return { ...c, level: { v, by, at: addDays(c.enrolled, 14) + 'T15:30', old: [] } }
  })
}

export function sampleStaffDays(db: DB, centreId: string): StaffDay[] {
  const out: StaffDay[] = [], st = db.settings[0], pm = db.users.find(u => u.job === 'Program manager')!, lead = db.users.find(u => u.role === 'admin')!
  db.users.forEach((u, i) => {
    const t = db.therapists.find(x => x.id === u.therapistId)
    for (let d = '2026-10-01', n = 0; d <= TODAY; d = addDays(d, 1), n++) {
      if (!st.workDays.includes(dow(d)) || st.holidays.some(h => h.date === d) || t?.offDay === dow(d)) continue
      // Two people are left for the program manager to mark today.
      if (d === TODAY && (u.job === 'Front desk' || u.therapistId === 'T08')) continue
      const day = t ? db.sessions.filter(s => s.therapistId === t.id && s.date === d && live(s) && s.status !== 'missed') : [], k = (i * 17 + n * 11 + i * n) % 29, first = day.length ? mins(day.map(s => s.start).sort()[0]) : 1440, last = Math.max(0, ...day.map(s => mins(s.start) + s.dur))
      // Nobody is on leave on a day when they saw a child.
      const status: DayStatus = !day.length && k < 3 ? 'leave' : k === 5 && first >= 600 ? 'late' : k === 7 && day.length > 0 && last <= 780 ? 'half day' : 'present'
      const inn = status === 'late' ? 560 + k : 525 + (i * 5 + n * 3) % 14, by = (u.id === pm.id ? lead : pm).name
      out.push({ id: `D-${u.id}-${d}`, centreId, userId: u.id, date: d, status, ...(status === 'leave' ? { note: 'Planned leave' } : { in: toTime(inn), ...(d === TODAY ? {} : { out: toTime(status === 'half day' ? 795 : 1080 + (i * 3 + n * 7) % 13) }) }), by, at: `${d}T09:45`, old: [] })
    }
  })
  return out
}

export function sampleChats(db: DB, centreId: string): { rooms: Room[]; messages: Message[] } {
  const U = (job: string) => db.users.find(u => u.job === job)!.id, T = (id: string) => db.users.find(u => u.therapistId === id)!.id, pm = U('Program manager'), desk = U('Front desk')
  const rooms: Room[] = [
    { id: 'R1', centreId, name: 'All staff', all: true, members: [], by: pm, at: '2026-07-01T09:00' },
    { id: 'R2', centreId, name: 'Speech team', members: ['T04', 'T05', 'T06'].map(T).concat(pm), by: T('T04'), at: '2026-07-06T10:00' },
    { id: 'R3', centreId, name: 'OT team', members: ['T01', 'T02', 'T03'].map(T).concat(pm), by: T('T03'), at: '2026-07-06T10:20' },
  ]
  const Y = addDays(TODAY, -1), m = (room: string, by: string, at: string, text: string, o: Partial<Message> = {}): Message => ({ id: '', centreId, room, ...(room.startsWith('C') ? { childId: room } : {}), by, at, text, tags: [], important: false, ...o })
  const messages = [
    m('R1', pm, addDays(TODAY, -5) + 'T10:05', 'The centre closes at 4:00 pm on 24 December. Please finish notes before you leave.'),
    m('R1', desk, Y + 'T12:10', 'New visitor badges are at the front desk.'),
    m('R2', T('T04'), Y + 'T16:20', 'Sound cards are back in room 3. Please return them after each session.', { tags: [T('T05')] }),
    m('R3', T('T03'), TODAY + 'T08:50', 'The swing in room 2 is checked and ready to use.'),
    m('C005', T('T09'), Y + 'T15:40', 'He used the four-step picture card in class today. Can you try the same card in your session?', { tags: [T('T01')] }),
    m('C005', T('T01'), Y + 'T16:05', 'Yes. I will use it on Thursday.'),
    m('C005', T('T09'), TODAY + 'T09:10', 'No sand play this week. There is a small cut on the right hand. Mother told us at drop-off.', { tags: [T('T01')], important: true }),
    m('C001', T('T04'), TODAY + 'T08:55', 'Grandmother collects today. Ask for the pick-up word before you let him go.', { important: true }),
    m('C019', T('T07'), addDays(TODAY, -6) + 'T14:30', 'A loud drill is working next door until Friday. Please use the quiet room.', { important: true, done: { by: T('T07'), at: addDays(TODAY, -3) + 'T17:00' } }),
    m('C008', pm, Y + 'T11:30', 'The family asked for a morning visit from January. Can you check your times?'),
  ]
  return { rooms, messages: messages.map((x, i) => ({ ...x, id: `M${i + 1}` })) }
}
