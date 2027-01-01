// Domain model. Mirrors supabase/migrations/0001_schema.sql.
// Every centre-owned record carries a centreId.
export interface Centre { id: string; name: string; type: string; address: string; city: string; phone: string; email: string; website: string; logo?: string; languages: string[]; reportFooter: string; status: 'active' | 'setup' }
export type Role = 'admin' | 'manager' | 'therapist' | 'reviewer' | 'parent'
export interface User { id: string; name: string; email: string; role: Role; therapistId?: string; centreIds: string[]; status: 'active' | 'invited' | 'suspended'; lastLogin?: string; job?: string; profile?: Profile }
export interface Profile { photo?: string; about: string; phone: string; languages: string[]; city: string; emergency: { name: string; relation: string; phone: string }; education: { course: string; college: string; year: string }[]; licence?: { body: string; number: string; until: string }; courses: { name: string; by: string; year: string }[]; jobs: { place: string; role: string; from: string; to: string }[]; ages: string[]; years: number; joined?: string; employeeId?: string; /** Proof seen by the office, never by the person themselves. */ checks: Record<string, { by: string; on: string }> }
export interface Therapist { id: string; centreId: string; name: string; email: string; phone: string; employeeId: string; qualifications: string; catIds: string[]; focus: string; years: number; employment: string; joined: string; capacity: number; offDay: number; status: 'active' | 'invited' | 'inactive'; photo?: string }
export interface Guardian { name: string; relation: string; phone: string; email: string }
export interface Development { milestones?: { label: string; months: number; typical: string }[]; communication?: string; sensory?: string; fineMotor?: string; grossMotor?: string; social?: string; adaptive?: string; education?: string; medical?: string; previous?: string }
export interface Child { id: string; centreId: string; name: string; dob: string; gender: string; enrolled: string; status: 'active' | 'on hold' | 'inactive'; catIds: string[]; guardian: Guardian; emergency: { name: string; phone: string }; languages: string; school: string; allergies: string; health: string; dev: Development; consent: { care: boolean; data: boolean; photos: boolean; date?: string; by?: string }; reviewDue: string; photo?: string; /** How much help the child needs, chosen by a person. Empty until someone sets it. */ level?: ChildLevel }
export type Level = 'high' | 'medium' | 'mild'
export interface ChildLevel { v: Level; by: string; at: string; old: { v: Level; by: string; at: string }[] }
export type PartKey = 'strengths' | 'needs' | 'next' | 'likes' | 'family' | 'home' | 'must' | 'contact'
/** One section of the child page that people write. A save keeps the earlier wording in `old`, newest first. */
export interface ProfilePart { id: string; centreId: string; childId: string; part: PartKey; items: string[]; by: string; at: string; old: { items: string[]; by: string; at: string }[] }
export interface Assignment { id: string; centreId: string; childId: string; therapistId: string; catId: string; primary: boolean; since: string; active: boolean; until?: string; /** After hand-over, the last day the earlier therapist can still open the record. */ readUntil?: string; handover?: string }
export interface Category { id: string; centreId: string; name: string; short: string; color: string; desc: string; active: boolean; specialisms: string[]; noteFields: string[] }
export type QType = 'rating' | 'yesno' | 'choice' | 'number' | 'text' | 'file'
export interface Question { id: string; type: QType; text: string; required: boolean; options?: string[] }
export interface Section { id: string; title: string; instructions: string; questions: Question[] }
export interface Template { id: string; centreId: string; title: string; area: string; kind: 'centre' | 'licensed'; version: number; status: 'draft' | 'published' | 'archived'; createdBy: string; updated: string; scoring: 'section totals' | 'none'; sections: Section[]; catIds: string[]; previous?: { version: number; updated: string; sections: Section[] }[]; /** Set when the form has its own pages, built in `src/lib/ot`. */ form?: 'ot' }
export interface Assessment { id: string; centreId: string; childId: string; templateId: string; templateVersion: number; catId: string; therapistId: string; label: string; due: string; date?: string; status: 'pending' | 'in progress' | 'completed'; responses: Record<string, string | number>; notes: Record<string, string>; strengths: string; needs: string; recommendations: string }
export type GoalStatus = 'active' | 'achieved' | 'paused' | 'revised'
export interface Goal { id: string; centreId: string; childId: string; catId: string; therapistId: string; title: string; desc: string; method: 'percent' | 'level'; baseline: number; target: number; reviewWeeks: number; status: GoalStatus; created: string; closed?: string; version: number; history: { date: string; by: string; text: string }[] }
export interface Activity { id: string; name: string; goalId: string; attempts: number | null; success: number | null; level: number | null; obs: string; next: string }
export type SessionStatus = 'scheduled' | 'in progress' | 'completed' | 'missed' | 'cancelled' | 'rescheduled'
export type DocStatus = 'none' | 'draft' | 'submitted' | 'review' | 'amending'
export interface Soap { s: string; o: string; a: string; p: string }
export interface SessionVersion { version: number; at: string; by: string; reason: string; soap: Soap; activities: Activity[]; response: string }
export interface Session { id: string; centreId: string; childId: string; therapistId: string; catId: string; date: string; start: string; dur: number; status: SessionStatus; doc: DocStatus; plan: string[]; soap: Soap; response: string; prompts: string; extra: Record<string, string>; activities: Activity[]; attachments: string[]; reason?: string; /** Set when someone with calendar access chose to double-book. */ overlap?: string; movedTo?: string; submittedAt?: string; version: number; versions: SessionVersion[] }
export type ReportType = 'daily' | 'weekly' | 'monthly' | 'quarterly'
export type ReportStatus = 'draft' | 'submitted' | 'under review' | 'needs revision' | 'approved' | 'finalized'
export interface Report { id: string; centreId: string; childId: string; type: ReportType; start: string; end: string; catIds: string[]; therapistId: string; sections: string[]; narratives: Record<string, string>; status: ReportStatus; version: number; created: string; createdBy: string; reviewedBy?: string; comments: { at: string; by: string; text: string }[]; versions: { version: number; at: string; by: string; doc: Doc }[] }
export type FamilyKind = 1 | 2 | 3
/** What only people can add to a family report. Everything else is read from session, goal and assessment records. */
export interface FamilyReport { id: string; centreId: string; childId: string; kind: FamilyKind; end: string; childVoice: string; familyVoice: string; health: string; home: { title: string; how: string }[]; upcoming: { title: string; why: string; after?: string }[]; used: Record<string, string[]>; kept: Record<string, { date: string; ok: boolean; text: string }>; meeting: string; suggestion: '' | 'Continue' | 'Change the plan' | 'Fewer visits' | 'Take a break' | 'Finish'; checkedBy?: string; checkedOn?: string }
export interface DocFile { id: string; centreId: string; childId: string; name: string; category: string; uploadedBy: string; date: string; version: number; access: 'Admins only' | 'Care team'; size: number; data?: string }
export interface Audit { id: string; centreId: string; at: string; by: string; type: 'login' | 'failed login' | 'record change' | 'document' | 'report' | 'access' | 'consent' | 'export'; text: string; ref?: string }
export interface Permissions { allChildren: boolean; assess: boolean; document: boolean; goals: boolean; contribute: boolean; approve: boolean; analytics: boolean; download: boolean; records: boolean; schedule: boolean; team: boolean; staff: boolean; /** Edit the sections of a child's page. */ childProfile: boolean; /** Correct attendance and share the schedule. Administrators and program managers only. */ lead: boolean }
export interface Settings { id: string; duration: number; workDays: number[]; open: string; close: string; breakAt: string; recurringWeeks: number; cancelHours: number; allowTherapistReschedule: boolean; holidays: { date: string; name: string }[]; levels: string[]; reportSections: string[]; reportHeader: string; signature: string; reportLanguage: string; defaultReport: ReportType; notify: Record<string, { app: boolean; email: boolean; lead: number }> }

export type DayStatus = 'present' | 'late' | 'half day' | 'leave' | 'absent'
/** One working day of one person. A correction keeps the earlier entry in `old`. */
export interface StaffDay { id: string; centreId: string; userId: string; date: string; status: DayStatus; in?: string; out?: string; note?: string; by: string; at: string; old: { status: DayStatus; in?: string; out?: string; note?: string; by: string; at: string }[] }
/** A group chat. A child's chat has no Room: messages carry the child's id as `room`, and the people are whoever may open that child. */
export interface Room { id: string; centreId: string; name: string; all?: boolean; members: string[]; by: string; at: string }
export interface Message { id: string; centreId: string; room: string; childId?: string; by: string; at: string; text: string; tags: string[]; important: boolean; /** Set when someone closes an important message. */ done?: { by: string; at: string } }

// Report documents: one block list drives both the on-screen preview and the PDF.
export type Block =
  | { t: 'kv'; rows: [string, string][] }
  | { t: 'text'; key: string; text: string; source: string }
  | { t: 'table'; head: string[]; rows: string[][]; widths?: number[] }
  | { t: 'bars'; title: string; unit: string; max: number; series: { name: string; color: string }[]; /** Values are shares of 1, and each row says its own total in `show`. */ share?: boolean; rows: { label: string; values: (number | null)[]; show?: string }[] }
  | { t: 'head'; text: string }
  | { t: 'img'; src: string; alt: string }
  | { t: 'list'; items: string[] }
  | { t: 'note'; text: string }
export interface Doc { title: string; subtitle: string; meta: [string, string][]; sections: { key: string; title: string; blocks: Block[] }[]; footer: string; centre: string; ref: string; draft: boolean }

export interface DB { centres: Centre[]; users: User[]; therapists: Therapist[]; children: Child[]; assignments: Assignment[]; categories: Category[]; templates: Template[]; assessments: Assessment[]; goals: Goal[]; sessions: Session[]; reports: Report[]; documents: DocFile[]; familyReports: FamilyReport[]; profileParts: ProfilePart[]; staffDays: StaffDay[]; rooms: Room[]; messages: Message[]; audit: Audit[]; settings: Settings[] }
export type Coll = keyof DB
