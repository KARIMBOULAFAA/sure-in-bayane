# SIB: real backup outside the Supabase project (v2, corrected 2026-12-21)

Project facts (checked 2026-12-21): free plan (no automatic backups), DB about 20 MB, 8 auth users, 88 public tables, 9 storage buckets with 10 files (about 2 MB), 1 edge function (`paddle-webhook`), NO custom DB roles, extensions: pg_stat_statements, uuid-ossp, pgcrypto, supabase_vault (vault has 0 secrets).

Sources: Supabase docs (CLI reference `supabase db dump`, global flags, "Backup and Restore using the CLI", "Database Backups"). The guide page still shows `--db-url`; the CLI reference for v3 says `--linked`, `--project-ref`, `--db-url` and `--local` still work in v3 but are deprecated and removed in v4, and tells you to use `--remote`.

## 0. CLI version
- Use a STABLE v3 release: v3.3.0 (2026-11-23) is the newest stable I could confirm. Do not use pre-releases (`v3.x-beta`, `v4.0.0-next`).
- Check: `supabase --version`, then `supabase db dump --help`. The help text of YOUR installed version is the final authority; if a flag below is not listed there, stop and tell me the exact help output.
- Docker Desktop must be running.
- If you are stuck on a v2 CLI, replace `--remote="$URL"` with `--db-url "$URL"` (older syntax, deprecated).

## 1. Connection string without exposing it
`--remote` takes an optional value, so the value must be attached with `=` (`--remote="..."`).
The docs say that for `--remote=<url>` a direct connection is preferred; on the free plan the direct host needs IPv6. If direct fails, use the session pooler string.

macOS / Linux:
```
read -rs SIB_DB_URL && export SIB_DB_URL      # paste, nothing is shown, press Enter
```
Windows PowerShell:
```
$s = Read-Host "DB URL" -AsSecureString
$env:SIB_DB_URL = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))
```
Use `"$env:SIB_DB_URL"` instead of `"$SIB_DB_URL"` in PowerShell. Afterwards close the window and reset the DB password (Dashboard, Database, Settings). Never put the URL in a file, in git, or in chat.

## 2. Dump (new empty folder, e.g. `sib-backup-2026-12-21`)
```
supabase db dump --remote="$SIB_DB_URL" -f roles.sql  --role-only
supabase db dump --remote="$SIB_DB_URL" -f schema.sql
supabase db dump --remote="$SIB_DB_URL" -f data.sql   --use-copy --data-only -x "storage.buckets_vectors" -x "storage.vector_indexes"
supabase db dump --remote="$SIB_DB_URL" -f auth_data.sql --use-copy --data-only --schema auth -x "auth.schema_migrations"
```
Why the 4th command: the reference says the default dump ignores `auth` and `storage`; the official guide implies the data file includes auth rows. I cannot confirm which one your CLI does, so auth data is dumped explicitly.
Presence test: DO NOT rely on grep (COPY may be quoted or not, schema-qualified or not). The reliable test is by STATE, in the target database, right after `data.sql` was loaded (section 5, step 3): compare the real row counts of the auth tables (expected `auth.users`=8, `auth.identities`=9). Text check, only as an extra hint: list every COPY line and read it: `grep -n -i '^COPY' data.sql | grep -i auth` (PowerShell: `Select-String -Path data.sql -Pattern '^COPY' | Where-Object { $_.Line -match 'auth' }`); an empty result is NOT proof of anything, the SQL state check decides.
- Storage: do NOT dump `storage.objects` rows (metadata without files would be orphan rows). Buckets and policies come from `05_auth_storage_realtime_extras.sql`.
- Roles: this project has none; `roles.sql` will be nearly empty. Custom role passwords would never be exported.

Real record counts are verified ONLY by SQL after restore (section 5), with `verify_counts.sql`.

## 3. What is not in the dump and where it is documented
| Item | Where |
|---|---|
| Triggers on `auth.users` (profile creation), 27 storage policies, bucket definitions, realtime publication (8 tables) | `05_auth_storage_realtime_extras.sql` (captured from the live project) |
| Storage FILES (10) | Dashboard, Storage, download. Keep encrypted (section 4). Never restore `verification-docs` into a test project |
| Edge function `paddle-webhook` | source copy in `edge-functions/paddle-webhook/index.ts` (contains no secret). Deployed with verify_jwt=false (authenticated by the Paddle signature). Re-deploy from Dashboard (Edge Functions) or `supabase functions deploy paddle-webhook --no-verify-jwt` |
| Secrets: `PADDLE_WEBHOOK_SECRET` (and the Paddle API keys, if any) | NOT in SQL or GitHub. Keep only in a password manager and in Dashboard, Edge Functions, Secrets of the project. They cannot be read back from Supabase. `SUPABASE_URL` and the service key are injected automatically |
| Auth settings: providers, Site URL, redirect URLs, email templates, SMTP, password rules/leaked-password protection, rate limits, sessions | screenshots of every tab of Dashboard, Authentication (they are not exported by any dump). Do not screenshot SMTP passwords |
| Realtime settings | publication list is in file 05; also screenshot Dashboard, Realtime, Settings |
| API keys and URL | a new project gets new ones; the HTML files hardcode `SUPABASE_URL` and the publishable key |
| Database webhooks, cron | none found in this project (no `cron` schema) |

Repository check done 2026-12-21: no secret keys (`sb_secret_`, service role JWT, Paddle secret) appear in the repo or in the SQL files; vault has 0 secrets.

## 4. Storing the files
- Contents: user emails, password hashes, personal verification document, applications: confidential. Do not commit to GitHub (even private), do not email, do not send in chat.
- Put everything in one folder, then encrypt (7-Zip AES-256 with a password, or `gpg -c`). Keep the password in a password manager, not next to the archive.
- Storage files (especially `verification-docs`): download only into the encrypted archive; delete the plain copies afterwards.
- 2 copies in 2 different places. Repeat before important changes and weekly during the pilot.

## 5. Restore test in a second, isolated project (does not touch the live site)
Use a NEW free project (private use only). The live site keeps pointing to the old project; nothing in git changes.
0. **Permission probe BEFORE anything else (10 seconds, changes nothing).** On the new empty project, through the same connection string you will use for the restore (direct connection first; session pooler if your network has no IPv6):
   ```
   psql "$SIB_DB_URL_NEW" -c "begin; set local session_replication_role = replica; show session_replication_role; rollback;"
   ```
   Expected output: `replica`. Facts I verified on the live project (read only): role `postgres` is NOT superuser (createrole, createdb, bypassrls only); `has_parameter_privilege('postgres','session_replication_role','SET')` returns false; a `set_config` attempt through my admin tool was refused ("permission denied to set parameter"); BUT `session_replication_role` is listed in the project's `supautils.privileged_role_allowed_configs`, which is how Supabase lets `postgres` set it in a normal psql session. My tool uses a different path, so my test is inconclusive: your probe decides. If it prints an error: DO NOT continue; send me the exact error text. (Safe by design: with `ON_ERROR_STOP=1` + `--single-transaction`, a refused SET aborts and rolls back the whole restore, nothing is half loaded.) Prepared fallback if refused (I write it only if needed): per-table `ALTER TABLE ... DISABLE TRIGGER USER` before the data and `ENABLE TRIGGER USER` after.
   Same session: `SET` and `--file data.sql` are in the SAME `psql` process and the same single transaction, so they share one PostgreSQL session by construction. Do not split them into two psql calls. Do not use the transaction pooler (port 6543) for this: use direct connection or the session pooler (port 5432).
   **roles.sql:** the live project has NO custom roles (only Supabase system roles: anon, authenticated, authenticator, service_role, supabase_*, pgbouncer, dashboard_user, postgres). A new project already has all of them, so any `CREATE ROLE` for them would fail with "already exists" and abort the single transaction. Therefore: open `roles.sql` first (`grep -n -i -E '^(CREATE|DROP) ROLE' roles.sql`). If it has any CREATE/DROP ROLE line, remove it. If only `ALTER ROLE ... SET ...` lines remain (timeouts), they are harmless but optional; the safest choice is NOT to run `roles.sql` at all (keep it as archive). The restore command in step 3 then starts at `schema.sql`.
1. Create the project. Enable the same extensions: uuid-ossp, pgcrypto, supabase_vault, pg_stat_statements.
2. Before the schema: run once `ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;` (CLI reference, "Note on Privilege Migration"), so table grants are not widened.
3. Restore (new project's session pooler string in `SIB_DB_URL_NEW`). Exact order of execution:
   - A. `schema.sql` (`roles.sql` skipped or cleaned, see step 0), B. `SET session_replication_role = replica` (triggers off, same session), C. `data.sql`. All in ONE transaction:
   ```
   psql --single-transaction --variable ON_ERROR_STOP=1 --file schema.sql --command 'SET session_replication_role = replica' --file data.sql --dbname "$SIB_DB_URL_NEW"
   ```
   How it behaves: `psql` runs the `--file/--command` items strictly in the order written. `--single-transaction` wraps them in one BEGIN/COMMIT: either everything is applied or nothing (a failed restore leaves the project empty, never half-filled). `ON_ERROR_STOP=1` makes psql stop at the FIRST error (without it psql continues after errors and, inside the transaction, the transaction would be aborted anyway and then report a confusing cascade). `replica` setting is session-level and lasts until the end of that psql run; it is not stored in the database. If the command fails: fix the cause and just run it again (the project is still empty because of the rollback).
   - E. State check (decides whether `auth_data.sql` is needed):
   ```
   psql "$SIB_DB_URL_NEW" -c "select (select count(*) from auth.users) users, (select count(*) from auth.identities) identities"
   ```
   If users=8 and identities=9, auth was already inside `data.sql`: do NOT restore `auth_data.sql`. If both are 0, restore it once. If only one of them is filled, stop and send me the numbers (do not guess):
   ```
   psql --single-transaction --variable ON_ERROR_STOP=1 --command 'SET session_replication_role = replica' --file auth_data.sql --dbname "$SIB_DB_URL_NEW"
   ```
   Known official fixes: owner errors for `supabase_admin` (comment out those `ALTER ... OWNER TO` lines in schema.sql); `cli_login_postgres` grant error (edit roles.sql as in the official note).
   `session_replication_role = replica` disables triggers during the load, so profiles come from the data and are not created twice.
4. Run `05_auth_storage_realtime_extras.sql` (after the data load, so the auth triggers do not fire during the load), as ONE transaction so the drop+recreate has no gap: `psql --single-transaction --variable ON_ERROR_STOP=1 --file 05_auth_storage_realtime_extras.sql --dbname "$SIB_DB_URL_NEW"`. NEVER run this file on the live project: it is only for an empty restored project (on the live one it would only re-create what already exists).
4b. In a NEW session run `verify_signup_triggers.sql` (restored project only). It checks: no duplicate/orphan profiles, 2 enabled triggers on `auth.users`, a new sign-up creates exactly ONE profile and ONE `sib_numbers` row (number greater than the old max, so the sequence was restored), two sign-ups add exactly 2, then rolls everything back. Expected message: `RESTORE_SIGNUP_TEST_OK ...`.
5. Run `verify_counts.sql` on BOTH projects. Every line must be identical (counts and md5 values).
6. Run `verify_restore_security.sql` in the new project (two real user ids). Expected: `questions_visible_to_student=0 other_users_attempts=0 is_admin=false own_attempts>0 anon_select_fm_questions=blocked`.
7. Sign-in, profile and permissions test with a local COPY of the site (never commit it):
   - copy the site folder, change `SUPABASE_URL` and the key in `formation.html` (and the other pages you test) to the NEW project, serve it locally (e.g. `python -m http.server`).
   - sign in with an existing account (restored password hashes keep the same passwords): the profile loads, `formation.html` shows the student's results; the admin account shows the "Administration" tab and a normal account does not.
   - create a NEW test account through the real sign-up form: then run `select (select count(*) from public.profiles where id=(select id from auth.users where email='<test email>')) p, (select count(*) from public.sib_numbers where user_id=(select id from auth.users where email='<test email>')) n` -> must be `1 | 1`. Delete the test account afterwards (cascade).
   - Upload nothing from `verification-docs`. File access policies are verified by checking the 27 policies count and trying one avatar upload.
8. When finished: delete the second project (it holds real emails). Until then do not expose it (no public site, no shared keys).

The restore test PASSES only if steps 5, 6 and 7 all match. Until then the backup is "unproven".

## 6. Limits of this document
I could not run the CLI or a restore from here. Everything above is taken from the official docs and from queries on the live project. The first real proof is your restore test.

## 7. Clarifications (v2.1)

**Scope.** `schema.sql` + `data.sql` cover the WHOLE site (all 88 public tables, 124 functions, 222 policies), not only Formation. Prove it with the "ALL-TABLES check" in `verify_counts.sql` (same digest on source and restored project).

**auth data must not be loaded twice.** The decision is made by SQL state (section 5, step 3E), not by grep. Even by mistake, a duplicate stops with a primary-key error and, with `--single-transaction` + `ON_ERROR_STOP=1`, the whole restore rolls back (nothing is silently duplicated). Final proof: `verify_counts.sql` (users=distinct_ids=8, identities=9 with their md5). `auth.sessions` and `auth.refresh_tokens` change with every login: do NOT compare them.

**`05_auth_storage_realtime_extras.sql` is idempotent** (drop-if-exists before triggers/policies, bucket upsert, guarded publication adds). It has NOT yet been executed against a real database; the restore test is its first run. Run it twice in the test project to confirm: `verify_counts.sql` values must not change.

**Cannot be restored automatically / manual setup**
| Item | What to do |
|---|---|
| Storage file contents (10 files) | Download separately; re-upload to test project only if not `verification-docs` |
| `verification-docs` files | Never into a test project; keep encrypted |
| Auth settings (providers, redirect URLs, email templates, password rules, leaked-password protection) | Re-enter by hand from screenshots |
| Edge Function `paddle-webhook` + its secret `PADDLE_WEBHOOK_SECRET` | Redeploy from `edge-functions/`; set the secret in Dashboard (never in SQL/GitHub) |
| API keys / JWT secret | New project = new keys; update site config; old sessions/JWT invalid, users log in again |
| Extensions | Enable pgcrypto, uuid-ossp, pg_stat_statements, supabase_vault before restore |
| Realtime/Site URL/CORS settings | Re-check by hand |

**Numbers (re-checked by SQL on 2026-12-22):** auth.users=8, auth.identities=9 (google 7, email 2; one person has both; every user has at least one identity). The earlier "8" was the number of users, not identities. All-tables digest: 88 tables, 447 rows = exact `count(*)` per table (not estimates), 38 tables non-empty, 50 empty.

**Review of 05 (what drop/recreate can and cannot lose).** Triggers: dropping `on_auth_user_created` and `sib_new_member` and recreating them loses nothing (no data, same definition, enabled state default = live `O`). Policies: only the 27 policies named in the file are dropped and re-created (names verified identical to the live 27 on `storage.objects`; no other storage table has policies); other policies/grants/buckets are untouched. Buckets: upsert of public flag, size limit, mime types; extra buckets are not removed. Risk window: between DROP and CREATE the object is unprotected or a bucket has no policy (deny by default); this is why it runs in one transaction and only on the empty restored project.
