-- SIB Formation: tables (state at commit 9a2d4e8 / 2026-12-21)
-- Requires existing: auth.users, public.profiles, public.institutions, public.institution_members,
-- public.institution_applications, public.institution_posts, public.sib_admins.
-- Order matters for foreign keys; constraints are added in 03_constraints_triggers_policies_grants.sql

create table if not exists public.fm_tracks (
  id uuid not null default gen_random_uuid(),
  slug text not null,
  name_ar text not null,
  name_fr text,
  active boolean not null default true,
  "position" integer not null default 0
);
create table if not exists public.fm_subjects (
  id uuid not null default gen_random_uuid(),
  track_id uuid not null,
  slug text not null,
  name_ar text not null,
  name_fr text,
  "position" integer not null default 0,
  cert_required boolean not null default true
);
create table if not exists public.fm_units (
  id uuid not null default gen_random_uuid(),
  subject_id uuid not null,
  title_ar text not null,
  title_fr text,
  "position" integer not null default 0,
  status text not null default 'published'::text
);
create table if not exists public.fm_lessons (
  id uuid not null default gen_random_uuid(),
  unit_id uuid not null,
  title_ar text not null,
  title_fr text,
  body text,
  video_url text,
  "position" integer not null default 0,
  status text not null default 'published'::text,
  reviewed boolean not null default false,
  steps jsonb,
  cards jsonb,
  objectives jsonb,
  topic text,
  minutes integer,
  reviewer_name text,
  reviewed_at date,
  refs jsonb
);
create table if not exists public.fm_questions (
  id uuid not null default gen_random_uuid(),
  subject_id uuid not null,
  lesson_id uuid,
  purpose text not null,
  lang text not null default 'fr'::text,
  stem text not null,
  opt_a text not null,
  opt_b text not null,
  opt_c text not null,
  opt_d text not null,
  correct text not null,
  explanation text,
  difficulty integer not null default 2,
  status text not null default 'active'::text,
  created_by uuid default auth.uid(),
  created_at timestamp with time zone not null default now(),
  notes jsonb,
  topic text,
  cog_level text
);
create table if not exists public.fm_media (
  id uuid not null default gen_random_uuid(),
  lesson_id uuid not null,
  kind text not null default 'image'::text,
  url text not null,
  title_ar text,
  caption_ar text,
  author text not null,
  license text not null,
  source_url text not null,
  "position" integer not null default 1,
  created_at timestamp with time zone not null default now()
);
create table if not exists public.fm_glossary (
  id uuid not null default gen_random_uuid(),
  term_fr text not null,
  term_ar text not null,
  term_en text,
  definition_ar text,
  subject_slug text,
  created_at timestamp with time zone not null default now()
);
create table if not exists public.fm_students (
  user_id uuid not null default auth.uid(),
  track_id uuid not null,
  study_level text,
  goal text,
  hours_per_week integer not null default 6,
  created_at timestamp with time zone not null default now()
);
create table if not exists public.fm_attempts (
  id uuid not null default gen_random_uuid(),
  user_id uuid not null,
  kind text not null,
  subject_id uuid,
  lesson_id uuid,
  question_ids uuid[] not null,
  started_at timestamp with time zone not null default now(),
  submitted_at timestamp with time zone,
  correct integer,
  total integer,
  passed boolean,
  breakdown jsonb,
  answers jsonb
);
create table if not exists public.fm_results (
  user_id uuid not null,
  subject_id uuid not null,
  pct integer not null,
  attempt_id uuid,
  updated_at timestamp with time zone not null default now()
);
create table if not exists public.fm_progress (
  user_id uuid not null,
  lesson_id uuid not null,
  completed_at timestamp with time zone not null default now(),
  quiz_pct integer
);
create table if not exists public.fm_topic_mastery (
  user_id uuid not null,
  topic text not null,
  correct integer not null default 0,
  total integer not null default 0,
  updated_at timestamp with time zone not null default now()
);
create table if not exists public.fm_certificates (
  id uuid not null default gen_random_uuid(),
  user_id uuid not null,
  track_id uuid not null,
  recipient_name text,
  overall_pct integer not null,
  code text not null,
  issued_on date not null default CURRENT_DATE
);
create table if not exists public.fm_fee_plans (
  kind text not null,
  amount_mad numeric(10,2) not null default 0,
  period_days integer not null default 30,
  note text,
  updated_at timestamp with time zone not null default now()
);
create table if not exists public.fm_payments (
  id uuid not null default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  kind text not null,
  amount_mad numeric(10,2) not null default 0,
  status text not null default 'pending'::text,
  reference text,
  created_at timestamp with time zone not null default now(),
  confirmed_at timestamp with time zone,
  period_end timestamp with time zone,
  provider text,
  provider_ref text
);
create table if not exists public.fm_internship_settings (
  id integer not null default 1,
  fee_mad numeric(10,2) not null default 0,
  duration_days integer not null default 30,
  note text,
  updated_at timestamp with time zone not null default now(),
  payment_provider text
);
create table if not exists public.fm_partner_hospitals (
  institution_id uuid not null,
  active boolean not null default true,
  price_mad numeric(10,2),
  payout_mad numeric(10,2),
  note text,
  created_at timestamp with time zone not null default now()
);
create table if not exists public.fm_internships (
  id uuid not null default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  institution_id uuid not null,
  specialty text,
  preferred_start date,
  message text,
  status text not null default 'requested'::text,
  fee_mad numeric(10,2) not null default 0,
  fee_status text not null default 'unpaid'::text,
  fee_reference text,
  payout_mad numeric(10,2) not null default 0,
  payout_status text not null default 'pending'::text,
  start_date date,
  end_date date,
  hospital_note text,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  fee_provider text,
  fee_provider_ref text
);

-- column added to an existing (non-fm) table by the Formation work:
alter table public.institution_applications add column if not exists academic_shared boolean not null default false;
