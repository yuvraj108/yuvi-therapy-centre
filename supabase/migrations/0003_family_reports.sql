-- Words people add to a family report. Its figures are always read from sessions, goals and assessments.
create table family_reports (id uuid primary key default gen_random_uuid(), centre_id uuid not null, child_id uuid not null, kind int not null check (kind in (1, 2, 3)), end_on date not null,
  child_voice text not null default '', family_voice text not null default '', health text not null default '', home jsonb not null default '[]', upcoming jsonb not null default '[]', used jsonb not null default '{}', kept jsonb not null default '{}', meeting text not null default '', suggestion text not null default '',
  checked_by uuid references users, checked_on timestamptz, unique (child_id, kind, end_on), foreign key (centre_id, child_id) references children (centre_id, id) on delete cascade);
alter table family_reports enable row level security;
alter table family_reports force row level security;
revoke all on family_reports from anon;
grant select, insert, update on family_reports to authenticated;
revoke delete on family_reports from authenticated;
create policy read on family_reports for select to authenticated using (can_see_child(centre_id, child_id));
create policy add on family_reports for insert to authenticated with check ((has_perm(centre_id, 'contribute') or has_perm(centre_id, 'approve')) and can_see_child(centre_id, child_id));
create policy edit on family_reports for update to authenticated using ((has_perm(centre_id, 'contribute') or has_perm(centre_id, 'approve')) and can_see_child(centre_id, child_id)) with check (can_see_child(centre_id, child_id));

-- Any change to the words removes the check. Only a reviewer who does not lead the child's therapy can add it.
create function guard_family() returns trigger language plpgsql security definer set search_path = public as $$
declare signing boolean := new.checked_by is not null and (tg_op = 'INSERT' or new.checked_by is distinct from old.checked_by or new.checked_on is distinct from old.checked_on);
begin
  if tg_op = 'UPDATE' and (new.centre_id, new.child_id, new.kind, new.end_on) is distinct from (old.centre_id, old.child_id, old.kind, old.end_on) then raise exception 'A family report cannot be moved'; end if;
  if signing then
    if not has_perm(new.centre_id, 'approve') then raise exception 'You do not have permission to check reports'; end if;
    if exists (select 1 from therapist_assignments a where a.child_id = new.child_id and a.is_primary and a.active and a.therapist_id = my_therapist(new.centre_id)) then raise exception 'Another reviewer must check this report'; end if;
    new.checked_by := auth.uid(); new.checked_on := now();
  elsif tg_op = 'UPDATE' and (to_jsonb(new) - 'checked_by' - 'checked_on') is distinct from (to_jsonb(old) - 'checked_by' - 'checked_on') then new.checked_by := null; new.checked_on := null;
  end if;
  return new;
end $$;
create trigger guard before insert or update on family_reports for each row execute function guard_family();
create trigger audit after insert or update or delete on family_reports for each row execute function write_audit();
