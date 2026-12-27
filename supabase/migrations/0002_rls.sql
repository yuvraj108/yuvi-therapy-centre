-- Access rules. The interface hides what people cannot use, but these policies are what protects the records.
-- Helpers are SECURITY DEFINER so that policies do not recurse; each has a fixed search_path and only answers about the caller.
create function my_role(c uuid) returns member_role language sql stable security definer set search_path = public as
  $$ select role from centre_members where centre_id = c and user_id = auth.uid() and status = 'active' $$;
create function is_admin(c uuid) returns boolean language sql stable security definer set search_path = public as $$ select coalesce(my_role(c) = 'admin', false) $$;
create function is_staff(c uuid) returns boolean language sql stable security definer set search_path = public as $$ select coalesce(my_role(c) in ('admin', 'therapist', 'reviewer'), false) $$;
create function has_perm(c uuid, p text) returns boolean language sql stable security definer set search_path = public as
  $$ select coalesce((select role = 'admin' or (role in ('therapist', 'reviewer') and coalesce((permissions ->> p)::boolean, false)) from centre_members where centre_id = c and user_id = auth.uid() and status = 'active'), false) $$;
create function my_therapist(c uuid) returns uuid language sql stable security definer set search_path = public as $$ select id from therapists where centre_id = c and user_id = auth.uid() and status = 'active' $$;
create function can_see_child(c uuid, k uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select is_admin(c) or (is_staff(c) and (has_perm(c, 'allChildren') or exists (select 1 from therapist_assignments a where a.centre_id = c and a.child_id = k and a.active and a.therapist_id = my_therapist(c)))) $$;
create function child_of_session(s uuid) returns uuid language sql stable security definer set search_path = public as $$ select child_id from daily_sessions where id = s $$;
create function child_of_assessment(a uuid) returns uuid language sql stable security definer set search_path = public as $$ select child_id from assessments where id = a $$;
create function child_of_report(r uuid) returns uuid language sql stable security definer set search_path = public as $$ select child_id from reports where id = r $$;

do $$ declare t text; begin
  foreach t in array array['centres','users','centre_members','therapy_categories','therapists','children','guardians','consents','therapist_assignments','assessment_templates','assessments','assessment_responses','therapy_goals','daily_sessions','session_activities','progress_updates','session_versions','reports','report_versions','report_comments','documents','notifications','audit_logs'] loop
    execute format('alter table %I enable row level security', t); execute format('alter table %I force row level security', t);
    execute format('revoke all on %I from anon', t); execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;
end $$;
grant select on weekly_summaries, monthly_summaries, quarterly_reports to authenticated;
revoke all on weekly_summaries, monthly_summaries, quarterly_reports from anon;
revoke insert, update, delete on audit_logs, session_versions from authenticated;
revoke update, delete on progress_updates, report_versions, report_comments, consents from authenticated;

-- Centre and people. A new centre is created by a server function, never directly by a browser.
create policy read on centres for select to authenticated using (is_staff(id));
create policy edit on centres for update to authenticated using (is_admin(id)) with check (is_admin(id));
create policy read on users for select to authenticated using (id = auth.uid() or exists (select 1 from centre_members m where m.user_id = users.id and is_staff(m.centre_id)));
create policy edit on users for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy read on centre_members for select to authenticated using (user_id = auth.uid() or is_staff(centre_id));
create policy manage on centre_members for all to authenticated using (is_admin(centre_id) and user_id <> auth.uid()) with check (is_admin(centre_id) and user_id <> auth.uid());
create policy read on therapy_categories for select to authenticated using (is_staff(centre_id));
create policy manage on therapy_categories for all to authenticated using (is_admin(centre_id)) with check (is_admin(centre_id));
create policy read on therapists for select to authenticated using (is_staff(centre_id));
create policy manage on therapists for all to authenticated using (is_admin(centre_id)) with check (is_admin(centre_id));

-- Children: therapists read only children assigned to them.
create policy read on children for select to authenticated using (can_see_child(centre_id, id));
create policy manage on children for all to authenticated using (is_admin(centre_id)) with check (is_admin(centre_id));
create policy read on guardians for select to authenticated using (can_see_child(centre_id, child_id));
create policy manage on guardians for all to authenticated using (is_admin(centre_id)) with check (is_admin(centre_id));
create policy read on consents for select to authenticated using (can_see_child(centre_id, child_id));
create policy record on consents for insert to authenticated with check (is_admin(centre_id));
create policy read on therapist_assignments for select to authenticated using (can_see_child(centre_id, child_id));
create policy manage on therapist_assignments for all to authenticated using (is_admin(centre_id)) with check (is_admin(centre_id));

-- Assessments
create policy read on assessment_templates for select to authenticated using (is_staff(centre_id));
create policy manage on assessment_templates for all to authenticated using (has_perm(centre_id, 'assess')) with check (has_perm(centre_id, 'assess'));
create policy read on assessments for select to authenticated using (can_see_child(centre_id, child_id));
create policy add on assessments for insert to authenticated with check (has_perm(centre_id, 'assess') and can_see_child(centre_id, child_id));
create policy edit on assessments for update to authenticated using (status <> 'completed' and has_perm(centre_id, 'assess') and can_see_child(centre_id, child_id) and (is_admin(centre_id) or therapist_id = my_therapist(centre_id))) with check (can_see_child(centre_id, child_id));
create policy read on assessment_responses for select to authenticated using (can_see_child(centre_id, child_of_assessment(assessment_id)));
create policy write on assessment_responses for all to authenticated using (exists (select 1 from assessments a where a.id = assessment_id and a.status <> 'completed' and (is_admin(a.centre_id) or a.therapist_id = my_therapist(a.centre_id)))) with check (exists (select 1 from assessments a where a.id = assessment_id and a.status <> 'completed' and has_perm(a.centre_id, 'assess') and (is_admin(a.centre_id) or a.therapist_id = my_therapist(a.centre_id))));

-- Goals, sessions, activities. No delete policies: history stays.
create policy read on therapy_goals for select to authenticated using (can_see_child(centre_id, child_id));
create policy add on therapy_goals for insert to authenticated with check (has_perm(centre_id, 'goals') and can_see_child(centre_id, child_id));
create policy edit on therapy_goals for update to authenticated using (has_perm(centre_id, 'goals') and can_see_child(centre_id, child_id)) with check (can_see_child(centre_id, child_id));
create policy read on daily_sessions for select to authenticated using (can_see_child(centre_id, child_id));
create policy add on daily_sessions for insert to authenticated with check (doc = 'none' and (is_admin(centre_id) or (therapist_id = my_therapist(centre_id) and can_see_child(centre_id, child_id))));
create policy edit on daily_sessions for update to authenticated using (can_see_child(centre_id, child_id) and (is_admin(centre_id) or (therapist_id = my_therapist(centre_id) and has_perm(centre_id, 'document')) or (doc = 'review' and has_perm(centre_id, 'approve')))) with check (can_see_child(centre_id, child_id));
create policy read on session_activities for select to authenticated using (can_see_child(centre_id, child_of_session(session_id)));
create policy write on session_activities for all to authenticated using (exists (select 1 from daily_sessions s where s.id = session_id and s.doc in ('none', 'draft', 'amending') and s.therapist_id = my_therapist(s.centre_id))) with check (exists (select 1 from daily_sessions s where s.id = session_id and s.doc in ('none', 'draft', 'amending') and s.therapist_id = my_therapist(s.centre_id) and has_perm(s.centre_id, 'document')));
create policy read on progress_updates for select to authenticated using (can_see_child(centre_id, child_id));
create policy add on progress_updates for insert to authenticated with check (author = auth.uid() and can_see_child(centre_id, child_id));
create policy read on session_versions for select to authenticated using (can_see_child(centre_id, child_of_session(session_id)));

-- Reports
create policy read on reports for select to authenticated using (can_see_child(centre_id, child_id));
create policy add on reports for insert to authenticated with check (status = 'draft' and created_by = auth.uid() and has_perm(centre_id, 'contribute') and can_see_child(centre_id, child_id));
create policy edit on reports for update to authenticated using (can_see_child(centre_id, child_id) and (has_perm(centre_id, 'contribute') or has_perm(centre_id, 'approve'))) with check (can_see_child(centre_id, child_id));
create policy read on report_versions for select to authenticated using (can_see_child(centre_id, child_of_report(report_id)));
create policy add on report_versions for insert to authenticated with check (has_perm(centre_id, 'approve') and can_see_child(centre_id, child_of_report(report_id)) and exists (select 1 from reports r where r.id = report_id and r.status = 'approved'));
create policy read on report_comments for select to authenticated using (can_see_child(centre_id, child_of_report(report_id)));
create policy add on report_comments for insert to authenticated with check (author = auth.uid() and can_see_child(centre_id, child_of_report(report_id)));

create policy read on documents for select to authenticated using (can_see_child(centre_id, child_id) and (not admins_only or is_admin(centre_id)));
create policy add on documents for insert to authenticated with check (uploaded_by = auth.uid() and can_see_child(centre_id, child_id));
create policy remove on documents for delete to authenticated using (is_admin(centre_id) or uploaded_by = auth.uid());
create policy own on notifications for select to authenticated using (user_id = auth.uid());
create policy mark on notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy read on audit_logs for select to authenticated using (is_admin(centre_id));

-- Rules that depend on the old and the new row together.
create function guard_session() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.centre_id, new.child_id, new.therapist_id) is distinct from (old.centre_id, old.child_id, old.therapist_id) and not is_admin(old.centre_id) then raise exception 'Only an administrator can move a session to another child or therapist'; end if;
  if old.doc in ('submitted', 'review') then
    if new.doc = 'amending' then
      insert into session_versions (session_id, centre_id, version, snapshot, activities, reason) values (old.id, old.centre_id, old.version, to_jsonb(old), coalesce((select jsonb_agg(to_jsonb(a)) from session_activities a where a.session_id = old.id), '[]'), new.reason);
      new.version := old.version + 1;
    elsif new.doc not in ('submitted', 'review') or (old.doc = 'submitted' and new.doc = 'review')
      or (to_jsonb(new) - 'doc' - 'submitted_at') is distinct from (to_jsonb(old) - 'doc' - 'submitted_at') then raise exception 'Submitted notes cannot be changed. Start an amendment first'; end if;
  end if;
  if old.doc = 'review' and new.doc = 'submitted' and (not has_perm(old.centre_id, 'approve') or old.therapist_id = my_therapist(old.centre_id)) then raise exception 'Another person must review these notes'; end if;
  if new.doc = 'submitted' and old.doc <> 'submitted' then new.submitted_at := now(); end if;
  return new;
end $$;
create trigger guard before update on daily_sessions for each row execute function guard_session();

create function guard_report() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.status = 'finalized' then raise exception 'A finalised report cannot be changed'; end if;
  if (new.centre_id, new.child_id, new.created_by) is distinct from (old.centre_id, old.child_id, old.created_by) then raise exception 'A report cannot be moved'; end if;
  if new.status is distinct from old.status then
    if (old.status, new.status) not in (('draft', 'submitted'), ('needs revision', 'submitted'), ('submitted', 'under review'), ('under review', 'approved'), ('under review', 'needs revision'), ('approved', 'finalized')) then raise exception 'A report cannot go from % to %', old.status, new.status; end if;
    if new.status in ('under review', 'approved', 'needs revision', 'finalized') then
      if not has_perm(old.centre_id, 'approve') then raise exception 'You do not have permission to review reports'; end if;
      if old.created_by = auth.uid() or old.therapist_id = my_therapist(old.centre_id) then raise exception 'You cannot review your own report'; end if;
      if new.status = 'approved' then new.reviewed_by := auth.uid(); end if;
    end if;
    if new.status = 'finalized' and not exists (select 1 from report_versions v where v.report_id = old.id and v.version = old.version) then raise exception 'Save the final copy before finalising'; end if;
  elsif new.reviewed_by is distinct from old.reviewed_by then raise exception 'The reviewer is set on approval'; end if;
  return new;
end $$;
create trigger guard before update on reports for each row execute function guard_report();

-- Audit: written by the database, readable by administrators, editable by nobody.
create function write_audit() returns trigger language plpgsql security definer set search_path = public as $$
declare r jsonb := to_jsonb(coalesce(new, old)); begin insert into audit_logs (centre_id, actor, action, entity, entity_id) values ((r ->> 'centre_id')::uuid, auth.uid(), lower(tg_op), tg_table_name, coalesce(r ->> 'id', r ->> 'user_id')); return null; end $$;
do $$ declare t text; begin foreach t in array array['centre_members','therapists','children','guardians','consents','therapist_assignments','assessments','therapy_goals','daily_sessions','reports','documents'] loop execute format('create trigger audit after insert or update or delete on %I for each row execute function write_audit()', t); end loop; end $$;

-- Private files. Path: <centre>/<child>/<file>. Downloads go through createSignedUrl with a short expiry.
insert into storage.buckets (id, name, public) values ('child-documents', 'child-documents', false) on conflict (id) do update set public = false;
create policy yuvi_read on storage.objects for select to authenticated using (bucket_id = 'child-documents' and exists (select 1 from public.documents d where d.storage_path = objects.name and public.has_perm(d.centre_id, 'download')));
create policy yuvi_add on storage.objects for insert to authenticated with check (bucket_id = 'child-documents' and public.can_see_child(((storage.foldername(name))[1])::uuid, ((storage.foldername(name))[2])::uuid));

revoke execute on function my_role(uuid), is_admin(uuid), is_staff(uuid), has_perm(uuid, text), my_therapist(uuid), can_see_child(uuid, uuid), child_of_session(uuid), child_of_assessment(uuid), child_of_report(uuid) from public;
grant execute on function my_role(uuid), is_admin(uuid), is_staff(uuid), has_perm(uuid, text), my_therapist(uuid), can_see_child(uuid, uuid), child_of_session(uuid), child_of_assessment(uuid), child_of_report(uuid) to authenticated;
