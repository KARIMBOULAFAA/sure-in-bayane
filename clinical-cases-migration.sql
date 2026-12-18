-- SIB Clinical Cases: tables, RLS, private storage bucket.
-- NOT YET APPLIED. Review, back up, then run in Supabase -> SQL Editor.
-- Depends on existing: public.profiles, public.verification_levels, public.sib_is_admin().

-- Who may post cases and comment: members with an active professional verification
-- (students can read and learn, but cannot post or comment).
create or replace function public.sib_can_contribute()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.verification_levels v
    where v.user_id = auth.uid()
      and v.level in ('doctor','resident','professor','researcher','pharmacist','dentist','nurse','biologist')
      and (v.expires_at is null or v.expires_at > now())
  );
$$;
revoke all on function public.sib_can_contribute() from public, anon;
grant execute on function public.sib_can_contribute() to authenticated;

create table if not exists public.clinical_cases (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 5 and 160),
  specialty text not null,
  case_type text not null default 'diagnostic' check (case_type in ('diagnostic','rare','teaching','therapeutic')),
  summary text not null check (char_length(summary) between 10 and 500),
  details text not null check (char_length(details) between 10 and 6000),
  patient_age int check (patient_age between 0 and 120),
  patient_sex text check (patient_sex in ('female','male')),
  question text not null check (char_length(question) between 5 and 1000),
  requested_specialties text[] not null default '{}',
  status text not null default 'open' check (status in ('open','closed')),
  deidentified_confirmed boolean not null check (deidentified_confirmed),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.clinical_case_images (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.clinical_cases(id) on delete cascade,
  uploader_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null,
  exam_type text not null default 'other' check (exam_type in ('xray','ct','mri','echo','ecg','other')),
  caption text,
  created_at timestamptz not null default now()
);

create table if not exists public.clinical_case_refs (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.clinical_cases(id) on delete cascade,
  added_by uuid not null references auth.users(id) on delete cascade,
  title text not null,
  url text not null check (url ~* '^https://'),
  source text not null default 'other' check (source in ('pubmed','europepmc','ncbi','crossref','other')),
  created_at timestamptz not null default now()
);

create table if not exists public.clinical_case_comments (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.clinical_cases(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  parent_id uuid references public.clinical_case_comments(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

create table if not exists public.clinical_comment_likes (
  comment_id uuid not null references public.clinical_case_comments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (comment_id, user_id)
);

create table if not exists public.clinical_case_saves (
  case_id uuid not null references public.clinical_cases(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (case_id, user_id)
);

create table if not exists public.clinical_case_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  case_id uuid references public.clinical_cases(id) on delete cascade,
  comment_id uuid references public.clinical_case_comments(id) on delete cascade,
  reason text not null check (char_length(reason) between 3 and 1000),
  created_at timestamptz not null default now(),
  check (case_id is not null or comment_id is not null)
);

-- Access log for case images (who opened which file).
create table if not exists public.clinical_access_log (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  case_id uuid not null,
  action text not null,
  created_at timestamptz not null default now()
);

create index if not exists clinical_cases_created_idx on public.clinical_cases (created_at desc);
create index if not exists clinical_cases_specialty_idx on public.clinical_cases (specialty);
create index if not exists clinical_comments_case_idx on public.clinical_case_comments (case_id, created_at);
create index if not exists clinical_images_case_idx on public.clinical_case_images (case_id);

-- Row level security
alter table public.clinical_cases enable row level security;
alter table public.clinical_case_images enable row level security;
alter table public.clinical_case_refs enable row level security;
alter table public.clinical_case_comments enable row level security;
alter table public.clinical_comment_likes enable row level security;
alter table public.clinical_case_saves enable row level security;
alter table public.clinical_case_reports enable row level security;
alter table public.clinical_access_log enable row level security;

revoke all on public.clinical_cases, public.clinical_case_images, public.clinical_case_refs,
  public.clinical_case_comments, public.clinical_comment_likes, public.clinical_case_saves,
  public.clinical_case_reports, public.clinical_access_log from anon, public;
grant select, insert, update, delete on public.clinical_cases, public.clinical_case_images,
  public.clinical_case_refs, public.clinical_case_comments to authenticated;
grant select, insert, delete on public.clinical_comment_likes, public.clinical_case_saves to authenticated;
grant insert on public.clinical_case_reports, public.clinical_access_log to authenticated;

-- Cases: any signed-in member reads; verified professionals post; owner (or admin) edits/deletes.
drop policy if exists "cc read" on public.clinical_cases;
create policy "cc read" on public.clinical_cases for select to authenticated using (true);
drop policy if exists "cc insert" on public.clinical_cases;
create policy "cc insert" on public.clinical_cases for insert to authenticated
  with check (author_id = (select auth.uid()) and public.sib_can_contribute());
drop policy if exists "cc update" on public.clinical_cases;
create policy "cc update" on public.clinical_cases for update to authenticated
  using (author_id = (select auth.uid()) or public.sib_is_admin())
  with check (author_id = (select auth.uid()) or public.sib_is_admin());
drop policy if exists "cc delete" on public.clinical_cases;
create policy "cc delete" on public.clinical_cases for delete to authenticated
  using (author_id = (select auth.uid()) or public.sib_is_admin());

-- Images / references
drop policy if exists "cci read" on public.clinical_case_images;
create policy "cci read" on public.clinical_case_images for select to authenticated using (true);
drop policy if exists "cci insert" on public.clinical_case_images;
create policy "cci insert" on public.clinical_case_images for insert to authenticated
  with check (uploader_id = (select auth.uid()) and exists
    (select 1 from public.clinical_cases c where c.id = case_id and c.author_id = (select auth.uid())));
drop policy if exists "cci delete" on public.clinical_case_images;
create policy "cci delete" on public.clinical_case_images for delete to authenticated
  using (uploader_id = (select auth.uid()) or public.sib_is_admin());

drop policy if exists "ccr read" on public.clinical_case_refs;
create policy "ccr read" on public.clinical_case_refs for select to authenticated using (true);
drop policy if exists "ccr insert" on public.clinical_case_refs;
create policy "ccr insert" on public.clinical_case_refs for insert to authenticated
  with check (added_by = (select auth.uid()) and public.sib_can_contribute());
drop policy if exists "ccr delete" on public.clinical_case_refs;
create policy "ccr delete" on public.clinical_case_refs for delete to authenticated
  using (added_by = (select auth.uid()) or public.sib_is_admin());

-- Comments: verified professionals write; authors/admin delete; closed cases take no new comments.
drop policy if exists "ccm read" on public.clinical_case_comments;
create policy "ccm read" on public.clinical_case_comments for select to authenticated using (true);
drop policy if exists "ccm insert" on public.clinical_case_comments;
create policy "ccm insert" on public.clinical_case_comments for insert to authenticated
  with check (author_id = (select auth.uid()) and public.sib_can_contribute()
    and exists (select 1 from public.clinical_cases c where c.id = case_id and c.status = 'open'));
drop policy if exists "ccm update" on public.clinical_case_comments;
create policy "ccm update" on public.clinical_case_comments for update to authenticated
  using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
drop policy if exists "ccm delete" on public.clinical_case_comments;
create policy "ccm delete" on public.clinical_case_comments for delete to authenticated
  using (author_id = (select auth.uid()) or public.sib_is_admin());

-- Likes, saves, reports, access log
drop policy if exists "ccl read" on public.clinical_comment_likes;
create policy "ccl read" on public.clinical_comment_likes for select to authenticated using (true);
drop policy if exists "ccl insert" on public.clinical_comment_likes;
create policy "ccl insert" on public.clinical_comment_likes for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "ccl delete" on public.clinical_comment_likes;
create policy "ccl delete" on public.clinical_comment_likes for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "ccs read" on public.clinical_case_saves;
create policy "ccs read" on public.clinical_case_saves for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "ccs insert" on public.clinical_case_saves;
create policy "ccs insert" on public.clinical_case_saves for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "ccs delete" on public.clinical_case_saves;
create policy "ccs delete" on public.clinical_case_saves for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "ccrep insert" on public.clinical_case_reports;
create policy "ccrep insert" on public.clinical_case_reports for insert to authenticated with check (reporter_id = (select auth.uid()));
drop policy if exists "ccrep admin read" on public.clinical_case_reports;
create policy "ccrep admin read" on public.clinical_case_reports for select to authenticated using (public.sib_is_admin());
grant select on public.clinical_case_reports to authenticated;

drop policy if exists "ccal insert" on public.clinical_access_log;
create policy "ccal insert" on public.clinical_access_log for insert to authenticated with check (user_id = (select auth.uid()));

-- Private storage bucket (images + PDFs, 15 MB). Opened only through short-lived signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('clinical-case-files', 'clinical-case-files', false, 15728640,
  array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 15728640,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf'];

-- File path convention: <author uid>/<case id>/<file name>
drop policy if exists "ccf read" on storage.objects;
create policy "ccf read" on storage.objects for select to authenticated
  using (bucket_id = 'clinical-case-files');
drop policy if exists "ccf insert" on storage.objects;
create policy "ccf insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'clinical-case-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.sib_can_contribute());
drop policy if exists "ccf delete" on storage.objects;
create policy "ccf delete" on storage.objects for delete to authenticated
  using (bucket_id = 'clinical-case-files'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or public.sib_is_admin()));
