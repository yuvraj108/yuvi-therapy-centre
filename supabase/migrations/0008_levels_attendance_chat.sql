-- Support level, staff attendance, staff chats, and who may correct attendance.
-- "lead" belongs to administrators and to managers it is switched on for (the program manager). Nobody else can hold it.
create or replace function has_perm(c uuid, p text) returns boolean language sql stable security definer set search_path = public as
  $$ select coalesce((select role = 'admin' or (role in ('therapist', 'reviewer') and p = 'records') or (role in ('manager', 'therapist', 'reviewer') and not (role <> 'manager' and p in ('schedule', 'team', 'staff', 'lead')) and coalesce((permissions ->> p)::boolean, false)) from centre_members where centre_id = c and user_id = auth.uid() and status = 'active'), false) $$;

-- Support level. Each change is a new row, so the earlier one stays. The latest row counts. It is set by a person and is not a diagnosis.
create table child_levels (id bigint generated always as identity primary key, centre_id uuid not null, child_id uuid not null, level text check (level in ('high', 'medium', 'mild')), set_by uuid not null default auth.uid() references users, set_at timestamptz not null default now(), foreign key (centre_id, child_id) references children (centre_id, id) on delete cascade);
create index on child_levels (child_id, set_at desc);

-- Staff attendance. Everyone reads their own. Only a lead reads all of it and writes.
create type day_status as enum ('present', 'late', 'half day', 'leave', 'absent');
create table staff_attendance (id uuid primary key default gen_random_uuid(), centre_id uuid not null references centres on delete cascade, user_id uuid not null references users, day date not null check (day <= current_date), status day_status not null, time_in time, time_out time, note text, marked_by uuid references users, marked_at timestamptz not null default now(), unique (centre_id, user_id, day), check (time_out is null or time_out > time_in));
create table staff_attendance_versions (id bigint generated always as identity primary key, attendance_id uuid not null references staff_attendance on delete cascade, centre_id uuid not null, user_id uuid not null, snapshot jsonb not null, replaced_by uuid, replaced_at timestamptz not null default now());
create function guard_staff_day() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from centre_members m where m.centre_id = new.centre_id and m.user_id = new.user_id) then raise exception 'This person does not work at this centre'; end if;
  if tg_op = 'UPDATE' then
    if (new.id, new.centre_id, new.user_id, new.day) is distinct from (old.id, old.centre_id, old.user_id, old.day) then raise exception 'An attendance entry cannot be moved'; end if;
    insert into staff_attendance_versions (attendance_id, centre_id, user_id, snapshot, replaced_by) values (old.id, old.centre_id, old.user_id, to_jsonb(old), auth.uid());
  end if;
  new.marked_by := auth.uid(); new.marked_at := now(); return new;
end $$;
create trigger guard before insert or update on staff_attendance for each row execute function guard_staff_day();
create trigger audit after insert or update or delete on staff_attendance for each row execute function write_audit();

-- Children's attendance is the outcome of a session. A therapist may start and finish their own session on its day; any other outcome needs a lead.
create function guard_attendance() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or new.status is not distinct from old.status or has_perm(new.centre_id, 'lead') then return new; end if;
  if old.status in ('scheduled', 'cancelled', 'rescheduled') and new.status in ('scheduled', 'cancelled', 'rescheduled') then return new; end if;
  if new.therapist_id = my_therapist(new.centre_id) and new.session_date = current_date and ((old.status = 'scheduled' and new.status in ('in progress', 'completed')) or (old.status = 'in progress' and new.status = 'completed')) then return new; end if;
  raise exception 'Only an administrator or program manager can change attendance';
end $$;
create trigger attendance before update on daily_sessions for each row execute function guard_attendance();

-- Chats. A child has one room, open to whoever may open that child. Other rooms are open to their members, or to all staff.
create table chat_rooms (id uuid primary key default gen_random_uuid(), centre_id uuid not null references centres on delete cascade, child_id uuid unique, name text check (length(name) between 1 and 40), everyone boolean not null default false, created_by uuid not null default auth.uid() references users, created_at timestamptz not null default now(),
  check ((child_id is null) = (name is not null)), check (child_id is null or not everyone), foreign key (centre_id, child_id) references children (centre_id, id) on delete cascade);
create table chat_members (room_id uuid not null references chat_rooms on delete cascade, user_id uuid not null references users, primary key (room_id, user_id));
create table chat_messages (id uuid primary key default gen_random_uuid(), centre_id uuid not null, room_id uuid not null references chat_rooms on delete cascade, author uuid not null references users, body text not null check (length(trim(body)) between 1 and 4000), important boolean not null default false, sent_at timestamptz not null default now(), done_by uuid references users, done_at timestamptz);
create table chat_tags (message_id uuid not null references chat_messages on delete cascade, user_id uuid not null references users, primary key (message_id, user_id));
create table chat_reads (room_id uuid not null references chat_rooms on delete cascade, user_id uuid not null default auth.uid() references users, read_at timestamptz not null default now(), primary key (room_id, user_id));
create index on chat_messages (room_id, sent_at); create index on chat_messages (centre_id) where important and done_at is null;
create function can_read_room(r uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select coalesce((select case when x.child_id is not null then can_see_child(x.centre_id, x.child_id) else is_staff(x.centre_id) and (x.everyone or exists (select 1 from chat_members m where m.room_id = r and m.user_id = auth.uid())) end from chat_rooms x where x.id = r), false) $$;
create function open_child_chat(p_child uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare k children; r uuid; begin
  select * into k from children where id = p_child; if k.id is null or not can_see_child(k.centre_id, k.id) then raise exception 'You cannot open this child'; end if;
  insert into chat_rooms (centre_id, child_id) values (k.centre_id, k.id) on conflict (child_id) do nothing; select id into r from chat_rooms where child_id = p_child; return r;
end $$;
create function create_group(p_centre uuid, p_name text, p_people uuid[]) returns uuid language plpgsql security definer set search_path = public as $$
declare r uuid; begin
  if not is_staff(p_centre) then raise exception 'You do not work at this centre'; end if;
  if exists (select 1 from unnest(p_people) p where not exists (select 1 from centre_members m where m.centre_id = p_centre and m.user_id = p and m.status = 'active')) then raise exception 'A group can only hold people of this centre'; end if;
  insert into chat_rooms (centre_id, name) values (p_centre, trim(p_name)) returning id into r;
  insert into chat_members select r, p from unnest(p_people || auth.uid()) p on conflict do nothing; return r;
end $$;
-- A tag only points at someone. It never opens a chat: a tagged person who may not read the room still cannot.
create function send_message(p_room uuid, p_body text, p_important boolean default false, p_tags uuid[] default '{}') returns uuid language plpgsql security definer set search_path = public as $$
declare c uuid; m uuid; begin
  if not can_read_room(p_room) then raise exception 'You are not in this chat'; end if; select centre_id into c from chat_rooms where id = p_room;
  insert into chat_messages (centre_id, room_id, author, body, important) values (c, p_room, auth.uid(), p_body, p_important) returning id into m;
  insert into chat_tags select m, t from unnest(p_tags) t where exists (select 1 from centre_members x where x.centre_id = c and x.user_id = t and x.status = 'active') on conflict do nothing; return m;
end $$;
create function close_message(p_message uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  update chat_messages set done_by = auth.uid(), done_at = now() where id = p_message and important and done_at is null and can_read_room(room_id); if not found then raise exception 'This message is not open'; end if;
end $$;
create trigger audit after insert or update or delete on chat_rooms for each row execute function write_audit();

do $$ declare t text; begin foreach t in array array['child_levels', 'staff_attendance', 'staff_attendance_versions', 'chat_rooms', 'chat_members', 'chat_messages', 'chat_tags', 'chat_reads'] loop
  execute format('alter table %I enable row level security; alter table %I force row level security; revoke all on %I from anon, authenticated; grant select on %I to authenticated', t, t, t, t); end loop; end $$;
grant insert on child_levels to authenticated; grant insert, update on staff_attendance, chat_reads to authenticated;
create policy read on child_levels for select to authenticated using (can_see_child(centre_id, child_id));
create policy add on child_levels for insert to authenticated with check (set_by = auth.uid() and can_see_child(centre_id, child_id) and (can_edit_child_page(centre_id, child_id) or has_perm(centre_id, 'team')));
create policy read on staff_attendance for select to authenticated using (user_id = auth.uid() or has_perm(centre_id, 'lead'));
create policy add on staff_attendance for insert to authenticated with check (has_perm(centre_id, 'lead'));
create policy edit on staff_attendance for update to authenticated using (has_perm(centre_id, 'lead')) with check (has_perm(centre_id, 'lead'));
create policy read on staff_attendance_versions for select to authenticated using (user_id = auth.uid() or has_perm(centre_id, 'lead'));
create policy read on chat_rooms for select to authenticated using (can_read_room(id));
create policy read on chat_members for select to authenticated using (can_read_room(room_id));
create policy read on chat_messages for select to authenticated using (can_read_room(room_id));
create policy read on chat_tags for select to authenticated using (exists (select 1 from chat_messages m where m.id = message_id and can_read_room(m.room_id)));
create policy mine on chat_reads for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and can_read_room(room_id));
-- Only the functions in this file write rooms, members, messages, tags and versions.
create policy keep on staff_attendance_versions for insert to postgres with check (true);
do $$ declare t text; begin foreach t in array array['chat_rooms', 'chat_members', 'chat_messages', 'chat_tags'] loop execute format('create policy keep on %I for all to postgres using (true) with check (true)', t); end loop; end $$;
revoke execute on function guard_staff_day(), guard_attendance(), can_read_room(uuid), open_child_chat(uuid), create_group(uuid, text, uuid[]), send_message(uuid, text, boolean, uuid[]), close_message(uuid) from public, anon;
grant execute on function can_read_room(uuid), open_child_chat(uuid), create_group(uuid, text, uuid[]), send_message(uuid, text, boolean, uuid[]), close_message(uuid) to authenticated;
