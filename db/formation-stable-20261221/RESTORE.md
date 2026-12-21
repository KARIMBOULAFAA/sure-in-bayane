# SIB Formation: stable version 2026-12-21 (restore guide)

## What is the "stable version"
| Part | Where | Notes |
|---|---|---|
| Site code | git branch `formation-pilot-v1-stable` = commit `9a2d4e8` (same as `main` on 2026-12-21) | Frozen. Never push to it. |
| Database structure | `db/formation-stable-20261221/*.sql` (this folder, branch `formation-stable-restore`) | Tables, functions, triggers, RLS policies, constraints, grants. |
| Database data | Postgres schema `fm_stable_20261221` (same Supabase project) | Copy of the 18 `fm_*` tables (questions, lessons, glossary, settings, students...). Inaccessible to the app (RLS on, no grants). |
| Older data copy | schema `fm_backup_20261221` | Taken before the pilot phase (cert scope change). |

Important limit: the data copies live in the SAME Supabase project. They protect against bad edits, not against losing the project. For that, use Supabase's own backups (Dashboard, Database, Backups) or `pg_dump`; I cannot export them from here.

The files do not contain data. `public.sib_is_admin`, `sib_inst_role`, `sib_inst_can_kind`, `sib_inst_sees_academic` are shared with the rest of the site: re-run them only if they were lost.

## Scenario A: a code change broke the site
```
git checkout main
git revert <bad-commit>        # or: git reset --hard formation-pilot-v1-stable  (then force push, only if you accept losing newer commits)
git push origin main
```

## Scenario B: wrong content (lessons, questions, glossary, settings)
Run in the Supabase SQL editor. Example for questions (repeat per table; students' tables are not touched):
```sql
begin;
delete from public.fm_questions;
insert into public.fm_questions select * from fm_stable_20261221.fm_questions;
commit;
```
Content tables: fm_tracks, fm_subjects, fm_units, fm_lessons, fm_questions, fm_media, fm_glossary, fm_fee_plans, fm_internship_settings, fm_partner_hospitals.
Order for deleting/inserting (foreign keys): tracks, subjects, units, lessons, then questions, media. Do NOT restore student tables (fm_students, fm_attempts, fm_results, fm_progress, fm_topic_mastery, fm_certificates, fm_payments, fm_internships) after real students exist: that would erase their progress.

## Scenario C: a function/policy/permission was changed by mistake
Re-run the relevant statement from `02_functions.sql` (functions use `create or replace`, safe to re-run) or from `03_constraints_triggers_policies_grants.sql`:
- policy: `drop policy if exists <name> on public.<table>;` then its `create policy`.
- grants: re-run the grant/revoke block at the end of file 03.
- The only change after the snapshot is `04_hardening_20261221.sql` (has its own rollback).

## Scenario D: rebuilding the Formation database from zero (new project)
1. The base site schema must exist first (auth.users, profiles, institutions, institution_members, institution_applications, institution_posts, sib_admins).
2. Run in order: `01_tables.sql`, `02_functions.sql`, `03_constraints_triggers_policies_grants.sql`, `04_hardening_20261221.sql`.
3. Load the data (tables listed in scenario B) from your Supabase backup/dump.
4. Verify: all 18 `fm_*` tables have RLS enabled; `anon` has no grants on them; students cannot select from `fm_questions`.

## Reference test (rolled-back SQL) after any restore
Register a test user, take placement, pass anatomy + physiology exams and the semester exam, issue a certificate; verify a second user sees none of the first user's rows; verify the client cannot insert `confirmed` payments.

## Account deletion
Deleting a user in `auth.users` cascades to every `fm_*` table that holds personal data (students, attempts, results, progress, mastery, certificates, payments, internships) and to `profiles`. Tested 2026-12-21: 0 rows left. There is no delete-account button yet. Before using it with real payments, decide a retention period for payment records.
