-- Staff profiles, split by who may read each part.
--   staff_profiles: the working part (degrees, courses, languages). Office and the person themselves.
--   staff_private:  phone, emergency contact, licence number. The person, and whoever manages their login.
--   staff_checks:   proof seen by the office. Never written by the person it is about.
create function manages_login(c uuid, target uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select target <> auth.uid() and exists (select 1 from centre_members m where m.centre_id = c and m.user_id = target and (is_admin(c) or (has_perm(c, 'staff') and m.role in ('therapist', 'reviewer')))) $$;
create table staff_profiles (centre_id uuid not null, user_id uuid not null, about text check (length(about) <= 240), photo_path text, city text, years int not null default 0 check (years between 0 and 99), languages text[] not null default '{}', age_groups text[] not null default '{}', education jsonb not null default '[]', courses jsonb not null default '[]', jobs jsonb not null default '[]', updated_at timestamptz not null default now(), primary key (centre_id, user_id), foreign key (centre_id, user_id) references centre_members (centre_id, user_id) on delete cascade);
create table staff_private (centre_id uuid not null, user_id uuid not null, phone text, emergency_name text, emergency_relation text, emergency_phone text, licence_body text, licence_number text, licence_until date, primary key (centre_id, user_id), foreign key (centre_id, user_id) references centre_members (centre_id, user_id) on delete cascade);
create table staff_checks (centre_id uuid not null, user_id uuid not null, kind text not null check (kind in ('identity', 'certificates', 'licence', 'police', 'references')), checked_by uuid not null default auth.uid() references users, checked_on date not null default current_date, primary key (centre_id, user_id, kind), foreign key (centre_id, user_id) references centre_members (centre_id, user_id) on delete cascade);
alter table staff_profiles enable row level security; alter table staff_private enable row level security; alter table staff_checks enable row level security;
revoke all on staff_profiles, staff_private, staff_checks from anon;
create policy own on staff_profiles for all to authenticated using (user_id = auth.uid() and is_staff(centre_id)) with check (user_id = auth.uid() and is_staff(centre_id));
create policy office_reads on staff_profiles for select to authenticated using (my_role(centre_id) in ('admin', 'manager'));
create policy manages on staff_profiles for all to authenticated using (manages_login(centre_id, user_id)) with check (manages_login(centre_id, user_id));
create policy own on staff_private for all to authenticated using (user_id = auth.uid() and is_staff(centre_id)) with check (user_id = auth.uid() and is_staff(centre_id));
create policy manages on staff_private for all to authenticated using (manages_login(centre_id, user_id)) with check (manages_login(centre_id, user_id));
create policy own_read on staff_checks for select to authenticated using (user_id = auth.uid() and is_staff(centre_id));
create policy manages on staff_checks for all to authenticated using (manages_login(centre_id, user_id)) with check (manages_login(centre_id, user_id) and checked_by = auth.uid());
-- A new degree or licence needs a new look.
create function clear_checks() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'staff_profiles' then
    if (new.education, new.courses) is distinct from (old.education, old.courses) then delete from staff_checks where centre_id = new.centre_id and user_id = new.user_id and kind = 'certificates'; end if;
  elsif (new.licence_body, new.licence_number, new.licence_until) is distinct from (old.licence_body, old.licence_number, old.licence_until) then delete from staff_checks where centre_id = new.centre_id and user_id = new.user_id and kind = 'licence'; end if;
  return new;
end $$;
create trigger recheck after update on staff_profiles for each row execute function clear_checks();
create trigger recheck after update on staff_private for each row execute function clear_checks();
