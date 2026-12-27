-- The sections of a child's page that people write. Each is saved on its own, and the earlier wording is always kept.
alter table centre_members alter column permissions set default '{"assess":true,"document":true,"goals":true,"contribute":true,"analytics":true,"download":true,"childProfile":true}';
update centre_members set permissions = permissions || '{"childProfile":true}' where role in ('therapist', 'reviewer') and not permissions ? 'childProfile';

create table child_profile_parts (id uuid primary key default gen_random_uuid(), centre_id uuid not null, child_id uuid not null, part text not null check (part in ('strengths', 'needs', 'next', 'likes', 'family', 'home')),
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 6), saved_by uuid references users, saved_at timestamptz not null default now(), unique (child_id, part), foreign key (centre_id, child_id) references children (centre_id, id) on delete cascade);
create table child_profile_versions (id bigint generated always as identity primary key, centre_id uuid not null, child_id uuid not null, part text not null, items jsonb not null, saved_by uuid, saved_at timestamptz, replaced_by uuid, replaced_at timestamptz not null default now(), foreign key (centre_id, child_id) references children (centre_id, id) on delete cascade);
create index on child_profile_versions (child_id, part, replaced_at desc);

-- A therapist must work with the child now. Seeing every child, or a hand-over period, gives reading only.
create function can_edit_child_page(c uuid, k uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select has_perm(c, 'childProfile') and can_see_child(c, k) and (my_role(c) in ('admin', 'manager') or exists (select 1 from therapist_assignments a where a.centre_id = c and a.child_id = k and a.active and a.therapist_id = my_therapist(c))) $$;

create function guard_child_part() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    if (new.id, new.centre_id, new.child_id, new.part) is distinct from (old.id, old.centre_id, old.child_id, old.part) then raise exception 'A section cannot be moved'; end if;
    insert into child_profile_versions (centre_id, child_id, part, items, saved_by, saved_at, replaced_by) values (old.centre_id, old.child_id, old.part, old.items, old.saved_by, old.saved_at, auth.uid());
  end if;
  new.saved_by := auth.uid(); new.saved_at := now(); return new;
end $$;
create trigger guard before insert or update on child_profile_parts for each row execute function guard_child_part();
create trigger audit after insert or update or delete on child_profile_parts for each row execute function write_audit();

alter table child_profile_parts enable row level security; alter table child_profile_parts force row level security;
alter table child_profile_versions enable row level security; alter table child_profile_versions force row level security;
revoke all on child_profile_parts, child_profile_versions from anon, authenticated;
grant select, insert, update on child_profile_parts to authenticated; grant select on child_profile_versions to authenticated;
create policy read on child_profile_parts for select to authenticated using (can_see_child(centre_id, child_id));
create policy add on child_profile_parts for insert to authenticated with check (can_edit_child_page(centre_id, child_id));
create policy edit on child_profile_parts for update to authenticated using (can_edit_child_page(centre_id, child_id)) with check (can_edit_child_page(centre_id, child_id));
create policy read on child_profile_versions for select to authenticated using (can_see_child(centre_id, child_id));
-- Only the triggers and functions in this file write versions.
create policy keep on child_profile_versions for insert to postgres with check (true);

-- Safety facts and contacts live on office tables. These two functions let the child's therapist change only these fields.
create function update_child_safety(p_child uuid, p_allergies text, p_health text, p_languages text, p_school text, p_communication text) returns void language plpgsql security definer set search_path = public as $$
declare c children; begin
  select * into c from children where id = p_child for update;
  if c.id is null or not can_edit_child_page(c.centre_id, c.id) then raise exception 'You cannot edit this child'; end if;
  insert into child_profile_versions (centre_id, child_id, part, items, replaced_by) values (c.centre_id, c.id, 'must', jsonb_build_array(c.allergies, c.health, c.languages, c.school, c.development ->> 'communication'), auth.uid());
  update children set allergies = p_allergies, health = p_health, languages = p_languages, school = p_school, development = development || jsonb_build_object('communication', p_communication) where id = p_child;
end $$;
create function update_child_contact(p_guardian uuid, p_name text, p_phone text, p_email text) returns void language plpgsql security definer set search_path = public as $$
declare g guardians; begin
  select * into g from guardians where id = p_guardian for update;
  if g.id is null or not can_edit_child_page(g.centre_id, g.child_id) then raise exception 'You cannot edit this child'; end if;
  if coalesce(trim(p_phone), '') = '' then raise exception 'A phone number is needed'; end if;
  -- The name of a guardian decides who gives consent, so only the office changes it.
  if not g.is_emergency and p_name is distinct from g.full_name then raise exception 'Only the office can change the guardian'; end if;
  insert into child_profile_versions (centre_id, child_id, part, items, replaced_by) values (g.centre_id, g.child_id, 'contact', jsonb_build_array(g.full_name, g.phone, g.email), auth.uid());
  update guardians set full_name = p_name, phone = p_phone, email = p_email where id = p_guardian;
end $$;
-- Records that a summary was shown to a guardian on record.
create function log_parent_view(p_guardian uuid) returns void language plpgsql security definer set search_path = public as $$
declare g guardians; begin
  select * into g from guardians where id = p_guardian;
  if g.id is null or g.is_emergency or not (can_see_child(g.centre_id, g.child_id) and has_perm(g.centre_id, 'contribute')) then raise exception 'You cannot show this child'; end if;
  insert into audit_logs (centre_id, actor, action, entity, entity_id) values (g.centre_id, auth.uid(), 'shown to guardian', 'children', g.child_id::text);
end $$;
revoke execute on function can_edit_child_page(uuid, uuid), guard_child_part(), update_child_safety(uuid, text, text, text, text, text), update_child_contact(uuid, text, text, text), log_parent_view(uuid) from public, anon;
grant execute on function can_edit_child_page(uuid, uuid), update_child_safety(uuid, text, text, text, text, text), update_child_contact(uuid, text, text, text), log_parent_view(uuid) to authenticated;
