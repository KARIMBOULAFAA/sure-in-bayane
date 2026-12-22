-- RUN ONLY ON THE RESTORED TEST PROJECT (never on the live project). Run AFTER restore + 05_auth_storage_realtime_extras.sql.
-- Everything is rolled back on purpose: the DO block ends with an exception whose message is the report.
-- Expected last line: "RESTORE_SIGNUP_TEST_OK ..." Any other message = a real failure (read it).
-- Run it in a NEW session (session_replication_role must be 'origin' so triggers fire).
do $$
declare
  u1 uuid := gen_random_uuid();
  u2 uuid := gen_random_uuid();
  pre_p bigint; pre_n bigint; pre_u bigint; max_n bigint;
  c bigint; rpt text := '';
begin
  if current_setting('session_replication_role') <> 'origin' then
    raise exception 'FAIL session_replication_role is % (must be origin)', current_setting('session_replication_role');
  end if;

  -- 1. State after restore: no duplicates, nothing orphaned
  select count(*) into pre_u from auth.users;
  select count(*) into pre_p from public.profiles;
  select count(*) into pre_n from public.sib_numbers;
  select coalesce(max(n),0) into max_n from public.sib_numbers;
  select count(*) - count(distinct id) into c from public.profiles;
  if c <> 0 then raise exception 'FAIL duplicate profile ids: %', c; end if;
  select count(*) into c from auth.users u where not exists (select 1 from public.profiles p where p.id=u.id);
  if c <> 0 then raise exception 'FAIL users without profile: %', c; end if;
  select count(*) into c from public.profiles p where not exists (select 1 from auth.users u where u.id=p.id);
  if c <> 0 then raise exception 'FAIL profiles without user: %', c; end if;
  select count(*) into c from auth.users u where not exists (select 1 from public.sib_numbers s where s.user_id=u.id);
  if c <> 0 then raise exception 'FAIL users without sib_numbers row: %', c; end if;
  rpt := rpt || format('before: users=%s profiles=%s sib_numbers=%s; ', pre_u, pre_p, pre_n);

  -- 2. The two triggers exist and are enabled (O = fires in origin mode)
  select count(*) into c from pg_trigger
   where tgrelid='auth.users'::regclass and not tgisinternal and tgenabled='O'
     and tgname in ('on_auth_user_created','sib_new_member');
  if c <> 2 then raise exception 'FAIL expected 2 enabled triggers on auth.users, found %', c; end if;

  -- 3. New sign-up #1 -> exactly one profile and one sib_numbers row
  insert into auth.users (id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (u1, 'authenticated', 'authenticated', 'restore-test-1-'||u1||'@example.invalid', '{"full_name":"RESTORE TEST 1"}'::jsonb, now(), now());
  select count(*) into c from public.profiles where id=u1;
  if c <> 1 then raise exception 'FAIL sign-up 1: profiles rows for new user = % (expected 1)', c; end if;
  select count(*) into c from public.sib_numbers where user_id=u1;
  if c <> 1 then raise exception 'FAIL sign-up 1: sib_numbers rows = % (expected 1)', c; end if;
  if (select full_name from public.profiles where id=u1) <> 'RESTORE TEST 1' then raise exception 'FAIL profile full_name not copied'; end if;
  if (select n from public.sib_numbers where user_id=u1) <= max_n then raise exception 'FAIL member number % not greater than old max % (sequence not restored?)', (select n from public.sib_numbers where user_id=u1), max_n; end if;

  -- 4. Sign-up #2 -> totals grow by exactly 2 (no double insert)
  insert into auth.users (id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (u2, 'authenticated', 'authenticated', 'restore-test-2-'||u2||'@example.invalid', '{"full_name":"RESTORE TEST 2"}'::jsonb, now(), now());
  select count(*) into c from public.profiles;
  if c <> pre_p + 2 then raise exception 'FAIL profiles total % (expected %)', c, pre_p + 2; end if;
  select count(*) into c from public.sib_numbers;
  if c <> pre_n + 2 then raise exception 'FAIL sib_numbers total % (expected %)', c, pre_n + 2; end if;
  select count(*) - count(distinct id) into c from public.profiles;
  if c <> 0 then raise exception 'FAIL duplicate profile ids after sign-ups: %', c; end if;

  raise exception 'RESTORE_SIGNUP_TEST_OK % after 2 test sign-ups: profiles=%, sib_numbers=% (rolled back on purpose)', rpt, pre_p + 2, pre_n + 2;
end $$;
