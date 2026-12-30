-- Restores the production state before collab-phase1.sql. Join codes are discarded; memberships stay.
create or replace function public.sib_member(g uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.research_group_members m
                 where m.group_id = g and m.user_id = auth.uid() and m.status = 'accepted')
  and (public.sib_verified() or public.sib_creator(g));
$$;
drop function if exists public.sib_join_by_code(text);
drop function if exists public.sib_group_code_create(uuid);
drop table if exists public.group_invite_codes;
