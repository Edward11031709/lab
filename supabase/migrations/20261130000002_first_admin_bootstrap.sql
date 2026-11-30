-- One-time first-admin claim. The plaintext token is never stored in the database or repository.
create table if not exists public.admin_bootstrap_tokens (
  token_hash text primary key,
  created_at timestamptz not null default now()
);
alter table public.admin_bootstrap_tokens enable row level security;
revoke all on table public.admin_bootstrap_tokens from anon, authenticated;
grant all on table public.admin_bootstrap_tokens to service_role;

create or replace function public.claim_first_admin(_user_id uuid, _token_hash text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  claimed_hash text;
begin
  if exists (select 1 from public.user_roles where role = 'system_admin'::public.app_role) then
    return false;
  end if;
  delete from public.admin_bootstrap_tokens
  where token_hash = _token_hash
  returning token_hash into claimed_hash;
  if claimed_hash is null then
    return false;
  end if;
  insert into public.user_roles (user_id, role, lab_id)
  values (_user_id, 'system_admin'::public.app_role, null);
  return true;
end;
$$;

revoke all on function public.claim_first_admin(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_first_admin(uuid, text) to service_role;

-- Hash of a high-entropy one-time token; plaintext is delivered privately to the project owner.
insert into public.admin_bootstrap_tokens (token_hash)
values ('4775391cb79298484c887fcc00a2c5b194ff2ed6c5246f8d7a403cf68eac207b');
