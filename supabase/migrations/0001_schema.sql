-- YUVi schema. Every centre-owned row carries centre_id, and composite keys stop a row
-- from pointing at a child, therapist or goal in another centre.
create type member_role as enum ('admin', 'therapist', 'reviewer', 'parent');
create type session_status as enum ('scheduled', 'in progress', 'completed', 'missed', 'cancelled', 'rescheduled');
create type doc_status as enum ('none', 'draft', 'submitted', 'review', 'amending');
create type report_type as enum ('daily', 'weekly', 'monthly', 'quarterly');
create type report_status as enum ('draft', 'submitted', 'under review', 'needs revision', 'approved', 'finalized');

create table centres (
  id uuid primary key default gen_random_uuid(), name text not null check (length(trim(name)) > 0), type text, address text, city text,
  phone text, email text, website text, logo_path text, languages text[] not null default '{English}', report_footer text,
  settings jsonb not null default '{}', created_at timestamptz not null default now()
);
-- One row per signed-in person. Passwords live only in Supabase Auth.
create table users (id uuid primary key references auth.users on delete cascade, full_name text not null, created_at timestamptz not null default now());
create table centre_members (
  centre_id uuid not null references centres on delete cascade, user_id uuid not null references users on delete cascade, role member_role not null,
  status text not null default 'active' check (status in ('active', 'invited', 'suspended')),
  -- Per-person switches from the permissions screen. Missing keys mean "off".
  permissions jsonb not null default '{"assess":true,"document":true,"goals":true,"contribute":true,"analytics":true,"download":true}',
  primary key (centre_id, user_id)
);
create table therapy_categories (id uuid primary key default gen_random_uuid(), centre_id uuid not null references centres on delete cascade, name text not null, color text, description text, note_fields text[] not null default '{}', active boolean not null default true, unique (centre_id, id), unique (centre_id, name));
create table therapists (id uuid primary key default gen_random_uuid(), centre_id uuid not null references centres on delete cascade, user_id uuid references users, full_name text not null, employee_id text not null, qualifications text, phone text, capacity int not null default 18 check (capacity > 0), off_day int check (off_day between 0 and 6), status text not null default 'active', joined_on date, unique (centre_id, id), unique (centre_id, employee_id), unique (centre_id, user_id));
create table children (
  id uuid primary key default gen_random_uuid(), centre_id uuid not null references centres on delete cascade, code text not null, full_name text not null check (length(trim(full_name)) > 0), dob date not null check (dob <= current_date), gender text,
  enrolled_on date not null default current_date, status text not null default 'active' check (status in ('active', 'on hold', 'inactive')), languages text, school text, allergies text, health text, development jsonb not null default '{}', review_due date,
  created_at timestamptz not null default now(), unique (centre_id, id), unique (centre_id, code)
);
create table guardians (id uuid primary key default gen_random_uuid(), centre_id uuid not null, child_id uuid not null, user_id uuid references users, full_name text not null, relation text not null, phone text, email text, is_emergency boolean not null default false, foreign key (centre_id, child_id) references children (centre_id, id) on delete cascade);
create table consents (id uuid primary key default gen_random_uuid(), centre_id uuid not null, child_id uuid not null, kind text not null check (kind in ('care', 'data', 'photos')), given boolean not null, given_by text not null, recorded_at timestamptz not null default now(), foreign key (centre_id, child_id) references children (centre_id, id) on delete cascade);
create table therapist_assignments (id uuid primary key default gen_random_uuid(), centre_id uuid not null, child_id uuid not null, therapist_id uuid not null, category_id uuid not null, is_primary boolean not null default false, active boolean not null default true, since date not null default current_date, until date,
  foreign key (centre_id, child_id) references children (centre_id, id) on delete cascade, foreign key (centre_id, therapist_id) references therapists (centre_id, id), foreign key (centre_id, category_id) references therapy_categories (centre_id, id));
create unique index one_primary_per_child on therapist_assignments (child_id) where is_primary and active;
create index on therapist_assignments (therapist_id, child_id) where active;

create table assessment_templates (id uuid primary key default gen_random_uuid(), centre_id uuid not null references centres on delete cascade, title text not null, area text, kind text not null check (kind in ('centre', 'licensed')), version int not null default 1, status text not null default 'draft' check (status in ('draft', 'published', 'archived')), scoring text not null default 'none', sections jsonb not null default '[]', supersedes uuid references assessment_templates, unique (centre_id, id));
create table assessments (id uuid primary key default gen_random_uuid(), centre_id uuid not null, child_id uuid not null, template_id uuid not null, therapist_id uuid not null, label text not null, due_on date, completed_on date, status text not null default 'pending' check (status in ('pending', 'in progress', 'completed')), strengths text, needs text, recommendations text,
  unique (centre_id, id), foreign key (centre_id, child_id) references children (centre_id, id) on delete cascade, foreign key (centre_id, template_id) references assessment_templates (centre_id, id), foreign key (centre_id, therapist_id) references therapists (centre_id, id));
create table assessment_responses (centre_id uuid not null, assessment_id uuid not null, question_id text not null, value jsonb, note text, primary key (assessment_id, question_id), foreign key (centre_id, assessment_id) references assessments (centre_id, id) on delete cascade);

create table therapy_goals (id uuid primary key default gen_random_uuid(), centre_id uuid not null, child_id uuid not null, category_id uuid not null, therapist_id uuid not null, title text not null, description text not null, method text not null check (method in ('percent', 'level')), baseline numeric not null, target numeric not null, review_weeks int not null default 12, status text not null default 'active' check (status in ('active', 'achieved', 'paused', 'revised')), version int not null default 1, supersedes uuid references therapy_goals, created_on date not null default current_date, closed_on date,
  check (target > baseline), unique (centre_id, id), foreign key (centre_id, child_id) references children (centre_id, id) on delete cascade, foreign key (centre_id, category_id) references therapy_categories (centre_id, id), foreign key (centre_id, therapist_id) references therapists (centre_id, id));
create table daily_sessions (id uuid primary key default gen_random_uuid(), centre_id uuid not null, child_id uuid not null, therapist_id uuid not null, category_id uuid not null, session_date date not null, start_time time not null, minutes int not null default 45 check (minutes between 5 and 240), status session_status not null default 'scheduled', doc doc_status not null default 'none',
  subjective text not null default '', objective text not null default '', assessment text not null default '', plan text not null default '', response text, prompts text, extra jsonb not null default '{}', reason text, moved_to uuid references daily_sessions, version int not null default 1, submitted_at timestamptz,
  unique (centre_id, id), foreign key (centre_id, child_id) references children (centre_id, id) on delete cascade, foreign key (centre_id, therapist_id) references therapists (centre_id, id), foreign key (centre_id, category_id) references therapy_categories (centre_id, id),
  constraint submitted_is_complete check (doc not in ('submitted', 'review') or (status = 'completed' and subjective <> '' and objective <> '' and assessment <> '' and plan <> '')));
create index on daily_sessions (centre_id, session_date); create index on daily_sessions (child_id, session_date); create index on daily_sessions (therapist_id, session_date);
create table session_activities (id uuid primary key default gen_random_uuid(), centre_id uuid not null, session_id uuid not null, goal_id uuid not null, name text not null, attempts int check (attempts >= 0), successes int check (successes >= 0), level int check (level between 0 and 10), observation text, next_step text, check (successes is null or successes <= attempts), foreign key (centre_id, session_id) references daily_sessions (centre_id, id) on delete cascade, foreign key (centre_id, goal_id) references therapy_goals (centre_id, id));
create index on session_activities (session_id); create index on session_activities (goal_id);
-- Append-only: goal reviews and the earlier versions of submitted sessions.
create table progress_updates (id bigint generated always as identity primary key, centre_id uuid not null, child_id uuid not null, goal_id uuid, note text not null, author uuid default auth.uid(), created_at timestamptz not null default now(), foreign key (centre_id, child_id) references children (centre_id, id) on delete cascade, foreign key (centre_id, goal_id) references therapy_goals (centre_id, id));
create table session_versions (session_id uuid not null, centre_id uuid not null, version int not null, snapshot jsonb not null, activities jsonb not null, reason text, saved_at timestamptz not null default now(), saved_by uuid default auth.uid(), primary key (session_id, version), foreign key (centre_id, session_id) references daily_sessions (centre_id, id) on delete cascade);

create table reports (id uuid primary key default gen_random_uuid(), centre_id uuid not null, child_id uuid not null, therapist_id uuid not null, type report_type not null, start_on date not null, end_on date not null check (end_on >= start_on), sections text[] not null default '{}', narratives jsonb not null default '{}', status report_status not null default 'draft', version int not null default 1, created_by uuid default auth.uid() references users, reviewed_by uuid references users, created_at timestamptz not null default now(), unique (centre_id, id), foreign key (centre_id, child_id) references children (centre_id, id) on delete cascade, foreign key (centre_id, therapist_id) references therapists (centre_id, id));
create table report_versions (report_id uuid not null, centre_id uuid not null, version int not null, document jsonb not null, pdf_path text, finalized_by uuid default auth.uid(), finalized_at timestamptz not null default now(), primary key (report_id, version), foreign key (centre_id, report_id) references reports (centre_id, id) on delete cascade);
create table report_comments (id bigint generated always as identity primary key, centre_id uuid not null, report_id uuid not null, author uuid not null default auth.uid() references users, body text not null, created_at timestamptz not null default now(), foreign key (centre_id, report_id) references reports (centre_id, id) on delete cascade);
-- storage_path is always '<centre_id>/<child_id>/<file>' in the private bucket. Never store a URL.
create table documents (id uuid primary key default gen_random_uuid(), centre_id uuid not null, child_id uuid not null, name text not null, category text not null, storage_path text not null unique, version int not null default 1, admins_only boolean not null default false, uploaded_by uuid default auth.uid() references users, created_at timestamptz not null default now(), check (storage_path like centre_id || '/' || child_id || '/%'), foreign key (centre_id, child_id) references children (centre_id, id) on delete cascade);
create table notifications (id bigint generated always as identity primary key, centre_id uuid not null references centres on delete cascade, user_id uuid not null references users on delete cascade, kind text not null, body text not null, link text, read_at timestamptz, created_at timestamptz not null default now());
create table audit_logs (id bigint generated always as identity primary key, centre_id uuid, actor uuid, action text not null, entity text not null, entity_id text, at timestamptz not null default now());
create index on audit_logs (centre_id, at desc);

-- Summaries are views, so they can never drift from the session records they come from.
-- security_invoker makes the reader's own row policies apply.
create view weekly_summaries with (security_invoker = true) as
  select centre_id, child_id, date_trunc('week', session_date)::date as week_start, count(*) as planned,
    count(*) filter (where status = 'completed') as completed, count(*) filter (where status = 'missed') as missed,
    count(*) filter (where status = 'completed' and doc not in ('submitted', 'review')) as not_documented,
    count(*) filter (where status = 'scheduled' and session_date < current_date) as outcome_unknown, array_agg(id) as session_ids
  from daily_sessions where session_date <= current_date group by 1, 2, 3;
create view monthly_summaries with (security_invoker = true) as
  select centre_id, child_id, date_trunc('month', session_date)::date as month_start, count(*) as planned,
    count(*) filter (where status = 'completed') as completed, count(*) filter (where status = 'missed') as missed,
    count(*) filter (where status = 'completed' and doc not in ('submitted', 'review')) as not_documented,
    count(*) filter (where status = 'scheduled' and session_date < current_date) as outcome_unknown, array_agg(id) as session_ids
  from daily_sessions where session_date <= current_date group by 1, 2, 3;
create view quarterly_reports with (security_invoker = true) as select * from reports where type = 'quarterly';
