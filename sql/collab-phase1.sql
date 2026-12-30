-- Scientific Collaboration Workspace, phase 1.
-- NOT applied to production. Needs the owner's explicit approval. Additive: no existing row is changed or deleted.

-- 1) Membership no longer depends on professional verification (SIB Verified stays a separate badge).
--    A member is: signed in, e-mail confirmed, and accepted in the group.
create or replace function public.sib_member(g uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.research_group_members m join auth.users u on u.id = m.user_id
                 where m.group_id = g and m.user_id = auth.uid() and m.status = 'accepted'
                   and u.email_confirmed_at is not null);
$$;
-- Unchanged on purpose: creating a group, and self-joining a public/approval group without a code, still require verification.

-- 2) Join by code. A code only files a join request; the group leader still approves it.
create table if not exists public.group_invite_codes (
  group_id uuid primary key references public.research_groups(id) on delete cascade,
  code text not null unique,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days'
);
alter table public.group_invite_codes enable row level security;
revoke all on public.group_invite_codes from anon, authenticated, public;
grant select, delete on public.group_invite_codes to authenticated;
drop policy if exists codes_read on public.group_invite_codes;
create policy codes_read on public.group_invite_codes for select to authenticated using (public.sib_owner(group_id));
drop policy if exists codes_del on public.group_invite_codes;
create policy codes_del on public.group_invite_codes for delete to authenticated using (public.sib_owner(group_id));

create or replace function public.sib_group_code_create(p_group uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  if not public.sib_owner(p_group) then raise exception 'Not allowed'; end if;
  c := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  insert into public.group_invite_codes(group_id, code, created_by) values (p_group, c, auth.uid())
  on conflict (group_id) do update set code = excluded.code, created_by = excluded.created_by,
    created_at = now(), expires_at = now() + interval '14 days';
  return c;
end $$;

create or replace function public.sib_join_by_code(p_code text) returns json
language plpgsql security definer set search_path = '' as $$
declare g uuid; t text; st text; inviter uuid; me uuid := auth.uid();
begin
  if me is null or not exists (select 1 from auth.users where id = me and email_confirmed_at is not null) then
    raise exception 'Not allowed'; end if;
  select c.group_id, r.title into g, t from public.group_invite_codes c join public.research_groups r on r.id = c.group_id
   where c.code = upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g')) and c.expires_at > now();
  if g is null then return json_build_object('result', 'invalid'); end if;
  if exists (select 1 from public.group_bans where group_id = g and user_id = me) then
    return json_build_object('result', 'invalid'); end if;
  select status, invited_by into st, inviter from public.research_group_members where group_id = g and user_id = me;
  if st = 'accepted' then return json_build_object('result', 'member', 'group_id', g, 'title', t); end if;
  if st = 'pending' then
    return json_build_object('result', case when inviter is distinct from me then 'invited' else 'pending' end, 'group_id', g, 'title', t); end if;
  insert into public.research_group_members(group_id, user_id, role, status, invited_by) values (g, me, 'member', 'pending', me);
  return json_build_object('result', 'requested', 'group_id', g, 'title', t);
end $$;
revoke all on function public.sib_group_code_create(uuid), public.sib_join_by_code(text) from public, anon;
grant execute on function public.sib_group_code_create(uuid), public.sib_join_by_code(text) to authenticated;
