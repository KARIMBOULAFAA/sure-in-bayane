-- SIB Formation: functions (state at commit 9a2d4e8 / 2026-12-21, after semester-scope fix)
-- Run AFTER 01_tables.sql and BEFORE 03_constraints_triggers_policies_grants.sql
-- Execute privileges are restored at the end of 03.

CREATE OR REPLACE FUNCTION public.sib_is_admin()
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
    select exists (select 1 from public.sib_admins a where a.user_id = auth.uid());
    $function$;

CREATE OR REPLACE FUNCTION public.sib_inst_role(i uuid)
 RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  select m.role from public.institution_members m
  where m.status = 'active' and m.user_id = auth.uid()
    and (m.institution_id = i or m.institution_id = (select parent_id from public.institutions where id = i))
  order by case m.role when 'owner' then 1 when 'director' then 2 when 'hr' then 3 when 'training' then 4 when 'research' then 5 else 6 end
  limit 1;
$function$;

CREATE OR REPLACE FUNCTION public.sib_inst_can_kind(i uuid, k text)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  select coalesce(case public.sib_inst_role(i)
    when 'owner' then true
    when 'director' then true
    when 'hr' then k in ('job','news','event')
    when 'training' then k in ('training','internship','admission','news','event')
    when 'research' then k in ('research','partnership','news','event')
    else false end, false);
$function$;

CREATE OR REPLACE FUNCTION public.fm_int_staff(i uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
 select coalesce(public.sib_inst_role(i) in ('owner','director','hr','training'),false) $function$;

CREATE OR REPLACE FUNCTION public.sib_inst_sees_academic(u uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
 select exists(select 1 from public.institution_applications a join public.institution_posts p on p.id=a.post_id
  where a.applicant_id=u and a.academic_shared and a.status<>'withdrawn'
   and public.sib_inst_role(a.institution_id) in ('owner','director','hr','training','research')
   and public.sib_inst_can_kind(a.institution_id,p.kind))
 or exists(select 1 from public.fm_internships i where i.user_id=u and i.status in ('requested','accepted','completed') and public.fm_int_staff(i.institution_id)) $function$;

CREATE OR REPLACE FUNCTION public.fm_access_ok(p_uid uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
 select
  (coalesce((select amount_mad from public.fm_fee_plans where kind='registration'),0)<=0
   or exists(select 1 from public.fm_payments where user_id=p_uid and kind='registration' and status='confirmed'))
  and
  (coalesce((select amount_mad from public.fm_fee_plans where kind='subscription'),0)<=0
   or exists(select 1 from public.fm_payments where user_id=p_uid and kind='subscription' and status='confirmed' and period_end>now()))
$function$;

CREATE OR REPLACE FUNCTION public.fm_my_access()
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
 select jsonb_build_object('ok',public.fm_access_ok(auth.uid()),
  'registration_paid',exists(select 1 from public.fm_payments where user_id=auth.uid() and kind='registration' and status='confirmed'),
  'subscription_until',(select max(period_end) from public.fm_payments where user_id=auth.uid() and kind='subscription' and status='confirmed'),
  'pending',(select count(*) from public.fm_payments where user_id=auth.uid() and status='pending'))
$function$;

CREATE OR REPLACE FUNCTION public.fm_attempt_fee_gate()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
begin
 if not public.fm_access_ok(new.user_id) then raise exception 'FEES_REQUIRED'; end if;
 return new;
end $function$;

CREATE OR REPLACE FUNCTION public.fm_pay_guard()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare p public.fm_fee_plans; svc boolean:=coalesce(auth.jwt()->>'role','')='service_role';
begin
 select * into p from public.fm_fee_plans where kind=new.kind;
 if tg_op='INSERT' then
  new.status:='pending'; new.amount_mad:=p.amount_mad; new.confirmed_at:=null; new.period_end:=null; new.provider:=null; new.provider_ref:=null;
  if p.amount_mad<=0 then raise exception 'no fee required'; end if;
 else
  new.user_id:=old.user_id; new.kind:=old.kind; new.amount_mad:=old.amount_mad; new.reference:=old.reference;
  if not svc then new.provider:=old.provider; new.provider_ref:=old.provider_ref; end if;
  if new.status='confirmed' and old.status<>'confirmed' then
   new.confirmed_at:=now();
   if new.kind='subscription' then new.period_end:=now()+make_interval(days=>p.period_days); end if;
  end if;
 end if;
 return new;
end $function$;

CREATE OR REPLACE FUNCTION public.fm_int_guard()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare s public.fm_internship_settings; ph public.fm_partner_hospitals; adm boolean; stf boolean; own boolean; inst public.institutions;
begin
 select * into s from public.fm_internship_settings where id=1;
 if tg_op='INSERT' then
  if not exists(select 1 from public.fm_certificates where user_id=new.user_id) then raise exception 'CERT_REQUIRED'; end if;
  select * into ph from public.fm_partner_hospitals where institution_id=new.institution_id and active;
  select * into inst from public.institutions where id=new.institution_id;
  if ph.institution_id is null or inst.status<>'verified' then raise exception 'NOT_PARTNER'; end if;
  new.status:='requested'; new.fee_mad:=coalesce(ph.price_mad,s.fee_mad); new.payout_mad:=coalesce(ph.payout_mad,0);
  new.fee_status:=case when new.fee_mad<=0 then 'confirmed' else 'unpaid' end; new.fee_reference:=null;
  new.fee_provider:=null; new.fee_provider_ref:=null;
  new.payout_status:='pending'; new.start_date:=null; new.end_date:=null; new.hospital_note:=null;
  return new;
 end if;
 new.user_id:=old.user_id; new.institution_id:=old.institution_id; new.created_at:=old.created_at; new.updated_at:=now();
 if coalesce(auth.jwt()->>'role','')='service_role' then return new; end if;
 adm:=public.sib_is_admin(); own:=old.user_id=auth.uid(); stf:=public.fm_int_staff(old.institution_id);
 new.fee_provider:=old.fee_provider; new.fee_provider_ref:=old.fee_provider_ref;
 if adm then return new; end if;
 new.fee_mad:=old.fee_mad; new.payout_mad:=old.payout_mad; new.payout_status:=old.payout_status;
 if stf and not own then
  new.fee_status:=old.fee_status; new.fee_reference:=old.fee_reference; new.specialty:=old.specialty; new.preferred_start:=old.preferred_start; new.message:=old.message;
  if new.status is distinct from old.status then
   if not (old.status='requested' and new.status in ('accepted','rejected')) then raise exception 'bad transition'; end if;
  end if;
  return new;
 end if;
 if own then
  new.hospital_note:=old.hospital_note; new.start_date:=old.start_date; new.end_date:=old.end_date;
  new.specialty:=old.specialty; new.preferred_start:=old.preferred_start; new.message:=old.message;
  if new.status is distinct from old.status then
   if not (old.status in ('requested','accepted') and new.status='cancelled') then raise exception 'bad transition'; end if;
  end if;
  if new.fee_status is distinct from old.fee_status then
   if not (old.fee_status='unpaid' and new.fee_status='pending') then raise exception 'bad fee transition'; end if;
  end if;
  return new;
 end if;
 raise exception 'not allowed';
end $function$;

CREATE OR REPLACE FUNCTION public.fm_apply_provider_payment(p_target text, p_id uuid, p_provider text, p_ref text, p_amount numeric)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare n int;
begin
 if coalesce(auth.jwt()->>'role','')<>'service_role' then raise exception 'not allowed'; end if;
 if p_target='payment' then
  update public.fm_payments set status='confirmed',provider=p_provider,provider_ref=p_ref where id=p_id and status<>'confirmed' and amount_mad<=p_amount;
 elsif p_target='internship' then
  update public.fm_internships set fee_status='confirmed',fee_provider=p_provider,fee_provider_ref=p_ref where id=p_id and fee_status<>'confirmed' and fee_mad<=p_amount;
 else raise exception 'bad target'; end if;
 get diagnostics n=row_count; return jsonb_build_object('applied',n>0);
end $function$;

CREATE OR REPLACE FUNCTION public.fm_start_attempt(p_kind text, p_subject uuid DEFAULT NULL::uuid, p_lesson uuid DEFAULT NULL::uuid)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare uid uuid:=auth.uid(); st public.fm_students; ids uuid[]; att public.fm_attempts;
begin
 if uid is null then raise exception 'login required'; end if;
 select * into st from public.fm_students where user_id=uid;
 if not found then raise exception 'register first'; end if;
 if p_kind not in ('placement','quiz','subject_exam','semester_exam') then raise exception 'bad kind'; end if;
 select * into att from public.fm_attempts where user_id=uid and kind=p_kind and submitted_at is null and started_at>now()-interval '3 hours'
   and subject_id is not distinct from p_subject and lesson_id is not distinct from p_lesson order by started_at desc limit 1;
 if found then ids:=att.question_ids;
 else
  if p_kind='placement' then
   if exists(select 1 from public.fm_attempts where user_id=uid and kind='placement' and submitted_at>now()-interval '7 days') then raise exception 'placement can be retaken after 7 days'; end if;
   select array_agg(x.id) into ids from (select q.id, row_number() over (partition by q.subject_id order by random()) rn from public.fm_questions q join public.fm_subjects s on s.id=q.subject_id
     where s.track_id=st.track_id and q.status='active' and q.purpose='placement') x where x.rn<=6;
  elsif p_kind='quiz' then
   if not exists(select 1 from public.fm_lessons l join public.fm_units u on u.id=l.unit_id join public.fm_subjects s on s.id=u.subject_id where l.id=p_lesson and l.status='published' and s.track_id=st.track_id) then raise exception 'lesson not available'; end if;
   select array_agg(x.id) into ids from (select id from public.fm_questions where lesson_id=p_lesson and purpose='quiz' and status='active' order by random() limit 5) x;
  elsif p_kind='subject_exam' then
   if not exists(select 1 from public.fm_subjects where id=p_subject and track_id=st.track_id) then raise exception 'subject not available'; end if;
   select array_agg(x.id) into ids from (select id from public.fm_questions where subject_id=p_subject and status='active' and purpose<>'placement' order by (purpose<>'exam'), random() limit 10) x;
  else
   -- semester exam: only subjects required for the certificate (pilot scope), 10 per subject, dedicated exam questions first
   select array_agg(x.id) into ids from (select q.id, row_number() over (partition by q.subject_id order by (q.purpose<>'exam'), random()) rn from public.fm_questions q join public.fm_subjects s on s.id=q.subject_id
     where s.track_id=st.track_id and s.cert_required and q.status='active' and q.purpose<>'placement') x where x.rn<=10;
  end if;
  if ids is null or cardinality(ids)<1 then raise exception 'no questions available'; end if;
  insert into public.fm_attempts(user_id,kind,subject_id,lesson_id,question_ids) values(uid,p_kind,p_subject,p_lesson,ids) returning * into att;
 end if;
 return jsonb_build_object('attempt',att.id,'questions',(select jsonb_agg(jsonb_build_object('id',q.id,'subject_id',q.subject_id,'stem',q.stem,'a',q.opt_a,'b',q.opt_b,'c',q.opt_c,'d',q.opt_d) order by array_position(att.question_ids,q.id))
   from public.fm_questions q where q.id=any(att.question_ids)));
end $function$;

CREATE OR REPLACE FUNCTION public.fm_submit_attempt(p_attempt uuid, p_answers jsonb)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare att public.fm_attempts; r record; c int:=0; t int; bd jsonb:='{}'::jsonb; rev jsonb:='[]'::jsonb; ok boolean; pct int; pas boolean; sid text; ch text;
begin
 if jsonb_typeof(p_answers) is distinct from 'object' then raise exception 'bad answers'; end if;
 select * into att from public.fm_attempts where id=p_attempt and user_id=auth.uid() for update;
 if not found or att.submitted_at is not null then raise exception 'invalid attempt'; end if;
 if att.started_at<now()-interval '3 hours' then raise exception 'attempt expired'; end if;
 t:=cardinality(att.question_ids);
 for r in select * from public.fm_questions where id=any(att.question_ids) loop
  ch:=p_answers->>r.id::text; ok := ch=r.correct; if ok then c:=c+1; end if; sid:=r.subject_id::text;
  bd:=jsonb_set(bd,array[sid],jsonb_build_object('correct',coalesce((bd->sid->>'correct')::int,0)+(case when ok then 1 else 0 end),'total',coalesce((bd->sid->>'total')::int,0)+1),true);
  rev:=rev||jsonb_build_array(jsonb_build_object('id',r.id,'chosen',ch,'correct',r.correct,'ok',ok,'explanation',r.explanation,'topic',r.topic,'level',r.cog_level,'chosen_note',case when ok then null else r.notes->>coalesce(ch,'') end));
  if r.topic is not null then
   insert into public.fm_topic_mastery(user_id,topic,correct,total) values(att.user_id,r.topic,case when ok then 1 else 0 end,1)
   on conflict(user_id,topic) do update set correct=public.fm_topic_mastery.correct+excluded.correct,total=public.fm_topic_mastery.total+1,updated_at=now();
  end if;
 end loop;
 pct:=round(100.0*c/greatest(t,1)); pas:=pct>=60;
 update public.fm_attempts set submitted_at=now(),correct=c,total=t,passed=pas,breakdown=bd,answers=p_answers where id=att.id;
 if att.kind='placement' then
  insert into public.fm_results(user_id,subject_id,pct,attempt_id)
   select att.user_id,k::uuid,round(100.0*(v->>'correct')::int/greatest((v->>'total')::int,1)),att.id from jsonb_each(bd) e(k,v)
  on conflict(user_id,subject_id) do update set pct=excluded.pct,attempt_id=excluded.attempt_id,updated_at=now();
 elsif att.kind='quiz' and pas then
  insert into public.fm_progress(user_id,lesson_id,quiz_pct) values(att.user_id,att.lesson_id,pct)
  on conflict(user_id,lesson_id) do update set quiz_pct=greatest(public.fm_progress.quiz_pct,excluded.quiz_pct),completed_at=now();
 end if;
 return jsonb_build_object('pct',pct,'correct',c,'total',t,'passed',pas,'breakdown',bd,'review',rev);
end $function$;

CREATE OR REPLACE FUNCTION public.fm_my_mistakes(p_limit integer DEFAULT 40)
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
 select coalesce(jsonb_agg(m order by m->>'at' desc),'[]'::jsonb) from (
  select jsonb_build_object('at',a.submitted_at,'kind',a.kind,'stem',q.stem,'a',q.opt_a,'b',q.opt_b,'c',q.opt_c,'d',q.opt_d,
    'chosen',a.answers->>q.id::text,'correct',q.correct,'explanation',q.explanation,
    'note',q.notes->>coalesce(a.answers->>q.id::text,''),'topic',q.topic,'lesson_id',q.lesson_id) m
  from public.fm_attempts a join public.fm_questions q on q.id=any(a.question_ids)
  where a.user_id=auth.uid() and a.submitted_at is not null and coalesce(a.answers->>q.id::text,'')<>q.correct
  order by a.submitted_at desc limit greatest(1,least(p_limit,100))) z $function$;

CREATE OR REPLACE FUNCTION public.fm_issue_certificate()
 RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare uid uuid:=auth.uid(); st public.fm_students; code text; ov int; missing int; nm text;
begin
 select * into st from public.fm_students where user_id=uid; if not found then raise exception 'register first'; end if;
 select c.code into code from public.fm_certificates c where c.user_id=uid and c.track_id=st.track_id; if found then return code; end if;
 if not exists(select 1 from public.fm_attempts where user_id=uid and kind='placement' and submitted_at is not null) then raise exception 'placement exam missing'; end if;
 select count(*) into missing from public.fm_subjects s where s.track_id=st.track_id and s.cert_required and not exists(select 1 from public.fm_attempts a where a.user_id=uid and a.kind='subject_exam' and a.subject_id=s.id and a.passed);
 if missing>0 then raise exception 'subject exams missing'; end if;
 if not exists(select 1 from public.fm_attempts where user_id=uid and kind='semester_exam' and passed) then raise exception 'semester exam missing'; end if;
 select round(avg(p)) into ov from (select max(100.0*a.correct/greatest(a.total,1)) p from public.fm_attempts a where a.user_id=uid and a.passed and a.kind in ('subject_exam','semester_exam') group by a.kind,a.subject_id) x;
 select full_name into nm from public.profiles where id=uid;
 code:='SIBF-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
 insert into public.fm_certificates(user_id,track_id,recipient_name,overall_pct,code) values(uid,st.track_id,coalesce(nm,''),coalesce(ov,60),code);
 return code;
end $function$;

CREATE OR REPLACE FUNCTION public.sib_verify_fm_cert(p_code text)
 RETURNS TABLE(recipient_name text, track_name text, overall_pct integer, issued_on date)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
 select c.recipient_name,t.name_ar,c.overall_pct,c.issued_on from public.fm_certificates c join public.fm_tracks t on t.id=c.track_id where c.code=upper(trim(p_code)) limit 1 $function$;

CREATE OR REPLACE FUNCTION public.fm_partner_list()
 RETURNS TABLE(institution_id uuid, name text, city text, specialties text[], price_mad numeric, note text)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
 select i.id,i.name,i.city,i.specialties,coalesce(p.price_mad,(select fee_mad from public.fm_internship_settings where id=1)),p.note
 from public.fm_partner_hospitals p join public.institutions i on i.id=p.institution_id where p.active and i.status='verified' order by i.name $function$;

CREATE OR REPLACE FUNCTION public.fm_admin_stats()
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
begin
 if not public.sib_is_admin() then raise exception 'not allowed'; end if;
 return jsonb_build_object(
  'students',(select count(*) from public.fm_students),
  'placed',(select count(distinct user_id) from public.fm_attempts where kind='placement' and submitted_at is not null),
  'attempts',(select count(*) from public.fm_attempts where submitted_at is not null),
  'certificates',(select count(*) from public.fm_certificates),
  'inactive',(select count(*) from public.fm_students s where not exists(select 1 from public.fm_attempts a where a.user_id=s.user_id and a.started_at>now()-interval '14 days')),
  'subjects',(select coalesce(jsonb_agg(jsonb_build_object('name',s.name_ar,'avg',(select round(avg(pct)) from public.fm_results r where r.subject_id=s.id),'n',(select count(*) from public.fm_results r where r.subject_id=s.id)) order by s.position),'[]'::jsonb) from public.fm_subjects s),
  'hard',(select coalesce(jsonb_agg(h),'[]'::jsonb) from (select jsonb_build_object('id',q.id,'stem',q.stem,'n',count(*),'ok',sum(case when a.answers->>q.id::text=q.correct then 1 else 0 end)) h
     from public.fm_attempts a join public.fm_questions q on q.id=any(a.question_ids) where a.submitted_at is not null group by q.id having count(*)>=3
     order by (sum(case when a.answers->>q.id::text=q.correct then 1 else 0 end))::numeric/count(*) limit 8) z));
end $function$;
