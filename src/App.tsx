import { Component, useEffect, useState, type ReactNode } from 'react'
import { useRoute, swap } from './router'
import { useApp, useAuthed, type App as Ctx, type Perm } from './lib/store'
import { Button, Card, Empty, Overlays, Page } from './ui/kit'
import { Shell } from './Shell'
import { Denied } from './common'
import { Activate, Forgot, Login, Onboarding, Reset } from './pages/auth'
import { CalendarPage } from './pages/calendar'
import { CentreOverview, Notifications } from './pages/admin'
import { ChildAttendance, ChildDocuments, ChildEdit, ChildHistory, ChildNew, ChildTeam, Children } from './pages/children'
import { ChildPage, ParentView } from './pages/childpage'
import { PermissionsPage, TherapistNew, TherapistPage, Therapists, Workload } from './pages/therapists'
import { AssessHistory, AssessReport, Assessments, Builder, Library, Result, RunAssessment } from './pages/assess'
import { Home, MyDashboard } from './pages/home'
import { NotesPage, SessionGoals, SessionPage, SessionReview, Sessions } from './pages/sessions'
import { Progress, ProgressDaily, ProgressMonthly, ProgressQuarterly, ProgressWeekly } from './pages/progress'
import { Goals } from './pages/goals'
import { Approval, Exports, ReportHistory, ReportNew, ReportPage, Reports } from './pages/reports'
import { FamilyReports } from './pages/family'
import { ProfileEdit, ProfilePage } from './pages/profile'
import { CentreProfile, NotificationSettings, ReportTemplates, ScreenIndex, Security, Services, SessionSettings } from './pages/settings'
import { AttendancePage } from './pages/attendance'
import { Messages } from './pages/messages'
import { UsersPage } from './pages/logins'
import { Plans, blocked } from './pages/plans'
import { EXPLORE } from './lib/mode'

type R = { el: (p: string[]) => ReactNode; who?: 'owner' | 'admin' | 'therapist'; need?: Perm }
const PUBLIC: Record<string, (p: string[]) => ReactNode> = { login: () => <Login />, 'forgot-password': () => <Forgot />, activate: p => <Activate id={p[0]} /> }
const ROUTES: Record<string, R> = {
  onboarding: { who: 'owner', el: () => <Onboarding /> },
  dashboard: { who: 'admin', el: () => <Home /> }, 'centre-overview': { who: 'admin', need: 'analytics', el: () => <CentreOverview /> }, calendar: { who: 'admin', need: 'schedule', el: p => <CalendarPage key={p.join()} view={p[0]} day={p.slice(1).join('-')} /> }, notifications: { el: () => <Notifications /> }, messages: { el: p => <Messages id={p[0]} /> }, attendance: { el: p => <AttendancePage tab={p[0]} /> },
  children: { who: 'admin', need: 'allChildren', el: p => <Children key={p[0]} cat={p[0]} /> }, 'child-new': { who: 'admin', need: 'team', el: () => <ChildNew /> }, child: { el: p => <ChildPage id={p[0]} tab={p[1]} /> }, 'child-edit': { who: 'admin', need: 'team', el: p => <ChildEdit key={p[0]} id={p[0]} /> }, 'child-history': { need: 'records', el: p => <ChildHistory id={p[0]} /> }, 'child-team': { el: p => <ChildTeam id={p[0]} /> }, 'child-attendance': { el: p => <ChildAttendance id={p[0]} /> }, 'child-documents': { need: 'records', el: p => <ChildDocuments id={p[0]} /> },
  therapists: { who: 'admin', el: () => <Therapists /> }, 'therapist-new': { who: 'admin', need: 'staff', el: () => <TherapistNew /> }, therapist: { who: 'admin', el: p => <TherapistPage id={p[0]} tab={p[1]} /> }, workload: { who: 'admin', need: 'schedule', el: () => <Workload /> }, permissions: { who: 'admin', need: 'team', el: p => <PermissionsPage id={p[0]} /> },
  assessments: { need: 'records', el: p => <Assessments mode={p[0]} child={p[1]} /> }, 'assessment-library': { need: 'records', el: () => <Library /> }, 'assessment-builder': { need: 'records', el: p => <Builder key={p[0]} id={p[0]} /> }, 'assessment-run': { need: 'records', el: p => <RunAssessment key={p[0]} id={p[0]} /> }, 'assessment-result': { need: 'records', el: p => <Result id={p[0]} /> }, 'assessment-history': { need: 'records', el: p => <AssessHistory key={p.join()} id={p[0]} tpl={p[1]} /> }, 'assessment-report': { need: 'records', el: p => <AssessReport id={p[0]} /> },
  'my-dashboard': { who: 'therapist', el: () => <MyDashboard /> }, 'my-children': { who: 'therapist', el: () => <Children mine /> }, 'my-schedule': { who: 'therapist', el: p => <CalendarPage key={p.join()} mine view={p[0]} day={p.slice(1).join('-')} /> }, sessions: { need: 'records', el: p => <Sessions key={p[0]} filter={p[0]} /> }, session: { el: p => <SessionPage key={p[0]} id={p[0]} /> }, 'session-notes': { el: p => <NotesPage key={p[0]} id={p[0]} /> }, 'session-goals': { el: p => <SessionGoals key={p[0]} id={p[0]} /> }, 'session-review': { el: p => <SessionReview key={p[0]} id={p[0]} /> },
  progress: { need: 'records', el: p => <Progress id={p[0]} /> }, 'progress-daily': { need: 'records', el: p => <ProgressDaily id={p[0]} /> }, 'progress-weekly': { need: 'records', el: p => <ProgressWeekly id={p[0]} /> }, 'progress-monthly': { need: 'records', el: p => <ProgressMonthly id={p[0]} /> }, 'progress-quarterly': { need: 'records', el: p => <ProgressQuarterly id={p[0]} /> }, goals: { need: 'records', el: p => <Goals param={p[0]} /> },
  reports: { need: 'records', el: () => <Reports /> }, 'report-new': { need: 'records', el: p => <ReportNew key={p.join()} child={p[0]} type={p[1]} /> }, report: { need: 'records', el: p => <ReportPage key={p[0]} id={p[0]} /> }, 'report-approval': { need: 'records', el: p => <Approval id={p[0]} /> }, 'report-history': { need: 'records', el: p => <ReportHistory key={p[0]} status={p[0]} /> }, exports: { need: 'records', el: () => <Exports /> }, 'family-report': { need: 'records', el: p => <FamilyReports key={p.join()} child={p[0]} kind={p[1]} end={p.slice(2).join('-')} /> },
  'centre-profile': { who: 'owner', el: () => <CentreProfile /> }, services: { who: 'owner', el: () => <Services /> }, 'session-settings': { who: 'owner', el: () => <SessionSettings /> }, users: { who: 'admin', need: 'staff', el: () => <UsersPage /> }, 'report-templates': { who: 'owner', el: () => <ReportTemplates /> }, 'notification-settings': { who: 'owner', el: () => <NotificationSettings /> }, security: { who: 'owner', el: () => <Security /> },
  'reset-password': { el: () => <Reset /> }, account: { el: () => <ProfilePage /> }, profile: { el: p => <ProfilePage id={p[0]} /> }, 'profile-edit': { el: p => <ProfileEdit key={p[0]} id={p[0]} /> }, screens: { who: 'owner', el: () => <ScreenIndex /> },
}
/** One failing page must not take the whole app down. */
class Guard extends Component<{ children: ReactNode }, { err: boolean }> { state = { err: false }; static getDerivedStateFromError() { return { err: true } } componentDidCatch(e: unknown) { console.error(e) } render() { return this.state.err ? <Page title="Something went wrong"><Card><Empty title="This page could not be shown" text="Your saved records are not affected." action={<Button v="primary" onClick={() => { this.setState({ err: false }); swap('home') }}>Go to my dashboard</Button>} /></Card></Page> : this.props.children } }
/** In the no-login version, adding a child, a therapist or a centre leads to the plans. */
const ADDS: Record<string, 'child' | 'therapist' | 'centre'> = { 'child-new': 'child', 'therapist-new': 'therapist', onboarding: 'centre' }
const planned = (name: string, p: string[], a: Ctx) => !EXPLORE ? null : name === 'plans' ? <Plans why={p[0]} /> : null
/** Decided once, on arrival, so the page that says “added” is not replaced when the last free place is used. */
function Gate({ kind, children }: { kind: 'child' | 'therapist' | 'centre'; children: ReactNode }) { const app = useApp(), [shut] = useState(() => !!blocked(app, kind) && !(kind === 'child' && app.drafts.aiChild && app.drafts.child)); return shut ? <Plans why={kind} /> : children }
const home = (a: Ctx) => a.isAdmin ? 'dashboard' : 'my-dashboard'
const refused = (r: R, a: Ctx) => r.who === 'owner' && !a.owner ? 'Only an administrator can open this page.' : r.who === 'admin' && !a.isAdmin ? 'This page is for the centre office.' : r.who === 'therapist' && a.isAdmin ? 'This page belongs to therapists. It shows only their own children.' : r.need && !a.can(r.need) ? 'Your login does not include this. Ask your administrator if you need it.' : ''
function Inside() {
  const app = useApp(), { name, params, hash } = useRoute(), r = ROUTES[name]
  useEffect(() => { if (!name || name === 'home' || EXPLORE && (name in PUBLIC || name === 'reset-password')) swap(home(app)) }, [name, app])
  const el = !name || name === 'home' ? null : planned(name, params, app) ?? (!r ? <Page title="Page not found"><Card><Empty title="This link does not lead anywhere" action={<Button v="primary" to="home">Go to my dashboard</Button>} /></Card></Page> : refused(r, app) ? <Denied text={refused(r, app)} /> : !app.can('records') && /^session-(notes|goals|review)$/.test(name) ? <SessionPage key={params[0]} id={params[0]} /> : EXPLORE && ADDS[name] ? <Gate key={name + app.centreId} kind={ADDS[name]}>{r.el(params)}</Gate> : r.el(params))
  if (app.mustChange || name === 'reset-password' && !EXPLORE) return <Reset />
  // A parent may be looking at this one, so it has no menu, search or notifications.
  if (name === 'parent-view') return <ParentView key={params[0]} id={params[0]} />
  return <Shell><Guard key={hash + app.user.id + app.centreId}><div key={name}>{el}</div></Guard></Shell>
}
export function App() { const uid = useAuthed(), { name, params } = useRoute(), pub = !EXPLORE && PUBLIC[name]; return <>{pub ? pub(params) : uid ? <Inside key={uid} /> : <Login />}<Overlays /></> }
