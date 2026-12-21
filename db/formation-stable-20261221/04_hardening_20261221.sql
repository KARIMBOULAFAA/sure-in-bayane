-- Hardening applied AFTER the stable snapshot (migration formation_13_revoke_truncate), 2026-12-21.
-- Reason: signed-in users had TRUNCATE/REFERENCES/TRIGGER on fm_* tables. TRUNCATE ignores RLS.
-- The app never uses these privileges, so behaviour is unchanged.

-- APPLY
revoke truncate, references, trigger on
  public.fm_tracks, public.fm_subjects, public.fm_units, public.fm_lessons, public.fm_questions, public.fm_glossary,
  public.fm_students, public.fm_attempts, public.fm_results, public.fm_progress, public.fm_topic_mastery, public.fm_certificates,
  public.fm_fee_plans, public.fm_payments, public.fm_internship_settings, public.fm_partner_hospitals, public.fm_internships
  from authenticated;

-- ROLLBACK (returns to the exact stable state)
-- grant truncate, references, trigger on
--   public.fm_tracks, public.fm_subjects, public.fm_units, public.fm_lessons, public.fm_questions, public.fm_glossary,
--   public.fm_students, public.fm_attempts, public.fm_results, public.fm_progress, public.fm_topic_mastery, public.fm_certificates,
--   public.fm_fee_plans, public.fm_payments, public.fm_internship_settings, public.fm_partner_hospitals, public.fm_internships
--   to authenticated;
