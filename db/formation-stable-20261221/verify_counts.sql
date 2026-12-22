-- Run the SAME query on the source project and on the restored project; every line must match.
-- (Counts and md5 are computed by SQL on real rows, not by counting text lines in dump files.)
-- Source baseline taken 2026-12-21 is in the comments; numbers change if people use the site after that date, so re-run on the source right before comparing.
select 'auth.users' k, count(*)::text v from auth.users                                  -- 8
union all select 'auth.identities', count(*)::text from auth.identities                  -- 9
union all select 'auth.users md5(ids)', md5(string_agg(id::text,',' order by id)) from auth.users   -- d9e6b0aba17ea2c95ac5a794a8aeb784
union all select 'profiles', count(*)::text from public.profiles                         -- 8
union all select 'fm_questions', count(*)::text from public.fm_questions                 -- 156
union all select 'fm_questions md5', md5(string_agg(id::text||correct,',' order by id)) from public.fm_questions  -- 03c5333560574fa177e198805b05e7b2
union all select 'fm_lessons', count(*)::text from public.fm_lessons                     -- 12
union all select 'fm_lessons md5', md5(string_agg(id::text||coalesce(steps::text,''),',' order by id)) from public.fm_lessons  -- baea9da347858f0ecac9fdaf542d364e
union all select 'fm_glossary', count(*)::text from public.fm_glossary                   -- 34
union all select 'fm_subjects', count(*)::text from public.fm_subjects                   -- 6
union all select 'fm_students', count(*)::text from public.fm_students                   -- 1
union all select 'fm_attempts', count(*)::text from public.fm_attempts                   -- 11
union all select 'fm_results', count(*)::text from public.fm_results                     -- 6
union all select 'public tables', count(*)::text from pg_tables where schemaname='public'        -- 88
union all select 'public functions', count(*)::text from pg_proc where pronamespace='public'::regnamespace   -- 124
union all select 'public policies', count(*)::text from pg_policies where schemaname='public'    -- 222
union all select 'storage policies', count(*)::text from pg_policies where schemaname='storage' -- 27
union all select 'public triggers', count(*)::text from pg_trigger t join pg_class c on c.oid=t.tgrelid where not tgisinternal and c.relnamespace='public'::regnamespace  -- 45
union all select 'auth.users triggers', count(*)::text from pg_trigger where tgrelid='auth.users'::regclass and not tgisinternal  -- 2
union all select 'buckets', count(*)::text from storage.buckets                          -- 9
union all select 'realtime tables', count(*)::text from pg_publication_tables where pubname='supabase_realtime'  -- 8
union all select 'rls_off_public_tables', count(*)::text from pg_class c where c.relnamespace='public'::regnamespace and c.relkind='r' and not c.relrowsecurity  -- 0
order by 1;

-- ===== ALL-TABLES check (whole site, not only Formation). Run on source and restored project; results must be identical. =====
-- Baseline 2026-12-21 (changes if the site is used since): tables=88, total_rows=447, digest=c1ad213383574a93c1311e12478dde2f
-- (If the baseline differs only because the site was used, compare SOURCE vs RESTORED taken at the same moment.)
select count(*) as tables,
       sum(n) as total_rows,
       md5(string_agg(t||':'||n, ',' order by t)) as digest
from (
  select c.relname as t,
         (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from public.%I', c.relname), false, true, '')))[1]::text::bigint as n
  from pg_class c where c.relnamespace='public'::regnamespace and c.relkind='r'
) x;

-- ===== auth.users duplication/completeness check (expected 8 rows, md5 of ids d9e6b0aba17ea2c95ac5a794a8aeb784 at baseline) =====
select count(*) as users, count(distinct id) as distinct_ids, md5(string_agg(id::text, ',' order by id)) as ids_md5 from auth.users;
-- auth.identities baseline 2026-12-22: 9 rows (google 7, email 2), md5 of ids 33d118e231e3c8e9c239e413b6201729
select count(*) as identities, count(distinct id) as distinct_ids, md5(string_agg(id::text, ',' order by id)) as ids_md5 from auth.identities;

-- ===== Sequences (identity/serial): last_value must be >= max of its column. Compare source vs restored (informational). =====
select sequencename, last_value from pg_sequences where schemaname='public' order by 1;

-- ===== Role settings (system roles only on this project; informational, new projects may differ slightly) =====
select rolname, rolcanlogin, rolbypassrls, rolconfig from pg_roles
where rolname in ('anon','authenticated','authenticator','postgres','service_role') order by 1;

