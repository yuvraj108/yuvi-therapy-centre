-- Who answered a parent questionnaire. The answers stay in assessment_responses, so the existing access rules cover them.
-- A parent answers on the therapist's device, signed in as the therapist. A private link for the parent's own phone needs a separate, expiring token and is not built.
alter table assessments add column respondent_name text, add column respondent_relation text, add column answered_how text check (answered_how in ('parent', 'staff'));
