-- SIB Formation: constraints, indexes, triggers, RLS policies, grants, function privileges
-- State at commit 9a2d4e8 / 2026-12-21 (BEFORE the optional hardening in 04_hardening_*.sql).
-- Run after 01_tables.sql and 02_functions.sql. Not idempotent: on an existing database use only the
-- statements you need (e.g. drop policy if exists ... before create policy ...).

-- ===== constraints and indexes =====
alter table public.fm_tracks add constraint fm_tracks_pkey PRIMARY KEY (id);
alter table public.fm_tracks add constraint fm_tracks_slug_key UNIQUE (slug);

alter table public.fm_subjects add constraint fm_subjects_pkey PRIMARY KEY (id);
alter table public.fm_subjects add constraint fm_subjects_track_id_fkey FOREIGN KEY (track_id) REFERENCES fm_tracks(id) ON DELETE CASCADE;
alter table public.fm_subjects add constraint fm_subjects_track_id_slug_key UNIQUE (track_id, slug);

alter table public.fm_units add constraint fm_units_pkey PRIMARY KEY (id);
alter table public.fm_units add constraint fm_units_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text])));
alter table public.fm_units add constraint fm_units_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES fm_subjects(id) ON DELETE CASCADE;

alter table public.fm_lessons add constraint fm_lessons_pkey PRIMARY KEY (id);
alter table public.fm_lessons add constraint fm_lessons_body_check CHECK ((char_length(body) <= 20000));
alter table public.fm_lessons add constraint fm_lessons_minutes_check CHECK (((minutes IS NULL) OR ((minutes >= 1) AND (minutes <= 240))));
alter table public.fm_lessons add constraint fm_lessons_reviewer_name_check CHECK ((char_length(reviewer_name) <= 120));
alter table public.fm_lessons add constraint fm_lessons_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text])));
alter table public.fm_lessons add constraint fm_lessons_unit_id_fkey FOREIGN KEY (unit_id) REFERENCES fm_units(id) ON DELETE CASCADE;
alter table public.fm_lessons add constraint fm_lessons_video_url_check CHECK (((video_url IS NULL) OR (video_url ~* '^https://'::text)));

alter table public.fm_questions add constraint fm_questions_pkey PRIMARY KEY (id);
alter table public.fm_questions add constraint fm_questions_cog_level_check CHECK ((cog_level = ANY (ARRAY['recall'::text, 'understand'::text, 'apply'::text])));
alter table public.fm_questions add constraint fm_questions_correct_check CHECK ((correct = ANY (ARRAY['a'::text, 'b'::text, 'c'::text, 'd'::text])));
alter table public.fm_questions add constraint fm_questions_difficulty_check CHECK (((difficulty >= 1) AND (difficulty <= 3)));
alter table public.fm_questions add constraint fm_questions_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES fm_lessons(id) ON DELETE SET NULL;
alter table public.fm_questions add constraint fm_questions_purpose_check CHECK ((purpose = ANY (ARRAY['placement'::text, 'quiz'::text, 'exam'::text])));
alter table public.fm_questions add constraint fm_questions_status_check CHECK ((status = ANY (ARRAY['active'::text, 'draft'::text])));
alter table public.fm_questions add constraint fm_questions_stem_check CHECK (((char_length(stem) >= 5) AND (char_length(stem) <= 1000)));
alter table public.fm_questions add constraint fm_questions_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES fm_subjects(id) ON DELETE CASCADE;
CREATE INDEX fm_questions_lesson_id_idx ON public.fm_questions USING btree (lesson_id);
CREATE INDEX fm_questions_subject_id_purpose_status_idx ON public.fm_questions USING btree (subject_id, purpose, status);

alter table public.fm_media add constraint fm_media_pkey PRIMARY KEY (id);
alter table public.fm_media add constraint fm_media_kind_check CHECK ((kind = ANY (ARRAY['image'::text, 'video'::text])));
alter table public.fm_media add constraint fm_media_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES fm_lessons(id) ON DELETE CASCADE;
alter table public.fm_media add constraint fm_media_source_url_check CHECK ((source_url ~ '^https://'::text));
alter table public.fm_media add constraint fm_media_url_check CHECK ((url ~ '^https://'::text));
alter table public.fm_media add constraint fm_media_valid CHECK (((kind = ANY (ARRAY['image'::text, 'video'::text])) AND (url ~ '^https://'::text) AND (source_url ~ '^https://'::text) AND (length(btrim(author)) >= 2) AND (length(btrim(license)) >= 2)));

alter table public.fm_glossary add constraint fm_glossary_pkey PRIMARY KEY (id);
alter table public.fm_glossary add constraint fm_glossary_definition_ar_check CHECK ((char_length(definition_ar) <= 400));
alter table public.fm_glossary add constraint fm_glossary_term_ar_check CHECK (((char_length(term_ar) >= 1) AND (char_length(term_ar) <= 80)));
alter table public.fm_glossary add constraint fm_glossary_term_en_check CHECK ((char_length(term_en) <= 80));
alter table public.fm_glossary add constraint fm_glossary_term_fr_check CHECK (((char_length(term_fr) >= 2) AND (char_length(term_fr) <= 80)));
alter table public.fm_glossary add constraint fm_glossary_term_fr_key UNIQUE (term_fr);

alter table public.fm_students add constraint fm_students_pkey PRIMARY KEY (user_id);
alter table public.fm_students add constraint fm_students_goal_check CHECK ((char_length(goal) <= 300));
alter table public.fm_students add constraint fm_students_hours_per_week_check CHECK (((hours_per_week >= 1) AND (hours_per_week <= 60)));
alter table public.fm_students add constraint fm_students_study_level_check CHECK ((char_length(study_level) <= 80));
alter table public.fm_students add constraint fm_students_track_id_fkey FOREIGN KEY (track_id) REFERENCES fm_tracks(id);
alter table public.fm_students add constraint fm_students_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.fm_attempts add constraint fm_attempts_pkey PRIMARY KEY (id);
alter table public.fm_attempts add constraint fm_attempts_kind_check CHECK ((kind = ANY (ARRAY['placement'::text, 'quiz'::text, 'subject_exam'::text, 'semester_exam'::text])));
alter table public.fm_attempts add constraint fm_attempts_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES fm_lessons(id) ON DELETE SET NULL;
alter table public.fm_attempts add constraint fm_attempts_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES fm_subjects(id) ON DELETE SET NULL;
alter table public.fm_attempts add constraint fm_attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
CREATE INDEX fm_attempts_user_id_kind_submitted_at_idx ON public.fm_attempts USING btree (user_id, kind, submitted_at);

alter table public.fm_results add constraint fm_results_pkey PRIMARY KEY (user_id, subject_id);
alter table public.fm_results add constraint fm_results_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES fm_subjects(id) ON DELETE CASCADE;
alter table public.fm_results add constraint fm_results_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.fm_progress add constraint fm_progress_pkey PRIMARY KEY (user_id, lesson_id);
alter table public.fm_progress add constraint fm_progress_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES fm_lessons(id) ON DELETE CASCADE;
alter table public.fm_progress add constraint fm_progress_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.fm_topic_mastery add constraint fm_topic_mastery_pkey PRIMARY KEY (user_id, topic);
alter table public.fm_topic_mastery add constraint fm_topic_mastery_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.fm_certificates add constraint fm_certificates_pkey PRIMARY KEY (id);
alter table public.fm_certificates add constraint fm_certificates_code_key UNIQUE (code);
alter table public.fm_certificates add constraint fm_certificates_track_id_fkey FOREIGN KEY (track_id) REFERENCES fm_tracks(id);
alter table public.fm_certificates add constraint fm_certificates_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.fm_certificates add constraint fm_certificates_user_id_track_id_key UNIQUE (user_id, track_id);

alter table public.fm_fee_plans add constraint fm_fee_plans_pkey PRIMARY KEY (kind);
alter table public.fm_fee_plans add constraint fm_fee_plans_amount_mad_check CHECK ((amount_mad >= (0)::numeric));
alter table public.fm_fee_plans add constraint fm_fee_plans_kind_check CHECK ((kind = ANY (ARRAY['registration'::text, 'subscription'::text])));
alter table public.fm_fee_plans add constraint fm_fee_plans_period_days_check CHECK (((period_days >= 1) AND (period_days <= 366)));

alter table public.fm_payments add constraint fm_payments_pkey PRIMARY KEY (id);
alter table public.fm_payments add constraint fm_payments_kind_check CHECK ((kind = ANY (ARRAY['registration'::text, 'subscription'::text])));
alter table public.fm_payments add constraint fm_payments_reference_check CHECK ((char_length(reference) <= 200));
alter table public.fm_payments add constraint fm_payments_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'rejected'::text])));
alter table public.fm_payments add constraint fm_payments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
CREATE INDEX fm_payments_user_id_kind_status_idx ON public.fm_payments USING btree (user_id, kind, status);
CREATE UNIQUE INDEX fm_payments_provider_ref ON public.fm_payments USING btree (provider, provider_ref) WHERE (provider_ref IS NOT NULL);

alter table public.fm_internship_settings add constraint fm_internship_settings_pkey PRIMARY KEY (id);
alter table public.fm_internship_settings add constraint fm_internship_settings_duration_days_check CHECK (((duration_days >= 1) AND (duration_days <= 365)));
alter table public.fm_internship_settings add constraint fm_internship_settings_fee_mad_check CHECK ((fee_mad >= (0)::numeric));
alter table public.fm_internship_settings add constraint fm_internship_settings_id_check CHECK ((id = 1));
alter table public.fm_internship_settings add constraint fm_internship_settings_note_check CHECK ((char_length(note) <= 1500));

alter table public.fm_partner_hospitals add constraint fm_partner_hospitals_pkey PRIMARY KEY (institution_id);
alter table public.fm_partner_hospitals add constraint fm_partner_hospitals_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE;
alter table public.fm_partner_hospitals add constraint fm_partner_hospitals_note_check CHECK ((char_length(note) <= 1000));
alter table public.fm_partner_hospitals add constraint fm_partner_hospitals_payout_mad_check CHECK (((payout_mad IS NULL) OR (payout_mad >= (0)::numeric)));
alter table public.fm_partner_hospitals add constraint fm_partner_hospitals_price_mad_check CHECK (((price_mad IS NULL) OR (price_mad >= (0)::numeric)));

alter table public.fm_internships add constraint fm_internships_pkey PRIMARY KEY (id);
alter table public.fm_internships add constraint fm_internships_fee_reference_check CHECK ((char_length(fee_reference) <= 200));
alter table public.fm_internships add constraint fm_internships_fee_status_check CHECK ((fee_status = ANY (ARRAY['unpaid'::text, 'pending'::text, 'confirmed'::text])));
alter table public.fm_internships add constraint fm_internships_hospital_note_check CHECK ((char_length(hospital_note) <= 1000));
alter table public.fm_internships add constraint fm_internships_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE RESTRICT;
alter table public.fm_internships add constraint fm_internships_message_check CHECK ((char_length(message) <= 1000));
alter table public.fm_internships add constraint fm_internships_payout_status_check CHECK ((payout_status = ANY (ARRAY['pending'::text, 'paid'::text])));
alter table public.fm_internships add constraint fm_internships_specialty_check CHECK ((char_length(specialty) <= 120));
alter table public.fm_internships add constraint fm_internships_status_check CHECK ((status = ANY (ARRAY['requested'::text, 'accepted'::text, 'rejected'::text, 'cancelled'::text, 'completed'::text])));
alter table public.fm_internships add constraint fm_internships_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
CREATE INDEX fm_internships_institution_id_status_idx ON public.fm_internships USING btree (institution_id, status);
CREATE INDEX fm_internships_user_id_idx ON public.fm_internships USING btree (user_id);
CREATE UNIQUE INDEX fm_int_provider_ref ON public.fm_internships USING btree (fee_provider, fee_provider_ref) WHERE (fee_provider_ref IS NOT NULL);
CREATE UNIQUE INDEX fm_internships_one_active ON public.fm_internships USING btree (user_id) WHERE (status = ANY (ARRAY['requested'::text, 'accepted'::text]));

-- ===== triggers =====
CREATE TRIGGER fm_attempt_fee_gate_t BEFORE INSERT ON public.fm_attempts FOR EACH ROW EXECUTE FUNCTION fm_attempt_fee_gate();
CREATE TRIGGER fm_pay_guard_t BEFORE INSERT OR UPDATE ON public.fm_payments FOR EACH ROW EXECUTE FUNCTION fm_pay_guard();
CREATE TRIGGER fm_int_guard_t BEFORE INSERT OR UPDATE ON public.fm_internships FOR EACH ROW EXECUTE FUNCTION fm_int_guard();

-- ===== row level security =====
alter table public.fm_tracks enable row level security;
alter table public.fm_subjects enable row level security;
alter table public.fm_units enable row level security;
alter table public.fm_lessons enable row level security;
alter table public.fm_questions enable row level security;
alter table public.fm_media enable row level security;
alter table public.fm_glossary enable row level security;
alter table public.fm_students enable row level security;
alter table public.fm_attempts enable row level security;
alter table public.fm_results enable row level security;
alter table public.fm_progress enable row level security;
alter table public.fm_topic_mastery enable row level security;
alter table public.fm_certificates enable row level security;
alter table public.fm_fee_plans enable row level security;
alter table public.fm_payments enable row level security;
alter table public.fm_internship_settings enable row level security;
alter table public.fm_partner_hospitals enable row level security;
alter table public.fm_internships enable row level security;

-- ===== policies =====
create policy t_adm on public.fm_tracks as permissive for all to authenticated using (sib_is_admin()) with check (sib_is_admin());
create policy t_sel on public.fm_tracks as permissive for select to authenticated using ((active OR sib_is_admin()));
create policy s_adm on public.fm_subjects as permissive for all to authenticated using (sib_is_admin()) with check (sib_is_admin());
create policy s_sel on public.fm_subjects as permissive for select to authenticated using (true);
create policy u_adm on public.fm_units as permissive for all to authenticated using (sib_is_admin()) with check (sib_is_admin());
create policy u_sel on public.fm_units as permissive for select to authenticated using (((status = 'published'::text) OR sib_is_admin()));
create policy l_adm on public.fm_lessons as permissive for all to authenticated using (sib_is_admin()) with check (sib_is_admin());
create policy l_sel on public.fm_lessons as permissive for select to authenticated using (((status = 'published'::text) OR sib_is_admin()));
create policy q_adm on public.fm_questions as permissive for all to authenticated using (sib_is_admin()) with check (sib_is_admin());   -- students have NO read access to questions/answers
create policy media_admin on public.fm_media as permissive for all to authenticated using (sib_is_admin()) with check (sib_is_admin());
create policy media_read on public.fm_media as permissive for select to authenticated using (true);
create policy gl_admin on public.fm_glossary as permissive for all to authenticated using (sib_is_admin()) with check (sib_is_admin());
create policy gl_read on public.fm_glossary as permissive for select to authenticated using (true);
create policy st_del on public.fm_students as permissive for delete to authenticated using ((user_id = auth.uid()));
create policy st_ins on public.fm_students as permissive for insert to authenticated with check ((user_id = auth.uid()));
create policy st_sel on public.fm_students as permissive for select to authenticated using (((user_id = auth.uid()) OR sib_is_admin() OR sib_inst_sees_academic(user_id)));
create policy st_upd on public.fm_students as permissive for update to authenticated using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
create policy at_sel on public.fm_attempts as permissive for select to authenticated using (((user_id = auth.uid()) OR sib_is_admin()));
create policy rs_sel on public.fm_results as permissive for select to authenticated using (((user_id = auth.uid()) OR sib_is_admin() OR sib_inst_sees_academic(user_id)));
create policy pg_sel on public.fm_progress as permissive for select to authenticated using (((user_id = auth.uid()) OR sib_is_admin()));
create policy tm_own on public.fm_topic_mastery as permissive for select to authenticated using (((user_id = ( SELECT auth.uid() AS uid)) OR sib_is_admin()));
create policy ce_sel on public.fm_certificates as permissive for select to authenticated using (((user_id = auth.uid()) OR sib_is_admin()));
create policy fee_plans_admin on public.fm_fee_plans as permissive for all to authenticated using (sib_is_admin()) with check (sib_is_admin());
create policy fee_plans_read on public.fm_fee_plans as permissive for select to authenticated using (true);
create policy pay_admin_update on public.fm_payments as permissive for update to authenticated using (sib_is_admin()) with check (sib_is_admin());
create policy pay_own_insert on public.fm_payments as permissive for insert to authenticated with check (((user_id = ( SELECT auth.uid() AS uid)) AND (status = 'pending'::text)));
create policy pay_own_select on public.fm_payments as permissive for select to authenticated using (((user_id = ( SELECT auth.uid() AS uid)) OR sib_is_admin()));
create policy ints_admin on public.fm_internship_settings as permissive for all to authenticated using (sib_is_admin()) with check (sib_is_admin());
create policy ints_read on public.fm_internship_settings as permissive for select to authenticated using (true);
create policy ph_admin on public.fm_partner_hospitals as permissive for all to authenticated using (sib_is_admin()) with check (sib_is_admin());
create policy ph_read on public.fm_partner_hospitals as permissive for select to authenticated using ((active OR sib_is_admin()));
create policy fi_insert on public.fm_internships as permissive for insert to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy fi_select on public.fm_internships as permissive for select to authenticated using (((user_id = ( SELECT auth.uid() AS uid)) OR sib_is_admin() OR fm_int_staff(institution_id)));
create policy fi_update on public.fm_internships as permissive for update to authenticated using (((user_id = ( SELECT auth.uid() AS uid)) OR sib_is_admin() OR fm_int_staff(institution_id))) with check (((user_id = ( SELECT auth.uid() AS uid)) OR sib_is_admin() OR fm_int_staff(institution_id)));

-- ===== table grants (as of the stable version) =====
-- anon has NO table grants on fm_* tables.
grant delete, insert, references, select, trigger, truncate, update on
  public.fm_tracks, public.fm_subjects, public.fm_units, public.fm_lessons, public.fm_questions, public.fm_glossary,
  public.fm_students, public.fm_attempts, public.fm_results, public.fm_progress, public.fm_topic_mastery, public.fm_certificates,
  public.fm_fee_plans, public.fm_payments, public.fm_internship_settings, public.fm_partner_hospitals, public.fm_internships
  to authenticated;
grant delete, insert, select, update on public.fm_media to authenticated;

-- ===== function privileges (as of the stable version) =====
revoke execute on function public.fm_attempt_fee_gate(), public.fm_int_guard(), public.fm_pay_guard() from public, anon, authenticated;
revoke execute on function public.fm_access_ok(uuid), public.fm_admin_stats(), public.fm_int_staff(uuid), public.fm_issue_certificate(),
  public.fm_my_access(), public.fm_my_mistakes(integer), public.fm_partner_list(), public.fm_start_attempt(text,uuid,uuid),
  public.fm_submit_attempt(uuid,jsonb) from public, anon;
grant execute on function public.fm_access_ok(uuid), public.fm_admin_stats(), public.fm_int_staff(uuid), public.fm_issue_certificate(),
  public.fm_my_access(), public.fm_my_mistakes(integer), public.fm_partner_list(), public.fm_start_attempt(text,uuid,uuid),
  public.fm_submit_attempt(uuid,jsonb) to authenticated;
revoke execute on function public.fm_apply_provider_payment(text,uuid,text,text,numeric) from public, anon, authenticated;  -- service_role only
grant execute on function public.sib_verify_fm_cert(text) to anon, authenticated;  -- public certificate verification
