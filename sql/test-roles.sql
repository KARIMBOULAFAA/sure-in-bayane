-- TEST ONLY: role tests for collab-phase1.sql. Runs in one transaction and rolls everything back.
begin;
create temp table r(n serial, test text, ok boolean) on commit drop; grant all on r to authenticated; grant usage on sequence r_n_seq to authenticated;
insert into auth.users(id,email,email_confirmed_at) select ('00000000-0000-4000-8000-00000000000'||i)::uuid, 'cw'||i||'@test.invalid', case when i<>5 then now() end from generate_series(1,5) i;
insert into public.profiles(id,full_name) select ('00000000-0000-4000-8000-00000000000'||i)::uuid,'t'||i from generate_series(1,5) i on conflict (id) do nothing;
-- 1 = verified leader, 2 = unverified invitee, 3 = unverified code user, 4 = outsider, 5 = unconfirmed e-mail
insert into public.verification_levels(user_id,level) values ('00000000-0000-4000-8000-000000000001','doctor');
insert into public.research_groups(id,title,visibility,created_by) values ('00000000-0000-4000-8000-0000000000aa','role test','private','00000000-0000-4000-8000-000000000001');
insert into public.research_group_members(group_id,user_id,role,status,invited_by) values
 ('00000000-0000-4000-8000-0000000000aa','00000000-0000-4000-8000-000000000001','owner','accepted','00000000-0000-4000-8000-000000000001'),
 ('00000000-0000-4000-8000-0000000000aa','00000000-0000-4000-8000-000000000002','member','pending','00000000-0000-4000-8000-000000000001');
insert into public.group_messages(group_id,user_id,body) values ('00000000-0000-4000-8000-0000000000aa','00000000-0000-4000-8000-000000000001','hello');
create temp table k(code text) on commit drop; grant all on k to authenticated;
set local role authenticated;
-- leader creates a code
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
insert into k select public.sib_group_code_create('00000000-0000-4000-8000-0000000000aa');
insert into r(test,ok) select 'leader gets a 12-char code', length(code)=12 from k;
-- unverified invitee
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
insert into r(test,ok) select 'pending invitee cannot read messages', count(*)=0 from public.group_messages;
update public.research_group_members set status='accepted' where user_id=auth.uid();
insert into r(test,ok) select 'unverified invitee reads after accepting', count(*)=1 from public.group_messages;
insert into r(test,ok) select 'member cannot read the join code', count(*)=0 from public.group_invite_codes;
do $$ begin perform public.sib_group_code_create('00000000-0000-4000-8000-0000000000aa'); insert into r(test,ok) values('member cannot create a code',false); exception when others then insert into r(test,ok) values('member cannot create a code',true); end $$;
do $$ begin insert into public.research_groups(title,visibility,is_private,created_by) values('x','private',true,auth.uid()); insert into r(test,ok) values('unverified cannot create a group',false); exception when insufficient_privilege then insert into r(test,ok) values('unverified cannot create a group',true); end $$;
-- unverified user with a code
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
insert into r(test,ok) select 'wrong code is invalid', public.sib_join_by_code('NOPE')->>'result'='invalid';
insert into r(test,ok) select 'code files a request', public.sib_join_by_code((select lower(code) from k))->>'result'='requested';
insert into r(test,ok) select 'second use stays pending', public.sib_join_by_code((select code from k))->>'result'='pending';
update public.research_group_members set status='accepted' where user_id=auth.uid();
insert into r(test,ok) select 'requester cannot approve own request', status='pending' from public.research_group_members where user_id=auth.uid();
insert into r(test,ok) select 'requester cannot read messages', count(*)=0 from public.group_messages;
-- leader approves
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
update public.research_group_members set status='accepted' where user_id='00000000-0000-4000-8000-000000000003';
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
insert into r(test,ok) select 'reads after leader approval', count(*)=1 from public.group_messages;
-- outsider and unconfirmed
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated"}',true);
insert into r(test,ok) select 'outsider sees no private group', count(*)=0 from public.research_groups where id='00000000-0000-4000-8000-0000000000aa';
insert into r(test,ok) select 'outsider sees no messages', count(*)=0 from public.group_messages;
do $$ begin insert into public.research_group_members(group_id,user_id,role,status,invited_by) values('00000000-0000-4000-8000-0000000000aa',auth.uid(),'member','accepted',auth.uid()); insert into r(test,ok) values('outsider cannot self-join private',false); exception when others then insert into r(test,ok) values('outsider cannot self-join private',true); end $$;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000005","role":"authenticated"}',true);
do $$ begin perform public.sib_join_by_code((select code from k)); insert into r(test,ok) values('unconfirmed e-mail cannot use a code',false); exception when others then insert into r(test,ok) values('unconfirmed e-mail cannot use a code',true); end $$;
reset role;
select test, ok from r order by n;
rollback;
