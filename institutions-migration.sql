-- SIB Institutions (hospitals, labs, universities, research centers, imaging centers, specialty centers, hospital pharmacies)
-- Shared institution system: verified pages, departments (sub-accounts), members with roles,
-- posts (news / events / jobs / training / internships / admission / research / partnerships),
-- applications with private documents, follows, audit log, admin review.
-- NO patient data lives here. Depends on: public.profiles, public.sib_is_admin(), public.sib_can_contribute().

-- ---------- helpers ----------
create or replace function public.sib_try_uuid(t text)
returns uuid language plpgsql immutable set search_path = '' as $$
begin return t::uuid; exception when others then return null; end $$;

-- ---------- tables ----------
create table if not exists public.institutions (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.institutions(id) on delete cascade,
  type text not null check (type in ('hospital','laboratory','university','research_center','imaging_center','specialty_center','pharmacy','department')),
  name text not null check (char_length(name) between 3 and 160),
  tagline text check (char_length(tagline) <= 200),
  description text check (char_length(description) <= 3000),
  city text check (char_length(city) <= 80),
  address text check (char_length(address) <= 250),
  phone text check (char_length(phone) <= 40),
  email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  website text check (website is null or website ~* '^https://'),
  logo_path text,
  cover_path text,
  specialties text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending','verified','rejected','suspended')),
  reject_reason text,
  verified_at timestamptz,
  verified_by uuid,
  plan text not null default 'free',
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((parent_id is null) = (type <> 'department'))
);

create table if not exists public.institution_members (
  institution_id uuid not null references public.institutions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','director','hr','training','research','member')),
  status text not null default 'requested' check (status in ('active','invited','requested')),
  title text check (char_length(title) <= 80),
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (institution_id, user_id)
);

create table if not exists public.institution_documents (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  storage_path text not null,
  doc_type text not null default 'other' check (doc_type in ('license','authorization','registration','other')),
  note text check (char_length(note) <= 300),
  uploaded_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.institution_posts (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  kind text not null check (kind in ('news','event','job','training','internship','admission','research','partnership')),
  title text not null check (char_length(title) between 3 and 160),
  body text check (char_length(body) <= 6000),
  specialty text check (char_length(specialty) <= 80),
  location text check (char_length(location) <= 120),
  starts_at timestamptz,
  deadline date,
  link text check (link is null or link ~* '^https://'),
  status text not null default 'open' check (status in ('open','closed','draft')),
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.institution_applications (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.institution_posts(id) on delete cascade,
  institution_id uuid not null references public.institutions(id) on delete cascade,
  applicant_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  applicant_name text not null check (char_length(applicant_name) between 2 and 120),
  contact_email text not null check (contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (char_length(phone) <= 40),
  message text check (char_length(message) <= 2000),
  doc_path text,
  consent boolean not null check (consent),
  status text not null default 'submitted' check (status in ('submitted','reviewing','accepted','rejected','withdrawn')),
  response text check (char_length(response) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (post_id, applicant_id)
);

create table if not exists public.institution_follows (
  institution_id uuid not null references public.institutions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (institution_id, user_id)
);

create table if not exists public.institution_audit (
  id bigint generated always as identity primary key,
  institution_id uuid not null references public.institutions(id) on delete cascade,
  actor_id uuid,
  action text not null,
  detail jsonb,
  created_at timestamptz not null default now()
);

create index if not exists inst_status_type_idx on public.institutions (status, type);
create index if not exists inst_parent_idx on public.institutions (parent_id);
create index if not exists inst_created_by_idx on public.institutions (created_by);
create index if not exists inst_members_user_idx on public.institution_members (user_id);
create index if not exists inst_docs_inst_idx on public.institution_documents (institution_id);
create index if not exists inst_posts_idx on public.institution_posts (institution_id, kind, status);
create index if not exists inst_apps_applicant_idx on public.institution_applications (applicant_id);
create index if not exists inst_apps_inst_idx on public.institution_applications (institution_id, status);
create index if not exists inst_apps_post_idx on public.institution_applications (post_id);
create index if not exists inst_follows_user_idx on public.institution_follows (user_id);
create index if not exists inst_audit_idx on public.institution_audit (institution_id, created_at desc);

-- ---------- permission helpers ----------
-- Active role of the signed-in user in an institution, or in its parent (parent roles apply to departments).
create or replace function public.sib_inst_role(i uuid)
returns text language sql stable security definer set search_path = '' as $$
  select m.role from public.institution_members m
  where m.status = 'active' and m.user_id = auth.uid()
    and (m.institution_id = i or m.institution_id = (select parent_id from public.institutions where id = i))
  order by case m.role when 'owner' then 1 when 'director' then 2 when 'hr' then 3 when 'training' then 4 when 'research' then 5 else 6 end
  limit 1;
$$;

create or replace function public.sib_inst_manage(i uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.sib_inst_role(i) in ('owner','director'), false);
$$;

create or replace function public.sib_inst_can_kind(i uuid, k text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(case public.sib_inst_role(i)
    when 'owner' then true
    when 'director' then true
    when 'hr' then k in ('job','news','event')
    when 'training' then k in ('training','internship','admission','news','event')
    when 'research' then k in ('research','partnership','news','event')
    else false end, false);
$$;

create or replace function public.sib_inst_trusted()
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is null or public.sib_is_admin();
$$;

revoke all on function public.sib_try_uuid(text), public.sib_inst_role(uuid), public.sib_inst_manage(uuid),
  public.sib_inst_can_kind(uuid, text), public.sib_inst_trusted() from public, anon;
grant execute on function public.sib_try_uuid(text), public.sib_inst_role(uuid), public.sib_inst_manage(uuid),
  public.sib_inst_can_kind(uuid, text), public.sib_inst_trusted() to authenticated;

-- ---------- triggers: institutions ----------
create or replace function public.sib_inst_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare p public.institutions; pending_count int;
begin
  new.created_by := coalesce(auth.uid(), new.created_by);
  new.plan := 'free'; new.reject_reason := null; new.verified_by := null; new.verified_at := null;
  if new.parent_id is null then
    new.status := 'pending';
    select count(*) into pending_count from public.institutions
      where created_by = new.created_by and parent_id is null and status = 'pending';
    if pending_count >= 3 and not public.sib_inst_trusted() then
      raise exception 'too many pending institution requests';
    end if;
  else
    select * into p from public.institutions where id = new.parent_id;
    if not found or p.parent_id is not null then raise exception 'invalid parent institution'; end if;
    if p.status <> 'verified' then raise exception 'parent institution is not verified'; end if;
    if not (public.sib_inst_manage(new.parent_id) or public.sib_inst_trusted()) then raise exception 'not allowed'; end if;
    new.status := 'verified'; new.verified_at := now(); new.verified_by := p.verified_by;
  end if;
  return new;
end $$;

create or replace function public.sib_inst_after_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.parent_id is null then
    insert into public.institution_members (institution_id, user_id, role, status, title)
    values (new.id, new.created_by, 'owner', 'active', null);
  end if;
  insert into public.institution_audit (institution_id, actor_id, action, detail)
  values (new.id, auth.uid(), 'created', jsonb_build_object('type', new.type, 'name', new.name));
  return new;
end $$;

create or replace function public.sib_inst_before_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  new.type := old.type; new.parent_id := old.parent_id; new.created_by := old.created_by; new.created_at := old.created_at;
  if public.sib_inst_trusted() then return new; end if;
  new.plan := old.plan; new.verified_at := old.verified_at; new.verified_by := old.verified_by;
  new.reject_reason := old.reject_reason;
  if old.status = 'rejected' and new.status = 'pending' then
    new.reject_reason := null;
  else
    new.status := old.status;
  end if;
  if old.status = 'verified' then new.name := old.name; end if;
  return new;
end $$;

create or replace function public.sib_inst_after_update()
returns trigger language plpgsql security definer set search_path = '' as $$
declare changed text[];
begin
  changed := array(select k from jsonb_each(to_jsonb(new)) n(k, v)
    where k not in ('updated_at') and to_jsonb(old) -> k is distinct from v);
  if array_length(changed, 1) is not null then
    insert into public.institution_audit (institution_id, actor_id, action, detail)
    values (new.id, auth.uid(), 'updated', jsonb_build_object('fields', changed));
  end if;
  return new;
end $$;

drop trigger if exists sib_inst_bi on public.institutions;
create trigger sib_inst_bi before insert on public.institutions for each row execute function public.sib_inst_before_insert();
drop trigger if exists sib_inst_ai on public.institutions;
create trigger sib_inst_ai after insert on public.institutions for each row execute function public.sib_inst_after_insert();
drop trigger if exists sib_inst_bu on public.institutions;
create trigger sib_inst_bu before update on public.institutions for each row execute function public.sib_inst_before_update();
drop trigger if exists sib_inst_au on public.institutions;
create trigger sib_inst_au after update on public.institutions for each row execute function public.sib_inst_after_update();

-- ---------- triggers: members ----------
create or replace function public.sib_inst_member_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare inst public.institutions;
begin
  select * into inst from public.institutions where id = new.institution_id;
  if not found then raise exception 'institution not found'; end if;
  if inst.parent_id is not null and new.role = 'owner' then raise exception 'departments cannot have an owner'; end if;
  if pg_trigger_depth() > 1 or public.sib_inst_trusted() then return new; end if;
  if new.status = 'active' then raise exception 'members must be invited or request to join'; end if;
  if new.role = 'owner' then raise exception 'owner role is granted by transfer only'; end if;
  new.invited_by := case when new.status = 'invited' then auth.uid() else null end;
  return new;
end $$;

create or replace function public.sib_inst_member_before_update()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_role text;
begin
  if new.institution_id <> old.institution_id or new.user_id <> old.user_id then raise exception 'cannot move membership'; end if;
  if public.sib_inst_trusted() then return new; end if;
  v_role := public.sib_inst_role(old.institution_id);
  if public.sib_inst_manage(old.institution_id) then
    if new.role = 'owner' and old.role <> 'owner' and v_role <> 'owner' then raise exception 'only the owner can grant owner'; end if;
    if old.role = 'owner' and v_role <> 'owner' then raise exception 'only the owner can modify the owner'; end if;
    if new.status is distinct from old.status and not (old.status = 'requested' and new.status = 'active') then
      raise exception 'invalid status change';
    end if;
    new.invited_by := old.invited_by;
    return new;
  elsif auth.uid() = old.user_id then
    if old.status = 'invited' and new.status = 'active' then
      new.role := old.role; new.title := old.title; new.invited_by := old.invited_by;
      return new;
    end if;
  end if;
  raise exception 'not allowed';
end $$;

create or replace function public.sib_inst_member_before_delete()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'owner' and old.status = 'active'
     and exists (select 1 from public.institutions where id = old.institution_id)
     and not exists (select 1 from public.institution_members m
       where m.institution_id = old.institution_id and m.role = 'owner' and m.status = 'active' and m.user_id <> old.user_id) then
    raise exception 'an institution must keep at least one owner';
  end if;
  return old;
end $$;

create or replace function public.sib_inst_member_audit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if exists (select 1 from public.institutions where id = old.institution_id) then
      insert into public.institution_audit (institution_id, actor_id, action, detail)
      values (old.institution_id, auth.uid(), 'member_removed', jsonb_build_object('user', old.user_id, 'role', old.role));
    end if;
    return old;
  end if;
  insert into public.institution_audit (institution_id, actor_id, action, detail)
  values (new.institution_id, auth.uid(), case tg_op when 'INSERT' then 'member_added' else 'member_changed' end,
    jsonb_build_object('user', new.user_id, 'role', new.role, 'status', new.status));
  return new;
end $$;

drop trigger if exists sib_inst_member_bi on public.institution_members;
create trigger sib_inst_member_bi before insert on public.institution_members for each row execute function public.sib_inst_member_before_insert();
drop trigger if exists sib_inst_member_bu on public.institution_members;
create trigger sib_inst_member_bu before update on public.institution_members for each row execute function public.sib_inst_member_before_update();
drop trigger if exists sib_inst_member_bd on public.institution_members;
create trigger sib_inst_member_bd before delete on public.institution_members for each row execute function public.sib_inst_member_before_delete();
drop trigger if exists sib_inst_member_aud on public.institution_members;
create trigger sib_inst_member_aud after insert or update or delete on public.institution_members for each row execute function public.sib_inst_member_audit();

-- ---------- triggers: posts ----------
create or replace function public.sib_inst_post_before()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' then
    new.created_by := coalesce(auth.uid(), new.created_by);
  else
    new.institution_id := old.institution_id; new.created_by := old.created_by; new.kind := old.kind;
  end if;
  return new;
end $$;

create or replace function public.sib_inst_post_audit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if exists (select 1 from public.institutions where id = old.institution_id) then
      insert into public.institution_audit (institution_id, actor_id, action, detail)
      values (old.institution_id, auth.uid(), 'post_deleted', jsonb_build_object('kind', old.kind, 'title', old.title));
    end if;
    return old;
  end if;
  insert into public.institution_audit (institution_id, actor_id, action, detail)
  values (new.institution_id, auth.uid(), 'post_created', jsonb_build_object('kind', new.kind, 'title', new.title));
  return new;
end $$;

drop trigger if exists sib_inst_post_b on public.institution_posts;
create trigger sib_inst_post_b before insert or update on public.institution_posts for each row execute function public.sib_inst_post_before();
drop trigger if exists sib_inst_post_aud on public.institution_posts;
create trigger sib_inst_post_aud after insert or delete on public.institution_posts for each row execute function public.sib_inst_post_audit();

-- ---------- triggers: applications ----------
create or replace function public.sib_inst_app_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare p public.institution_posts;
begin
  select * into p from public.institution_posts where id = new.post_id;
  if not found or p.status <> 'open' or p.kind = 'news' then raise exception 'applications are closed for this post'; end if;
  if p.deadline is not null and p.deadline < current_date then raise exception 'the deadline has passed'; end if;
  if not exists (select 1 from public.institutions where id = p.institution_id and status = 'verified') then
    raise exception 'institution is not verified';
  end if;
  new.institution_id := p.institution_id;
  new.applicant_id := coalesce(auth.uid(), new.applicant_id);
  new.status := 'submitted'; new.response := null;
  return new;
end $$;

create or replace function public.sib_inst_app_before_update()
returns trigger language plpgsql security definer set search_path = '' as $$
declare k text; o public.institution_applications := old;
begin
  new.updated_at := now();
  if public.sib_inst_trusted() then return new; end if;
  select kind into k from public.institution_posts where id = old.post_id;
  if public.sib_inst_can_kind(old.institution_id, k) then
    if old.status = 'withdrawn' or new.status not in ('reviewing','accepted','rejected') then raise exception 'invalid status'; end if;
    new.post_id := o.post_id; new.institution_id := o.institution_id; new.applicant_id := o.applicant_id;
    new.applicant_name := o.applicant_name; new.contact_email := o.contact_email; new.phone := o.phone;
    new.message := o.message; new.doc_path := o.doc_path; new.consent := o.consent; new.created_at := o.created_at;
    return new;
  elsif auth.uid() = old.applicant_id then
    if new.status <> 'withdrawn' or old.status not in ('submitted','reviewing') then raise exception 'applicants can only withdraw'; end if;
    new.post_id := o.post_id; new.institution_id := o.institution_id; new.applicant_id := o.applicant_id;
    new.applicant_name := o.applicant_name; new.contact_email := o.contact_email; new.phone := o.phone;
    new.message := o.message; new.doc_path := o.doc_path; new.consent := o.consent; new.created_at := o.created_at;
    new.response := o.response;
    return new;
  end if;
  raise exception 'not allowed';
end $$;

create or replace function public.sib_inst_app_audit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status is distinct from old.status then
    insert into public.institution_audit (institution_id, actor_id, action, detail)
    values (new.institution_id, auth.uid(), 'application_status', jsonb_build_object('application', new.id, 'status', new.status));
  end if;
  return new;
end $$;

drop trigger if exists sib_inst_app_bi on public.institution_applications;
create trigger sib_inst_app_bi before insert on public.institution_applications for each row execute function public.sib_inst_app_before_insert();
drop trigger if exists sib_inst_app_bu on public.institution_applications;
create trigger sib_inst_app_bu before update on public.institution_applications for each row execute function public.sib_inst_app_before_update();
drop trigger if exists sib_inst_app_au on public.institution_applications;
create trigger sib_inst_app_au after update on public.institution_applications for each row execute function public.sib_inst_app_audit();

revoke all on function public.sib_inst_before_insert(), public.sib_inst_after_insert(), public.sib_inst_before_update(),
  public.sib_inst_after_update(), public.sib_inst_member_before_insert(), public.sib_inst_member_before_update(),
  public.sib_inst_member_before_delete(), public.sib_inst_member_audit(), public.sib_inst_post_before(),
  public.sib_inst_post_audit(), public.sib_inst_app_before_insert(), public.sib_inst_app_before_update(),
  public.sib_inst_app_audit() from public, anon, authenticated;

-- ---------- RPCs ----------
-- Member list: managers see everyone (incl. invited/requested); others see active members of verified institutions.
create or replace function public.sib_inst_members(p_inst uuid, p_include_children boolean default false)
returns table (institution_id uuid, user_id uuid, full_name text, avatar_url text, specialty text, role text, status text, title text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then return; end if;
  return query
  select m.institution_id, m.user_id,
         coalesce(nullif(pr.full_name, ''), nullif(trim(coalesce(pr.first_name, '') || ' ' || coalesce(pr.last_name, '')), ''), pr.username, 'SIB member'),
         pr.avatar_url, pr.specialty, m.role, m.status, m.title, m.created_at
  from public.institution_members m
  join public.institutions i on i.id = m.institution_id
  left join public.profiles pr on pr.id = m.user_id
  where (m.institution_id = p_inst or (p_include_children and i.parent_id = p_inst))
    and (
      public.sib_inst_manage(m.institution_id) or public.sib_is_admin()
      or (m.status = 'active' and i.status = 'verified')
      or m.user_id = auth.uid()
    )
  order by case m.role when 'owner' then 1 when 'director' then 2 else 3 end, m.created_at;
end $$;

create or replace function public.sib_inst_follower_count(p_inst uuid)
returns bigint language sql stable security definer set search_path = '' as $$
  select count(*) from public.institution_follows f
  join public.institutions i on i.id = f.institution_id
  where f.institution_id = p_inst and i.status = 'verified';
$$;

-- Admin review of a root institution request.
create or replace function public.sib_inst_review(p_inst uuid, p_approve boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.sib_is_admin() then raise exception 'not allowed'; end if;
  if not p_approve and (p_reason is null or char_length(trim(p_reason)) < 3) then raise exception 'a reason is required'; end if;
  update public.institutions set
    status = case when p_approve then 'verified' else 'rejected' end,
    reject_reason = case when p_approve then null else trim(p_reason) end,
    verified_at = case when p_approve then now() else null end,
    verified_by = case when p_approve then auth.uid() else null end
  where id = p_inst and parent_id is null and status in ('pending','rejected','suspended','verified');
  if not p_approve then
    update public.institutions set status = 'rejected' where parent_id = p_inst;
  else
    update public.institutions set status = 'verified' where parent_id = p_inst and status <> 'verified';
  end if;
  insert into public.institution_audit (institution_id, actor_id, action, detail)
  values (p_inst, auth.uid(), case when p_approve then 'approved' else 'rejected' end, jsonb_build_object('reason', p_reason));
end $$;

create or replace function public.sib_inst_set_suspended(p_inst uuid, p_suspended boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.sib_is_admin() then raise exception 'not allowed'; end if;
  update public.institutions set status = case when p_suspended then 'suspended' else 'verified' end,
    reject_reason = case when p_suspended then p_reason else null end
  where (id = p_inst or parent_id = p_inst) and status in ('verified','suspended');
  insert into public.institution_audit (institution_id, actor_id, action, detail)
  values (p_inst, auth.uid(), case when p_suspended then 'suspended' else 'unsuspended' end, jsonb_build_object('reason', p_reason));
end $$;

create or replace function public.sib_inst_transfer_owner(p_inst uuid, p_new_owner uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if public.sib_inst_role(p_inst) <> 'owner' then raise exception 'only the owner can transfer ownership'; end if;
  if not exists (select 1 from public.institution_members where institution_id = p_inst and user_id = p_new_owner and status = 'active') then
    raise exception 'the new owner must be an active member';
  end if;
  update public.institution_members set role = 'owner' where institution_id = p_inst and user_id = p_new_owner;
  update public.institution_members set role = 'director' where institution_id = p_inst and user_id = auth.uid() and user_id <> p_new_owner;
end $$;

revoke all on function public.sib_inst_members(uuid, boolean), public.sib_inst_review(uuid, boolean, text),
  public.sib_inst_set_suspended(uuid, boolean, text), public.sib_inst_transfer_owner(uuid, uuid) from public, anon;
grant execute on function public.sib_inst_members(uuid, boolean), public.sib_inst_review(uuid, boolean, text),
  public.sib_inst_set_suspended(uuid, boolean, text), public.sib_inst_transfer_owner(uuid, uuid) to authenticated;
revoke all on function public.sib_inst_follower_count(uuid) from public;
grant execute on function public.sib_inst_follower_count(uuid) to anon, authenticated;

-- ---------- RLS ----------
alter table public.institutions enable row level security;
alter table public.institution_members enable row level security;
alter table public.institution_documents enable row level security;
alter table public.institution_posts enable row level security;
alter table public.institution_applications enable row level security;
alter table public.institution_follows enable row level security;
alter table public.institution_audit enable row level security;

revoke all on public.institutions, public.institution_members, public.institution_documents, public.institution_posts,
  public.institution_applications, public.institution_follows, public.institution_audit from anon, public, authenticated;
grant select on public.institutions, public.institution_posts to anon;
grant select, insert, update, delete on public.institutions, public.institution_members, public.institution_documents,
  public.institution_posts, public.institution_applications to authenticated;
grant select, insert, delete on public.institution_follows to authenticated;
grant select on public.institution_audit to authenticated;

-- institutions
drop policy if exists "inst public read" on public.institutions;
create policy "inst public read" on public.institutions for select to anon, authenticated using (status = 'verified');
drop policy if exists "inst staff read" on public.institutions;
create policy "inst staff read" on public.institutions for select to authenticated
  using (created_by = (select auth.uid()) or public.sib_inst_role(id) is not null or public.sib_is_admin());
drop policy if exists "inst insert" on public.institutions;
create policy "inst insert" on public.institutions for insert to authenticated
  with check (created_by = (select auth.uid())
    and ((parent_id is null and public.sib_can_contribute()) or (parent_id is not null and public.sib_inst_manage(parent_id))));
drop policy if exists "inst update" on public.institutions;
create policy "inst update" on public.institutions for update to authenticated
  using (public.sib_inst_manage(id) or public.sib_is_admin())
  with check (public.sib_inst_manage(id) or public.sib_is_admin());
drop policy if exists "inst delete" on public.institutions;
create policy "inst delete" on public.institutions for delete to authenticated
  using (public.sib_inst_role(id) = 'owner' or (parent_id is not null and public.sib_inst_manage(id)) or public.sib_is_admin());

-- members (list shown through sib_inst_members; direct reads limited to own rows and managers)
drop policy if exists "im read" on public.institution_members;
create policy "im read" on public.institution_members for select to authenticated
  using (user_id = (select auth.uid()) or public.sib_inst_manage(institution_id) or public.sib_is_admin());
drop policy if exists "im insert" on public.institution_members;
create policy "im insert" on public.institution_members for insert to authenticated
  with check (
    (user_id = (select auth.uid()) and status = 'requested' and role = 'member'
      and exists (select 1 from public.institutions i where i.id = institution_id and i.status = 'verified'))
    or (public.sib_inst_manage(institution_id) and status = 'invited' and role <> 'owner'
      and exists (select 1 from public.institutions i where i.id = institution_id and i.status = 'verified'))
  );
drop policy if exists "im update" on public.institution_members;
create policy "im update" on public.institution_members for update to authenticated
  using (user_id = (select auth.uid()) or public.sib_inst_manage(institution_id))
  with check (user_id = (select auth.uid()) or public.sib_inst_manage(institution_id));
drop policy if exists "im delete" on public.institution_members;
create policy "im delete" on public.institution_members for delete to authenticated
  using (user_id = (select auth.uid()) or public.sib_inst_manage(institution_id) or public.sib_is_admin());

-- verification documents: managers and admins only
drop policy if exists "idoc read" on public.institution_documents;
create policy "idoc read" on public.institution_documents for select to authenticated
  using (public.sib_inst_manage(institution_id) or public.sib_is_admin());
drop policy if exists "idoc insert" on public.institution_documents;
create policy "idoc insert" on public.institution_documents for insert to authenticated
  with check (uploaded_by = (select auth.uid()) and public.sib_inst_manage(institution_id));
drop policy if exists "idoc delete" on public.institution_documents;
create policy "idoc delete" on public.institution_documents for delete to authenticated
  using (public.sib_inst_manage(institution_id) or public.sib_is_admin());

-- posts
drop policy if exists "ip public read" on public.institution_posts;
create policy "ip public read" on public.institution_posts for select to anon, authenticated
  using (status <> 'draft' and exists (select 1 from public.institutions i where i.id = institution_id and i.status = 'verified'));
drop policy if exists "ip staff read" on public.institution_posts;
create policy "ip staff read" on public.institution_posts for select to authenticated
  using (public.sib_inst_can_kind(institution_id, kind));
drop policy if exists "ip insert" on public.institution_posts;
create policy "ip insert" on public.institution_posts for insert to authenticated
  with check (created_by = (select auth.uid()) and public.sib_inst_can_kind(institution_id, kind)
    and exists (select 1 from public.institutions i where i.id = institution_id and i.status = 'verified'));
drop policy if exists "ip update" on public.institution_posts;
create policy "ip update" on public.institution_posts for update to authenticated
  using (public.sib_inst_can_kind(institution_id, kind)) with check (public.sib_inst_can_kind(institution_id, kind));
drop policy if exists "ip delete" on public.institution_posts;
create policy "ip delete" on public.institution_posts for delete to authenticated
  using (public.sib_inst_can_kind(institution_id, kind));

-- applications (private to the applicant and the staff responsible for that kind of post)
drop policy if exists "ia read" on public.institution_applications;
create policy "ia read" on public.institution_applications for select to authenticated
  using (applicant_id = (select auth.uid())
    or public.sib_inst_can_kind(institution_id, (select p.kind from public.institution_posts p where p.id = post_id)));
drop policy if exists "ia insert" on public.institution_applications;
create policy "ia insert" on public.institution_applications for insert to authenticated
  with check (applicant_id = (select auth.uid()) and consent);
drop policy if exists "ia update" on public.institution_applications;
create policy "ia update" on public.institution_applications for update to authenticated
  using (applicant_id = (select auth.uid())
    or public.sib_inst_can_kind(institution_id, (select p.kind from public.institution_posts p where p.id = post_id)))
  with check (applicant_id = (select auth.uid())
    or public.sib_inst_can_kind(institution_id, (select p.kind from public.institution_posts p where p.id = post_id)));
drop policy if exists "ia delete" on public.institution_applications;
create policy "ia delete" on public.institution_applications for delete to authenticated
  using (applicant_id = (select auth.uid()));

-- follows
drop policy if exists "if read" on public.institution_follows;
create policy "if read" on public.institution_follows for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "if insert" on public.institution_follows;
create policy "if insert" on public.institution_follows for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.institutions i where i.id = institution_id and i.status = 'verified'));
drop policy if exists "if delete" on public.institution_follows;
create policy "if delete" on public.institution_follows for delete to authenticated using (user_id = (select auth.uid()));

-- audit log: owners/directors and admins read; rows are written only by triggers
drop policy if exists "iaud read" on public.institution_audit;
create policy "iaud read" on public.institution_audit for select to authenticated
  using (public.sib_inst_manage(institution_id) or public.sib_is_admin());

-- ---------- storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('institution-assets', 'institution-assets', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('institution-docs', 'institution-docs', false, 15728640, array['image/jpeg','image/png','image/webp','application/pdf']),
  ('institution-applications', 'institution-applications', false, 10485760, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- logos and covers: path <institution id>/<file>
drop policy if exists "inst assets insert" on storage.objects;
create policy "inst assets insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'institution-assets' and public.sib_inst_manage(public.sib_try_uuid((storage.foldername(name))[1])));
drop policy if exists "inst assets update" on storage.objects;
create policy "inst assets update" on storage.objects for update to authenticated
  using (bucket_id = 'institution-assets' and public.sib_inst_manage(public.sib_try_uuid((storage.foldername(name))[1])));
drop policy if exists "inst assets delete" on storage.objects;
create policy "inst assets delete" on storage.objects for delete to authenticated
  using (bucket_id = 'institution-assets' and public.sib_inst_manage(public.sib_try_uuid((storage.foldername(name))[1])));

-- verification documents: path <institution id>/<file>
drop policy if exists "inst docs read" on storage.objects;
create policy "inst docs read" on storage.objects for select to authenticated
  using (bucket_id = 'institution-docs'
    and (public.sib_inst_manage(public.sib_try_uuid((storage.foldername(name))[1])) or public.sib_is_admin()));
drop policy if exists "inst docs insert" on storage.objects;
create policy "inst docs insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'institution-docs' and public.sib_inst_manage(public.sib_try_uuid((storage.foldername(name))[1])));
drop policy if exists "inst docs delete" on storage.objects;
create policy "inst docs delete" on storage.objects for delete to authenticated
  using (bucket_id = 'institution-docs'
    and (public.sib_inst_manage(public.sib_try_uuid((storage.foldername(name))[1])) or public.sib_is_admin()));

-- application files: path <applicant uid>/<post id>/<file>
drop policy if exists "inst apps read" on storage.objects;
create policy "inst apps read" on storage.objects for select to authenticated
  using (bucket_id = 'institution-applications' and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or exists (select 1 from public.institution_applications a join public.institution_posts p on p.id = a.post_id
               where a.doc_path = objects.name and public.sib_inst_can_kind(a.institution_id, p.kind))));
drop policy if exists "inst apps insert" on storage.objects;
create policy "inst apps insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'institution-applications' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "inst apps delete" on storage.objects;
create policy "inst apps delete" on storage.objects for delete to authenticated
  using (bucket_id = 'institution-applications' and (storage.foldername(name))[1] = (select auth.uid())::text);
