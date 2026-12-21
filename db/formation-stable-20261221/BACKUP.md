# SIB: real backup (outside the Supabase project)

Project: free plan, no automatic backups. DB size about 20 MB, 8 auth users, 9 storage buckets (10 files, about 2 MB), 1 edge function (`paddle-webhook`), no custom DB roles, extensions: pg_stat_statements, uuid-ossp, pgcrypto, supabase_vault.

Source: https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore and https://supabase.com/docs/reference/cli/supabase-db-dump

## 0. Prerequisites
- Docker Desktop running (the CLI runs pg_dump in a container).
- Latest Supabase CLI: `supabase --version`, then update (`brew upgrade supabase` / `scoop update supabase` / `npm i -g supabase@latest`). The flags below exist in current CLI versions (`--role-only`, `--data-only`, `--use-copy`, `-x`).
- Use the SESSION POOLER connection string (Dashboard, Connect). The password is the database password.

## 1. Keep the connection string out of chat, files and history
macOS / Linux (bash or zsh):
```
read -rs SIB_DB_URL && export SIB_DB_URL     # paste the URL, nothing is echoed, then press Enter
```
Windows PowerShell:
```
$s = Read-Host "DB URL" -AsSecureString
$env:SIB_DB_URL = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))
```
The variable only lives in that terminal window. When finished: close the window, and reset the DB password in Dashboard, Database, Settings.

## 2. Dump (use a new empty folder, e.g. sib-backup-2026-12-21)
```
supabase db dump --db-url "$SIB_DB_URL" -f roles.sql --role-only
supabase db dump --db-url "$SIB_DB_URL" -f schema.sql
supabase db dump --db-url "$SIB_DB_URL" -f data.sql --use-copy --data-only -x "storage.buckets_vectors" -x "storage.vector_indexes"
```
(PowerShell: use `$env:SIB_DB_URL` instead of `"$SIB_DB_URL"`.)

## 3. Check the dump really contains what we need
The CLI reference says the default dump excludes the managed schemas auth and storage. The official guide implies the data file includes their rows, but this must be verified, not assumed:
```
grep -c "COPY \"auth\".\"users\"\|COPY auth.users" data.sql
grep -c "fm_questions" data.sql schema.sql
grep -c "fm_lessons" data.sql
```
- fm_* tables and `public` data must appear in schema.sql and data.sql.
- If auth.users rows are NOT in data.sql, make an extra file:
  `supabase db dump --db-url "$SIB_DB_URL" -f auth_storage_data.sql --use-copy --data-only --schema auth,storage`
  (the official guide uses `--schema <name>` for `supabase_migrations` the same way; if the CLI refuses a schema, tell me the exact error.)
- Expected: 8 users, 18 `fm_*` tables, 156 questions, 12 lessons.

## 4. What the dump does NOT contain, and what to do
| Item | In dump? | Action |
|---|---|---|
| fm_* tables, lessons, questions, results (public schema) | yes (schema.sql + data.sql) | verify counts (step 3) |
| Functions, triggers, RLS policies, grants of public | yes (schema.sql); also in `db/formation-stable-20261221/02,03` | none |
| Custom DB roles | none exist in this project (checked) | `roles.sql` is still saved for safety |
| auth users (emails, password hashes) | to verify (step 3) | extra dump if missing. Contains sensitive data |
| Triggers on auth.users (`on_auth_user_created`, `sib_new_member`) | NO (auth schema) | `05_auth_storage_realtime_extras.sql`. Without it new sign-ups get no profile |
| Storage bucket definitions and the 27 storage.objects policies | NO | `05_auth_storage_realtime_extras.sql` |
| Realtime publication (8 tables) | NO | `05_auth_storage_realtime_extras.sql` |
| Storage FILE contents (10 files, about 2 MB) | NO (a DB backup only has metadata) | Dashboard, Storage, download each bucket's files. `verification-docs` holds a personal document |
| Edge function `paddle-webhook` | NO | Dashboard, Edge Functions, Download (zip). The secret `PADDLE_WEBHOOK_SECRET` cannot be read back: keep it in your password manager or re-create from Paddle |
| Auth settings (providers, Site URL and redirect URLs, email templates, SMTP, password rules) | NO | Take screenshots of Dashboard, Authentication, every tab |
| API URL and keys | n/a | A NEW project has new URL and keys: update SUPABASE_URL and SUPABASE_KEY in the HTML files |
| Project (dashboard) settings | NO | screenshot Settings pages |

## 5. Store the files safely
- These files contain emails, password hashes and a verification document: treat as confidential. Do NOT commit to GitHub (even private), do not email, do not send in chat.
- Encrypt before storing: `7-Zip` (AES-256, set a password) or `gpg -c sib-backup-2026-12-21.zip`. Keep the password in a password manager, not next to the file.
- Keep 2 copies in 2 places (e.g. encrypted USB drive and encrypted cloud folder).
- Name with the date; repeat before every important change and weekly during the pilot.

## 6. Prove the backup restores (required before the real test)
Create a SECOND free Supabase project (the free plan allows 2), then follow the restore steps of the official guide:
1. In the new project enable the same extensions (uuid-ossp, pgcrypto, supabase_vault, pg_stat_statements).
2. New project, Connect, session pooler string into `SIB_DB_URL_NEW` (same hidden-input method).
3. ```
   psql --single-transaction --variable ON_ERROR_STOP=1 --file roles.sql --file schema.sql --command 'SET session_replication_role = replica' --file data.sql --dbname "$SIB_DB_URL_NEW"
   ```
   If you get `supabase_admin` owner errors: comment out the lines `ALTER ... OWNER TO "supabase_admin"` in schema.sql (official troubleshooting).
   If you get a `cli_login_postgres` grant error, follow the official note for roles.sql.
4. Run `05_auth_storage_realtime_extras.sql` in the SQL editor of the new project (note: `ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;` must be run BEFORE restoring schema.sql if you want the exact table grants; see the CLI reference note on privilege migration).
5. Verify in the new project:
   ```sql
   select count(*) from auth.users;                      -- 8
   select count(*) from public.fm_questions;             -- 156
   select count(*) from public.fm_lessons;               -- 12
   select count(*) from pg_policies where tablename like 'fm\_%';   -- 34
   select count(*) from pg_trigger where tgrelid='auth.users'::regclass and not tgisinternal;  -- 2
   select relrowsecurity from pg_class where relname='fm_questions';  -- true
   ```
6. Upload the downloaded storage files to the new buckets (Dashboard) and test one sign-up (a profile row must appear).
7. When done, delete the second project or keep it paused. The restore test PASSES only if the checks above match.

Limits of this guide: it was assembled from the official docs and from catalog queries of the live project. I could not run the dump or a restore from here, so the first real proof is your restore test in step 6.
