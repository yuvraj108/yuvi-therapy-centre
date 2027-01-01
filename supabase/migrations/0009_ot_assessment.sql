-- The occupational therapy assessment. Its questions live in the app (src/lib/ot/form.ts); answers stay in assessment_responses under the same access rules.
alter table assessment_templates add column form text check (form in ('ot'));
comment on column assessment_templates.form is 'Set when a form has its own pages. Empty for forms made in the builder.';

-- A form that is not published cannot be used for a new assessment. Assessments already on it stay open.
create function guard_new_assessment() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from assessment_templates t where t.id = new.template_id and t.centre_id = new.centre_id and t.status = 'published') then raise exception 'This form is not in use. Choose the current one'; end if;
  return new;
end $$;
create trigger new_assessment before insert on assessments for each row execute function guard_new_assessment();
