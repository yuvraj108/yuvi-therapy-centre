# YUVi therapy centre

**Version 2, explore without a login: https://yuvraj108.github.io/yuvi-therapy-centre/v2/**

**Version 2, with logins: https://yuvraj108.github.io/yuvi-therapy-centre/v2/login/** (all people are made up)

Earlier versions are kept as they were: version 1 [explore](https://yuvraj108.github.io/yuvi-therapy-centre/v1/) and [with logins](https://yuvraj108.github.io/yuvi-therapy-centre/v1/login/), and the one before it [with logins](https://yuvraj108.github.io/yuvi-therapy-centre/) and [explore](https://yuvraj108.github.io/yuvi-therapy-centre/explore/).

A clickable prototype of a therapy centre management system: 57 screens, sample data for 46 children and 10 therapists.

```bash
npm install
npm run dev
```

Every sample person has their own email and password. The passwords are in `demo-logins.json`, which is not committed; the code holds only salted hashes (`src/lib/creds.ts`). An administrator creates more logins under **Logins & roles**. A list of every screen is under **Settings, Security and audit**, for administrators only.

Everyone has a **My profile** page: study, licence, work history, contact and emergency contact. Whoever manages staff logins can edit a profile and tick the safety checks. A senior therapist is named by their therapy, such as senior speech therapist. `src/ui/visual.tsx` holds the progress pictures; they use session records only and never score a therapist.

Migration `0006_staff_profiles.sql` keeps the private part of a profile in its own table, readable only by that person and whoever manages their login.

Submitting session notes makes a draft daily report. Therapists submit their drafts together once a week in Report history (`src/pages/week.tsx`).

A child has one page (`src/pages/childpage.tsx`). The menu jumps between sections, each section is edited on its own, and earlier wording is kept. `Show to parents` opens a separate view without staff notes, contacts or other children. Migration `0007_child_page.sql` holds the access rules: only an administrator, or a therapist who works with the child now, can edit.

Each fact has one home; other pages link to it. `npm run test:repeat` opens the pages and fails when a heading or a record appears twice.

## Filters, messages, attendance, calendar and AI support

- **Filters**: every main list has the same filter bar (`FilterBar` in `src/ui/kit.tsx`). A child can have a support level: mild, medium or high. A person sets it, earlier levels are kept, it is not a diagnosis, and the parent view and front desk do not show it.
- **Messages** (`src/pages/messages.tsx`): one chat for each child, open to the people who may open that child, and groups. `@` tags a colleague. An important message puts an icon beside the child's name until someone presses Done.
- **Attendance** (`src/pages/attendance.tsx`): everyone sees their own, therapists see their children's, parents see their child's in the parent view. Only an administrator or the program manager can change it, and the earlier entry is kept.
- **Calendar** (`src/pages/calendar.tsx`): day, day by therapist, week, month and year in one dropdown. Administrators and the program manager can share it as a picture, PDF or text. Initials are used unless they choose full names.
- **AI support** (`src/assist.tsx`, `src/lib/assist.ts`): a button on every page. It is a set of written rules that run in the browser, not an AI service, so no record leaves the page. It answers from the records the login may open and prepares drafts. It never saves, deletes, approves, diagnoses or gives consent.

- **Dashboards** (`src/pages/home.tsx`, `src/pages/admin.tsx`): one for each kind of work. Front desk sees visits and families to call, with no therapy content. HR sees staff, licences and checks, with no children. Shared pieces are in `src/ui/dash.tsx`.
- **Therapist marks** (`src/peers.tsx`): a child who sees more than one therapist shows each of them in their therapy colour. The small box that opens is for reading only.
- **Goals and progress** are one menu entry. "Look at" switches between the summary, all goals and one child.
- **Pictures** (`src/lib/faces.ts`, `src/ui/picture.tsx`): everyone starts with a temporary drawing. People change their own picture on My profile. The drawings show nobody real. They are made by `scripts/faces.cjs` from [Open Peeps](https://www.openpeeps.com/) by Pablo Stanley (CC0 1.0) with DiceBear (MIT).

Migration `0008_levels_attendance_chat.sql` holds the same rules for the database.

## Occupational therapy assessment

Every occupational therapist starts the same form: five pages, twelve sections (`src/pages/ot.tsx`). `src/lib/ot/form.ts` is the one list of questions; the form, the results, the report and the PDF all read it. The older sensory and fine motor forms are archived: finished results still open, new ones cannot be started.

- The child's details come from the record. Answers save as you type. Only consent, complaints, strengths, the safety check, a short-term goal, home advice and the signature are required.
- Results are counts and points, never percentages or standard scores. Blank and N/A rows are left out.
- The family copy of the report leaves out the safety check, staff notes and the family tree.
- **Sensory Profile 2** (Pearson) and **M-CHAT-R/F** (Robins, Fein and Barton) are record-only: totals or a score, no questions. Putting the questions in software needs the owners' licence.

Migration `0009_ot_assessment.sql` adds the form marker and stops new assessments on forms that are not published. `npm run test:ot` fills in and submits the whole form.

## Explore version and plans

`docs/v2/index.html` is the same app with one meta tag. It opens on the sample centre, and **View as** switches between roles. Adding a child, a therapist, a login or a centre opens the plans (`src/pages/plans.tsx`, limits in `src/lib/mode.ts`). **Start free** makes an empty centre in this browser with room for 3 children and 3 therapists.

No payment is connected. The limits run in the browser, so they show the behaviour only; a live system must check them on the server.

## Sensory assessment (separate tool)

`sensory/` is its own page, not part of YUVi: `docs/sensory/index.html`. It shares only the look (`src/ui`) and the drawing code. A therapist adds a child, a parent answers 45 questions here or through a link on their own phone, and the page draws four patterns and nine areas and saves a PDF.

- Records stay in the browser, or in the person's private storage when the page runs on claude.ai. Nothing is sent to a server. A parent link and its reply carry their data after `#`, which browsers do not send to the website.
- The questions were written for this tool. They are not tested, have no norms and give no diagnosis. An occupational therapist should review them before use.
- The published Child Sensory Profile 2 is Pearson's copyright. Do not add its questions or score table without a licence.

Check it with `npm run test:sensory`.

## What is real and what is simulated

| Part | State |
|---|---|
| Screens, forms, workflows, calculations | Working, on sample data |
| PDF, Excel, CSV, zip files | Working, created in the browser. A live system should create PDFs on the server |
| Saved changes | Kept in this browser only. **Reset sample data** in the account menu restores the sample |
| Sign-in and permissions | Simulated. They show the behaviour and give no protection |
| Email, invitations, secure share links | Simulated. Nothing is sent and no link is created |
| Supabase | Schema and access rules are written and tested, but the app is not connected to a project |
| AI support | Written rules in the browser, in English. No AI service is connected |
| Messages | Kept in this browser. Two people on two devices do not see each other's messages until a server is connected |
| Share schedule | The picture, PDF and text are real. WhatsApp and email open with the text; the person pastes or attaches the picture |
| Parent access | A parent view that staff open. Parents have no login |

The app runs on a fixed demo day, 16 December 2026, so the sample schedule always makes sense. Do not enter real children's information.

## Family reports

**Reports > Family reports** makes three picture-led reports for parents: 1-month progress, 2-month goals achieved and 3-month assessment. `src/lib/family/pages.ts` lays each page out once; the same drawing steps become animated pages on screen and a still, vector PDF. Figures come only from saved records.

```bash
npm run samples        # writes the three example PDFs to samples/
npm run test:family    # lays out every child's reports and checks nothing runs off the page
```

The report text is English only. The font covers Latin letters, so Hindi and Marathi need another font and text shaping. Parents have not tested the pictures yet.

## Publish

`npm run publish:demo` builds the whole app into one file, `docs/v2/login/index.html`, and the explore version, `docs/v2/index.html`. It does not touch `docs/v1`, the earlier version in `docs/index.html` and `docs/explore`, or the sensory tool in `docs/sensory`. Commit and push it, and the workflow in `.github/workflows` puts it on GitHub Pages.

## Tests

`test:e2e` and `test:screens` sign in, so they need your own copy of `demo-logins.json`.

```bash
npm run typecheck
npm run test:data      # sample data and report arithmetic
npm run test:rls       # database access rules, in an in-memory Postgres
npm run build && npx vite preview --port 4173 &
npm run test:e2e       # connected workflows
npm run test:screens   # every screen at three widths (EXPLORE=1 for the explore version)
npm run test:repeat    # nothing appears twice on a page
npm run test:team      # filters, levels, messages, attendance, calendar sharing, AI support (port 4174)
npm run test:ux        # the UX and accessibility review: menus, focus, field errors, phone layout, notices
```

## Code

- `src/lib`: data types, sample data, store, calculations (`logic.ts`) and file exports
- `src/ui`: design system and charts
- `src/pages`: screens by module; `src/App.tsx` maps links to screens
- `src/team.tsx`: moving, sharing and removing children; `src/pages/logins.tsx`: creating and turning off logins
- `supabase/migrations`: tables, row level security, audit triggers, private storage

## Going live

1. Create a Supabase project in a region that suits your data obligations and apply the migrations.
2. Replace the actions in `src/lib/store.ts` with Supabase queries and sign-in. The screens read only from the store.
3. A new login needs a server function that calls Supabase Auth with the service key, then adds the `centre_members` row. Bookings use `book_session` and `edit_booking`, and hand-overs use `move_child`, so logins without the `records` switch never read the notes.
4. Move invitations, centre creation, PDF creation and signed download links (short expiry) to server functions. The service key stays there.
5. Turn on backups, sign-in alerts and multi-factor sign-in for administrators.
6. Have a lawyer review consent wording and retention against India's Digital Personal Data Protection Act, 2023, which has specific rules for children's data, and commission a security test before entering real records.
