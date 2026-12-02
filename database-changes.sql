-- Applied to Supabase project dysugrfetryiygkrrxcy on 2026-12-02.
-- Profile follow graph, role-specific verification, and safe public profile stats.

create table if not exists public.profile_follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  followed_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint profile_follows_pkey primary key (follower_id, followed_id),
  constraint profile_follows_no_self check (follower_id <> followed_id)
);
alter table public.profile_follows enable row level security;
revoke all on public.profile_follows from anon, public;
grant select, insert, delete on public.profile_follows to authenticated;
drop policy if exists "follow read own edges" on public.profile_follows;
create policy "follow read own edges" on public.profile_follows for select to authenticated
using (follower_id = (select auth.uid()) or followed_id = (select auth.uid()));
drop policy if exists "follow own insert" on public.profile_follows;
create policy "follow own insert" on public.profile_follows for insert to authenticated
with check (follower_id = (select auth.uid()) and follower_id <> followed_id);
drop policy if exists "follow own delete" on public.profile_follows;
create policy "follow own delete" on public.profile_follows for delete to authenticated
using (follower_id = (select auth.uid()));

create or replace function public.sib_profile_stats(target_user uuid)
returns table(research_count bigint, follower_count bigint)
language sql stable security definer set search_path = '' as $$
 select
  (select count(*) from public.researches r where r.author_id=target_user and r.status='approved'),
  (select count(*) from public.profile_follows f where f.followed_id=target_user)
 where exists (select 1 from public.profiles p where p.id=target_user and (p.show_in_directory is true or p.id=auth.uid()));
$$;
revoke all on function public.sib_profile_stats(uuid) from public;
grant execute on function public.sib_profile_stats(uuid) to anon, authenticated;

alter table public.verification_levels drop constraint if exists verification_levels_level_check;
alter table public.verification_levels add constraint verification_levels_level_check
check (level in ('doctor','student','professor','researcher'));
alter table public.verification_levels alter column level drop default;
alter table public.verification_requests add column if not exists approved_level text;
alter table public.verification_requests add column if not exists requested_level text;
alter table public.verification_requests drop constraint if exists verification_requests_approved_level_check;
alter table public.verification_requests add constraint verification_requests_approved_level_check
check (approved_level is null or approved_level in ('doctor','student','professor','researcher'));
alter table public.verification_requests drop constraint if exists verification_requests_requested_level_check;
alter table public.verification_requests add constraint verification_requests_requested_level_check
check (requested_level is null or requested_level in ('doctor','student','professor','researcher'));

drop function if exists public.sib_approve_verification(uuid);
drop function if exists public.sib_approve_verification(uuid,text);
create function public.sib_approve_verification(req_id uuid, p_level text)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.verification_requests; em text; inst text;
begin
 if not public.sib_is_admin() then raise exception 'not allowed'; end if;
 if p_level not in ('doctor','student','professor','researcher') then raise exception 'invalid verification level'; end if;
 select * into r from public.verification_requests where id=req_id for update;
 if not found then raise exception 'request not found'; end if;
 if r.status <> 'pending' then raise exception 'request already reviewed'; end if;
 select u.email into em from auth.users u where u.id=r.user_id;
 select v.institution into inst from public.verified_domains v
 where lower(split_part(em,'@',2))=v.domain or lower(split_part(em,'@',2)) like '%.'||v.domain limit 1;
 update public.verification_requests set status='approved',approved_level=p_level,reviewed_by=auth.uid(),reviewed_at=now() where id=req_id;
 insert into public.verification_levels(user_id,level,institution,updated_at) values(r.user_id,p_level,inst,now())
 on conflict(user_id) do update set level=excluded.level,institution=excluded.institution,updated_at=now();
end; $$;
revoke all on function public.sib_approve_verification(uuid,text) from public;
grant execute on function public.sib_approve_verification(uuid,text) to authenticated;

drop function if exists public.sib_pending_requests();
create function public.sib_pending_requests()
returns table(id uuid,user_id uuid,doc_type text,file_path text,note text,created_at timestamptz,email text,institution_hint text,requested_level text)
language sql stable security definer set search_path = '' as $$
 select r.id,r.user_id,r.doc_type,r.file_path,r.note,r.created_at,u.email::text,
  (select v.institution from public.verified_domains v where lower(split_part(u.email,'@',2))=v.domain or lower(split_part(u.email,'@',2)) like '%.'||v.domain limit 1),
  r.requested_level
 from public.verification_requests r join auth.users u on u.id=r.user_id
 where r.status='pending' and public.sib_is_admin() order by r.created_at;
$$;
revoke all on function public.sib_pending_requests() from public;
grant execute on function public.sib_pending_requests() to authenticated;
