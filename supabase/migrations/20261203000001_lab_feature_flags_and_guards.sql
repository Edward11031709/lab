create table if not exists public.lab_feature_flags (
  lab_id uuid not null references public.labs(id) on delete cascade,
  feature_key text not null check (feature_key in ('duties','meetings','instrument_booking','personal_schedule','audit_log','backups')),
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id),
  primary key (lab_id,feature_key)
);
alter table public.lab_feature_flags enable row level security;
drop policy if exists lab_feature_flags_read_member on public.lab_feature_flags;
create policy lab_feature_flags_read_member on public.lab_feature_flags for select to authenticated
using (public.is_system_admin(auth.uid()) or public.has_lab_role(auth.uid(),lab_id,array['lab_manager'::public.app_role,'lab_member'::public.app_role]));
revoke insert,update,delete on public.lab_feature_flags from anon,authenticated;
grant select on public.lab_feature_flags to authenticated;
create or replace function public.set_lab_feature_flag(_lab_id uuid,_feature_key text,_enabled boolean)
returns void language plpgsql security definer set search_path=public,pg_temp
as $$
begin
 if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
 if _feature_key not in ('duties','meetings','instrument_booking','personal_schedule','audit_log','backups') then raise exception 'INVALID_FEATURE'; end if;
 if not (public.is_system_admin(auth.uid()) or public.has_lab_role(auth.uid(),_lab_id,array['lab_manager'::public.app_role])) then
   raise exception 'LAB_MANAGER_REQUIRED' using errcode='42501';
 end if;
 insert into public.lab_feature_flags(lab_id,feature_key,enabled,updated_at,updated_by)
 values(_lab_id,_feature_key,_enabled,now(),auth.uid())
 on conflict(lab_id,feature_key) do update set enabled=excluded.enabled,updated_at=excluded.updated_at,updated_by=excluded.updated_by;
end $$;
revoke all on function public.set_lab_feature_flag(uuid,text,boolean) from public,anon;
grant execute on function public.set_lab_feature_flag(uuid,text,boolean) to authenticated;
create or replace function public.guard_lab_feature_write()
returns trigger language plpgsql security definer set search_path=public,pg_temp
as $$
declare lab uuid; feature text; is_enabled boolean;
begin
 if tg_table_name='lab_meetings' then lab:=coalesce(new.lab_id,old.lab_id); feature:='meetings';
 elsif tg_table_name='lab_duties' then lab:=coalesce(new.lab_id,old.lab_id); feature:='duties';
 elsif tg_table_name='instruments' then lab:=coalesce(new.lab_id,old.lab_id); feature:='instrument_booking';
 elsif tg_table_name='instrument_bookings' then
   select lab_id into lab from public.instruments where id=coalesce(new.instrument_id,old.instrument_id);
   feature:='instrument_booking';
 else return coalesce(new,old); end if;
 select enabled into is_enabled from public.lab_feature_flags where lab_id=lab and feature_key=feature;
 if is_enabled is false then raise exception 'FEATURE_DISABLED:%',feature using errcode='55000'; end if;
 return coalesce(new,old);
end $$;
revoke all on function public.guard_lab_feature_write() from public,anon,authenticated;
do $$
declare t text;
begin
 foreach t in array array['lab_meetings','lab_duties','instruments','instrument_bookings'] loop
  execute format('drop trigger if exists guard_lab_feature_write on public.%I',t);
  execute format('create trigger guard_lab_feature_write before insert or update or delete on public.%I for each row execute function public.guard_lab_feature_write()',t);
 end loop;
end $$;
