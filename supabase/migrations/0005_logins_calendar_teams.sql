-- Office logins, admin calendar powers and moving children between therapists.
-- A manager starts with nothing. Each switch in centre_members.permissions turns one thing on:
--   records (read therapy content), schedule (every calendar), team (care teams), staff (therapist logins), approve, contribute, allChildren.
alter table daily_sessions add column overlap_reason text;
alter table therapist_assignments add column read_until date, add column handover text;

-- Therapists always read the records of children they can see. Managers need the "records" switch.
create or replace function is_staff(c uuid) returns boolean language sql stable security definer set search_path = public as $$ select coalesce(my_role(c) in ('admin', 'manager', 'therapist', 'reviewer'), false) $$;
create or replace function has_perm(c uuid, p text) returns boolean language sql stable security definer set search_path = public as
  $$ select coalesce((select role = 'admin' or (role in ('therapist', 'reviewer') and p = 'records') or (role in ('manager', 'therapist', 'reviewer') and not (role <> 'manager' and p in ('schedule', 'team', 'staff')) and coalesce((permissions ->> p)::boolean, false)) from centre_members where centre_id = c and user_id = auth.uid() and status = 'active'), false) $$;
-- Name, contacts and bookings.
create function can_list_child(c uuid, k uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select is_admin(c) or (is_staff(c) and (has_perm(c, 'allChildren') or exists (select 1 from therapist_assignments a where a.centre_id = c and a.child_id = k and (a.active or a.read_until >= current_date) and a.therapist_id = my_therapist(c)))) $$;
-- Therapy content. Every existing policy on notes, goals, assessments, reports and files uses this one, so they tighten together.
create or replace function can_see_child(c uuid, k uuid) returns boolean language sql stable security definer set search_path = public as $$ select has_perm(c, 'records') and can_list_child(c, k) $$;

-- children also holds health and development, so a login without "records" uses child_directory instead of the table.
create view child_directory with (security_barrier) as select id, centre_id, code, full_name, dob, status, allergies from children where can_list_child(centre_id, id);
create view calendar with (security_barrier) as select id, centre_id, child_id, therapist_id, category_id, session_date, start_time, minutes, status, overlap_reason, moved_to from daily_sessions where can_list_child(centre_id, child_id);
revoke all on child_directory, calendar from anon, authenticated;
grant select on child_directory, calendar to authenticated;
drop policy read on guardians; create policy read on guardians for select to authenticated using (can_list_child(centre_id, child_id));
drop policy read on therapist_assignments; create policy read on therapist_assignments for select to authenticated using (can_list_child(centre_id, child_id));
create policy team_children on children for all to authenticated using (has_perm(centre_id, 'team') and has_perm(centre_id, 'records')) with check (has_perm(centre_id, 'team') and has_perm(centre_id, 'records'));
create policy team_guardians on guardians for all to authenticated using (has_perm(centre_id, 'team')) with check (has_perm(centre_id, 'team'));
create policy team_consents on consents for insert to authenticated with check (has_perm(centre_id, 'team'));
create policy team on therapist_assignments for all to authenticated using (has_perm(centre_id, 'team')) with check (has_perm(centre_id, 'team'));

-- Staff logins. A manager can manage therapists, never administrators, other managers or themselves, and cannot hand out office powers.
create policy staff on centre_members for all to authenticated
  using (has_perm(centre_id, 'staff') and role in ('therapist', 'reviewer') and user_id <> auth.uid())
  with check (has_perm(centre_id, 'staff') and role in ('therapist', 'reviewer') and user_id <> auth.uid() and not (permissions ?| array['schedule', 'team', 'staff']));
create policy staff on therapists for all to authenticated using (has_perm(centre_id, 'staff')) with check (has_perm(centre_id, 'staff'));

-- Calendar. Changes go through functions, so a front-desk login never touches the table that holds the notes.
create function clashes(p_child uuid, p_therapist uuid, p_date date, p_start time, p_minutes int, p_skip uuid default null) returns setof uuid language sql stable security definer set search_path = public as
  $$ select s.id from daily_sessions s where s.session_date = p_date and s.status in ('scheduled', 'in progress', 'completed') and s.id is distinct from p_skip and (s.child_id = p_child or s.therapist_id = p_therapist)
     and s.start_time < p_start + make_interval(mins => p_minutes) and p_start < s.start_time + make_interval(mins => s.minutes) $$;
create function guard_overlap() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status <> 'scheduled' then return new; end if;
  if tg_op = 'UPDATE' and (new.child_id, new.therapist_id, new.session_date, new.start_time, new.minutes, new.status, new.overlap_reason) is not distinct from (old.child_id, old.therapist_id, old.session_date, old.start_time, old.minutes, old.status, old.overlap_reason) then return new; end if;
  perform pg_advisory_xact_lock(hashtext(new.centre_id::text || new.session_date::text));
  if exists (select 1 from clashes(new.child_id, new.therapist_id, new.session_date, new.start_time, new.minutes, new.id)) then
    if not has_perm(new.centre_id, 'schedule') then raise exception 'This time is taken'; end if;
    if coalesce(trim(new.overlap_reason), '') = '' then raise exception 'Give a reason for the overlap'; end if;
  end if;
  return new;
end $$;
create trigger overlap before insert or update on daily_sessions for each row execute function guard_overlap();
create function book_session(p_centre uuid, p_child uuid, p_therapist uuid, p_category uuid, p_date date, p_start time, p_minutes int default 45, p_overlap text default null) returns uuid language plpgsql security definer set search_path = public as $$
declare made uuid;
begin
  if not has_perm(p_centre, 'schedule') then raise exception 'You cannot manage the calendar'; end if;
  if not exists (select 1 from therapist_assignments a where a.child_id = p_child and a.therapist_id = p_therapist and (a.active or a.read_until >= p_date)) then raise exception 'Add the therapist to the care team first'; end if;
  insert into daily_sessions (centre_id, child_id, therapist_id, category_id, session_date, start_time, minutes, overlap_reason) values (p_centre, p_child, p_therapist, p_category, p_date, p_start, p_minutes, p_overlap) returning id into made;
  return made;
end $$;
create function edit_booking(p_session uuid, p_therapist uuid, p_date date, p_start time, p_minutes int, p_status session_status, p_reason text default null, p_overlap text default null) returns void language plpgsql security definer set search_path = public as $$
declare s daily_sessions;
begin
  select * into s from daily_sessions where id = p_session for update;
  if s.id is null or not has_perm(s.centre_id, 'schedule') then raise exception 'You cannot change this session'; end if;
  if s.doc <> 'none' and p_therapist <> s.therapist_id then raise exception 'This therapist wrote the notes, so they stay on the session'; end if;
  if s.status <> 'scheduled' and coalesce(trim(p_reason), '') = '' then raise exception 'Say why this record is changing'; end if;
  perform set_config('yuvi.calendar', '1', true);
  update daily_sessions set therapist_id = p_therapist, session_date = p_date, start_time = p_start, minutes = p_minutes, status = p_status, reason = p_reason, overlap_reason = p_overlap where id = p_session;
  perform set_config('yuvi.calendar', '', true);
end $$;

-- Same guard as before, with one addition: a calendar correction may change time, date and length of a documented session, never its words.
create or replace function guard_session() returns trigger language plpgsql security definer set search_path = public as $$
declare desk boolean := has_perm(old.centre_id, 'schedule') and coalesce(current_setting('yuvi.calendar', true), '') = '1';
  words text[] := array['subjective', 'objective', 'assessment', 'plan', 'response', 'prompts', 'extra', 'version', 'submitted_at', 'doc', 'child_id', 'therapist_id', 'centre_id', 'category_id'];
begin
  if (new.centre_id, new.child_id) is distinct from (old.centre_id, old.child_id) and not is_admin(old.centre_id) then raise exception 'Only an administrator can move a session to another child'; end if;
  if new.therapist_id is distinct from old.therapist_id and not (is_admin(old.centre_id) or has_perm(old.centre_id, 'schedule') or has_perm(old.centre_id, 'team')) then raise exception 'You cannot move a session to another therapist'; end if;
  if old.doc <> 'none' and new.therapist_id is distinct from old.therapist_id then raise exception 'This therapist wrote the notes, so they stay on the session'; end if;
  if old.doc in ('submitted', 'review') then
    if new.doc = 'amending' then
      insert into session_versions (session_id, centre_id, version, snapshot, activities, reason) values (old.id, old.centre_id, old.version, to_jsonb(old), coalesce((select jsonb_agg(to_jsonb(a)) from session_activities a where a.session_id = old.id), '[]'), new.reason);
      new.version := old.version + 1;
    elsif desk then
      if exists (select 1 from unnest(words) w where to_jsonb(new) -> w is distinct from to_jsonb(old) -> w) then raise exception 'Submitted notes cannot be changed. Start an amendment first'; end if;
    elsif new.doc not in ('submitted', 'review') or (old.doc = 'submitted' and new.doc = 'review')
      or (to_jsonb(new) - 'doc' - 'submitted_at') is distinct from (to_jsonb(old) - 'doc' - 'submitted_at') then raise exception 'Submitted notes cannot be changed. Start an amendment first'; end if;
  end if;
  if old.doc = 'review' and new.doc = 'submitted' and (not has_perm(old.centre_id, 'approve') or old.therapist_id = my_therapist(old.centre_id)) then raise exception 'Another person must review these notes'; end if;
  if new.doc = 'submitted' and old.doc <> 'submitted' then new.submitted_at := now(); end if;
  return new;
end $$;

-- Hand a child from one therapist to another in one step: all of it happens, or none of it.
create function move_child(p_child uuid, p_from uuid, p_to uuid, p_category uuid, p_give_sessions boolean default true, p_read_days int default 0, p_note text default null) returns int language plpgsql security definer set search_path = public as $$
declare a therapist_assignments; n int;
begin
  select * into a from therapist_assignments where child_id = p_child and therapist_id = p_from and category_id = p_category and active for update;
  if a.id is null or not has_perm(a.centre_id, 'team') then raise exception 'You cannot move this child'; end if;
  if p_from = p_to then raise exception 'Choose a different therapist'; end if;
  if p_read_days not between 0 and 30 then raise exception 'Access after hand-over can last 30 days at most'; end if;
  update therapist_assignments set active = false, is_primary = false, until = current_date, read_until = case when p_read_days > 0 then current_date + p_read_days end, handover = p_note where id = a.id;
  if exists (select 1 from therapist_assignments where child_id = p_child and therapist_id = p_to and category_id = p_category and active) then
    if a.is_primary then update therapist_assignments set is_primary = true where child_id = p_child and therapist_id = p_to and category_id = p_category and active; end if;
  else insert into therapist_assignments (centre_id, child_id, therapist_id, category_id, is_primary) values (a.centre_id, p_child, p_to, p_category, a.is_primary); end if;
  if p_give_sessions then update daily_sessions s set therapist_id = p_to, overlap_reason = case when exists (select 1 from clashes(s.child_id, p_to, s.session_date, s.start_time, s.minutes, s.id)) then coalesce(s.overlap_reason, 'Change of therapist, needs a new time') else s.overlap_reason end
    where child_id = p_child and therapist_id = p_from and category_id = p_category and status = 'scheduled' and doc = 'none' and session_date >= current_date;
  else update daily_sessions set status = 'cancelled', reason = 'Change of therapist' where child_id = p_child and therapist_id = p_from and category_id = p_category and status = 'scheduled' and doc = 'none' and session_date >= current_date; end if;
  get diagnostics n = row_count;
  update therapy_goals set therapist_id = p_to where child_id = p_child and therapist_id = p_from and category_id = p_category and status in ('active', 'paused');
  update assessments set therapist_id = p_to where child_id = p_child and therapist_id = p_from and status <> 'completed';
  return n;
end $$;

revoke execute on function can_list_child(uuid, uuid), clashes(uuid, uuid, date, time, int, uuid), book_session(uuid, uuid, uuid, uuid, date, time, int, text), edit_booking(uuid, uuid, date, time, int, session_status, text, text), move_child(uuid, uuid, uuid, uuid, boolean, int, text) from public;
grant execute on function can_list_child(uuid, uuid), book_session(uuid, uuid, uuid, uuid, date, time, int, text), edit_booking(uuid, uuid, date, time, int, session_status, text, text), move_child(uuid, uuid, uuid, uuid, boolean, int, text) to authenticated;
