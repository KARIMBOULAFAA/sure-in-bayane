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
drop table if exists public.group_code_attempts;
drop trigger if exists sib_message_guard on public.group_messages;
drop function if exists public.sib_message_guard();
drop policy if exists m_answer on public.research_group_members;
create policy m_answer on public.research_group_members for update to authenticated
  using (user_id = (select auth.uid()) and status = 'pending' and invited_by is distinct from (select auth.uid()))
  with check (user_id = (select auth.uid()) and status in ('accepted','declined') and invited_by is distinct from (select auth.uid()));
drop policy if exists m_review_requests on public.research_group_members;
create policy m_review_requests on public.research_group_members for update to authenticated
  using (status = 'pending' and invited_by = user_id and user_id <> auth.uid() and role = 'member' and public.sib_owner(group_id))
  with check (status in ('accepted','declined') and user_id <> (select auth.uid()) and role = 'member' and public.sib_owner(group_id));
