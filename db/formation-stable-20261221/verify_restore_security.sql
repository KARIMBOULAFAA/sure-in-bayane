-- Permission check on the RESTORED project (SQL editor). Everything is rolled back; nothing is changed.
-- Replace the two uuids with two different real user ids from auth.users (A has fm_* data, B is another account).
-- Expected results are in the comments on the raise lines.
begin;
do $t$
declare a uuid := '00000000-0000-0000-0000-00000000000a';  -- <-- REPLACE (user with Formation data)
        b uuid := '00000000-0000-0000-0000-00000000000b';  -- <-- REPLACE (another user, not admin)
        n_q int; n_att_other int; n_att_own int; n_adm boolean; n_anon_q int; log text := '';
begin
 perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
 set local role authenticated;
 select count(*) into n_q from public.fm_questions;                        -- must be 0: students cannot read answers
 select count(*) into n_att_other from public.fm_attempts where user_id = a;  -- must be 0
 select public.sib_is_admin() into n_adm;                                   -- false for a normal student
 log := log || 'questions_visible_to_student=' || n_q || ' other_users_attempts=' || n_att_other || ' is_admin=' || n_adm || '; ';
 reset role;
 perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
 set local role authenticated;
 select count(*) into n_att_own from public.fm_attempts where user_id = a;   -- own rows visible
 log := log || 'own_attempts=' || n_att_own || '; ';
 reset role;
 set local role anon;
 begin perform 1 from public.fm_questions limit 1; log := log || 'anon_select_fm_questions=ALLOWED(!)'; exception when others then log := log || 'anon_select_fm_questions=blocked'; end;
 reset role;
 raise exception 'RESTORE_SECURITY_CHECK: %', log;   -- the exception is intentional: it rolls everything back and prints the result
end $t$;
rollback;
