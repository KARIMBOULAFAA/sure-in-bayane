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

-- rejected requests and invitations can be sent again
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated"}',true);
insert into r(test,ok) select 'request (reject cycle) is filed', public.sib_join_by_code((select code from k))->>'result'='requested';
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
do $$ begin update public.research_group_members set status='declined' where user_id='00000000-0000-4000-8000-000000000004'; insert into r(test,ok) values('declined status is never stored',false); exception when others then insert into r(test,ok) values('declined status is never stored',true); end $$;
select public.sib_remove_member('00000000-0000-4000-8000-0000000000aa','00000000-0000-4000-8000-000000000004',false);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated"}',true);
insert into r(test,ok) select 'rejected user can request again', public.sib_join_by_code((select code from k))->>'result'='requested';
delete from public.research_group_members where user_id=auth.uid();
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
insert into public.research_group_members(group_id,user_id,role,status,invited_by) values('00000000-0000-4000-8000-0000000000aa','00000000-0000-4000-8000-000000000004','member','pending',auth.uid());
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated"}',true);
insert into r(test,ok) select 'code tells an invited user to answer', public.sib_join_by_code((select code from k))->>'result'='invited';
delete from public.research_group_members where user_id=auth.uid();
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
do $$ begin insert into public.research_group_members(group_id,user_id,role,status,invited_by) values('00000000-0000-4000-8000-0000000000aa','00000000-0000-4000-8000-000000000004','member','pending',auth.uid()); insert into r(test,ok) values('declined invitation can be sent again',true); exception when others then insert into r(test,ok) values('declined invitation can be sent again',false); end $$;
delete from public.research_group_members where user_id='00000000-0000-4000-8000-000000000004';
-- message permissions enforced by the database (member 2, direct requests)
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
insert into public.group_messages(group_id,user_id,body,pinned_at,edited_at,created_at) values('00000000-0000-4000-8000-0000000000aa',auth.uid(),'forged',now(),now(),'2001-01-01');
insert into r(test,ok) select 'new message cannot be pre-pinned or back-dated', pinned_at is null and edited_at is null and created_at>'2020-01-01' from public.group_messages where body='forged';
do $$ begin insert into public.group_messages(group_id,user_id,body,message_type,attachment_path,attachment_name,attachment_mime,attachment_size) values('00000000-0000-4000-8000-0000000000aa',auth.uid(),'x','file','00000000-0000-4000-8000-0000000000bb/a','a','text/plain',1); insert into r(test,ok) values('cannot point at another group file',false); exception when others then insert into r(test,ok) values('cannot point at another group file',true); end $$;
do $$ begin insert into public.group_messages(group_id,user_id,body,reply_to) values('00000000-0000-4000-8000-0000000000aa',auth.uid(),'x',gen_random_uuid()); insert into r(test,ok) values('cannot reply outside the group',false); exception when others then insert into r(test,ok) values('cannot reply outside the group',true); end $$;
do $$ begin insert into public.group_messages(group_id,user_id,body) values('00000000-0000-4000-8000-0000000000aa','00000000-0000-4000-8000-000000000001','as leader'); insert into r(test,ok) values('cannot write as someone else',false); exception when others then insert into r(test,ok) values('cannot write as someone else',true); end $$;
do $$ begin perform public.sib_edit_message((select id from public.group_messages where body='hello'),'hacked'); insert into r(test,ok) values('cannot edit another message',false); exception when others then insert into r(test,ok) values('cannot edit another message',true); end $$;
do $$ begin perform public.sib_pin_message((select id from public.group_messages where body='hello'),true); insert into r(test,ok) values('member cannot pin',false); exception when others then insert into r(test,ok) values('member cannot pin',true); end $$;
with d as (delete from public.group_messages where body='hello' returning 1) insert into r(test,ok) select 'member cannot delete another message', count(*)=0 from d;
do $$ begin update public.group_messages set body='raw' where body='forged'; insert into r(test,ok) values('no direct UPDATE of messages',not found); exception when others then insert into r(test,ok) values('no direct UPDATE of messages',true); end $$;
select public.sib_edit_message((select id from public.group_messages where body='forged'),'mine edited');
insert into r(test,ok) select 'author edits own message', count(*)=1 from public.group_messages where body='mine edited' and edited_at is not null;
with d as (delete from public.group_messages where body='mine edited' returning 1) insert into r(test,ok) select 'author deletes own message', count(*)=1 from d;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select public.sib_pin_message((select id from public.group_messages where body='hello'),true);
insert into r(test,ok) select 'leader pins', count(*)=1 from public.group_messages where body='hello' and pinned_at is not null;
-- guessing protection
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated"}',true);
select public.sib_join_by_code('BAD'||i) from generate_series(1,5) i;
insert into r(test,ok) select 'locked after 5 wrong codes', public.sib_join_by_code((select code from k))->>'result'='locked';
do $$ begin perform 1 from public.group_code_attempts; insert into r(test,ok) values('attempt log is not readable',false); exception when others then insert into r(test,ok) values('attempt log is not readable',true); end $$;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
insert into r(test,ok) select 'the lock is per account', public.sib_join_by_code('BAD')->>'result'='invalid';
reset role;
select test, ok from r order by n;
rollback;
