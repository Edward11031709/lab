-- Public signup is intentionally limited to unassigned accounts.
create table if not exists public.registration_attempts (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  username_hash text not null,
  created_at timestamptz not null default now()
);
alter table public.registration_attempts enable row level security;
revoke all on table public.registration_attempts from public, anon, authenticated;
grant all on table public.registration_attempts to service_role;
create index if not exists registration_attempts_ip_created_idx on public.registration_attempts (ip_hash, created_at desc);
create index if not exists registration_attempts_username_created_idx on public.registration_attempts (username_hash, created_at desc);

create or replace function public.get_lab_members(_lab_id uuid)
returns table(user_id uuid, username text, display_name text)
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare caller_id uuid := auth.uid();
begin
  if caller_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if not public.is_system_admin(caller_id)
     and not public.has_lab_role(caller_id, _lab_id, array['lab_manager'::public.app_role, 'lab_member'::public.app_role]) then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  return query
  select distinct p.user_id, p.username, p.display_name
  from public.user_roles r join public.profiles p on p.user_id = r.user_id
  where r.lab_id = _lab_id
  order by p.display_name, p.username;
end;
$$;

create or replace function public.get_assignable_users(_lab_id uuid)
returns table(user_id uuid, username text, display_name text)
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare caller_id uuid := auth.uid(); caller_is_admin boolean;
begin
  if caller_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  caller_is_admin := public.is_system_admin(caller_id);
  if not caller_is_admin and not public.has_lab_role(caller_id, _lab_id, array['lab_manager'::public.app_role]) then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  if not exists (select 1 from public.labs l where l.id = _lab_id) then raise exception 'Lab not found' using errcode = 'P0002'; end if;
  return query
  select p.user_id, p.username, p.display_name
  from public.profiles p
  where not exists (select 1 from public.user_roles r where r.user_id = p.user_id and r.lab_id = _lab_id)
  order by p.display_name, p.username;
end;
$$;

create or replace function public.assign_lab_user(_lab_id uuid, _user_id uuid, _role public.app_role)
returns uuid
language plpgsql security definer set search_path = public, pg_temp
as $$
declare caller_id uuid := auth.uid(); caller_is_admin boolean; new_role_id uuid;
begin
  if caller_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  caller_is_admin := public.is_system_admin(caller_id);
  if _role not in ('lab_manager'::public.app_role, 'lab_member'::public.app_role) then
    raise exception 'Only lab_manager and lab_member can be assigned to a lab' using errcode = '22023';
  end if;
  if not caller_is_admin and (_role <> 'lab_member'::public.app_role
     or not public.has_lab_role(caller_id, _lab_id, array['lab_manager'::public.app_role])) then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  if not exists (select 1 from public.labs l where l.id = _lab_id) then raise exception 'Lab not found' using errcode = 'P0002'; end if;
  if not exists (select 1 from public.profiles p where p.user_id = _user_id) then raise exception 'Account not found' using errcode = 'P0002'; end if;
  if exists (select 1 from public.user_roles r where r.user_id = _user_id and r.lab_id = _lab_id) then
    raise exception 'Account already has access to this lab' using errcode = '23505';
  end if;
  insert into public.user_roles (user_id, role, lab_id) values (_user_id, _role, _lab_id) returning id into new_role_id;
  return new_role_id;
end;
$$;

create or replace function public.set_lab_user_role(_lab_id uuid, _user_id uuid, _role public.app_role)
returns uuid
language plpgsql security definer set search_path = public, pg_temp
as $$
declare caller_id uuid := auth.uid(); new_role_id uuid;
begin
  if caller_id is null or not public.is_system_admin(caller_id) then
    raise exception 'System administrator required' using errcode = '42501';
  end if;
  if _role not in ('lab_manager'::public.app_role, 'lab_member'::public.app_role) then raise exception 'Invalid lab role' using errcode = '22023'; end if;
  if not exists (select 1 from public.user_roles r where r.user_id = _user_id and r.lab_id = _lab_id) then
    raise exception 'Account is not assigned to this lab' using errcode = 'P0002';
  end if;
  delete from public.user_roles where user_id = _user_id and lab_id = _lab_id;
  insert into public.user_roles (user_id, role, lab_id) values (_user_id, _role, _lab_id) returning id into new_role_id;
  return new_role_id;
end;
$$;

create or replace function public.remove_lab_user(_lab_id uuid, _user_id uuid)
returns boolean
language plpgsql security definer set search_path = public, pg_temp
as $$
declare caller_id uuid := auth.uid(); caller_is_admin boolean; target_has_only_member_roles boolean;
begin
  if caller_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  caller_is_admin := public.is_system_admin(caller_id);
  if not caller_is_admin and not public.has_lab_role(caller_id, _lab_id, array['lab_manager'::public.app_role]) then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  select bool_and(r.role = 'lab_member'::public.app_role) into target_has_only_member_roles
  from public.user_roles r where r.user_id = _user_id and r.lab_id = _lab_id;
  if target_has_only_member_roles is null then return false; end if;
  if not caller_is_admin and not target_has_only_member_roles then
    raise exception 'Lab managers may remove lab members only' using errcode = '42501';
  end if;
  delete from public.user_roles where user_id = _user_id and lab_id = _lab_id;
  return found;
end;
$$;

create or replace function public.get_unassigned_users()
returns table(user_id uuid, display_name text, username text)
language plpgsql stable security definer set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or not public.is_system_admin(auth.uid()) then
    raise exception 'System administrator required' using errcode = '42501';
  end if;
  return query
  select p.user_id, p.display_name, p.username from public.profiles p
  where not exists (select 1 from public.user_roles r where r.user_id = p.user_id)
  order by p.display_name, p.username;
end;
$$;

revoke all on function public.get_lab_members(uuid) from public, anon;
revoke all on function public.get_assignable_users(uuid) from public, anon;
revoke all on function public.assign_lab_user(uuid, uuid, public.app_role) from public, anon;
revoke all on function public.set_lab_user_role(uuid, uuid, public.app_role) from public, anon;
revoke all on function public.remove_lab_user(uuid, uuid) from public, anon;
revoke all on function public.get_unassigned_users() from public, anon;
grant execute on function public.get_lab_members(uuid) to authenticated;
grant execute on function public.get_assignable_users(uuid) to authenticated;
grant execute on function public.assign_lab_user(uuid, uuid, public.app_role) to authenticated;
grant execute on function public.set_lab_user_role(uuid, uuid, public.app_role) to authenticated;
grant execute on function public.remove_lab_user(uuid, uuid) to authenticated;
grant execute on function public.get_unassigned_users() to authenticated;