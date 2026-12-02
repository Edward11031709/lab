-- Restore the missing server-side recovery and backup RPCs without recreating
-- the existing history tables or overwriting any business data.

create or replace function public.capture_item_recovery()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
declare kind text; before_snapshot jsonb; after_snapshot jsonb;
begin
  if current_setting('app.restoring_item', true) = 'true' then return coalesce(NEW, OLD); end if;
  if TG_OP = 'INSERT' then
    kind := 'create'; after_snapshot := to_jsonb(NEW);
  elsif TG_OP = 'DELETE' then
    kind := 'delete'; before_snapshot := to_jsonb(OLD);
  else
    before_snapshot := to_jsonb(OLD); after_snapshot := to_jsonb(NEW);
    if before_snapshot - 'updated_at' = after_snapshot - 'updated_at' then return NEW; end if;
    kind := case
      when (before_snapshot->'storage_unit_id', before_snapshot->'layer', before_snapshot->'zone', before_snapshot->'rack', before_snapshot->'rack_row', before_snapshot->'rack_col', before_snapshot->'box_row', before_snapshot->'box_col')
        is distinct from
           (after_snapshot->'storage_unit_id', after_snapshot->'layer', after_snapshot->'zone', after_snapshot->'rack', after_snapshot->'rack_row', after_snapshot->'rack_col', after_snapshot->'box_row', after_snapshot->'box_col') then 'move'
      when NEW.is_used_up and not OLD.is_used_up then 'used_up'
      when NEW.quantity is distinct from OLD.quantity then 'quantity'
      else 'edit'
    end;
  end if;
  insert into public.item_operation_history(item_id,lab_id,actor_id,action,before_state,after_state)
  values(coalesce(NEW.id,OLD.id),coalesce(NEW.lab_id,OLD.lab_id),auth.uid(),kind,before_snapshot,after_snapshot);
  return coalesce(NEW,OLD);
end;
$$;
revoke all on function public.capture_item_recovery() from public, anon, authenticated;

do $$
begin
  if not exists (select 1 from pg_trigger where tgrelid='public.freezer_items'::regclass and tgname='capture_item_recovery' and not tgisinternal) then
    create trigger capture_item_recovery after insert or update or delete on public.freezer_items for each row execute function public.capture_item_recovery();
  end if;
end;
$$;

create index if not exists item_recovery_operation_idx on public.item_operation_history(operation_key,created_at);

create or replace function public.undo_item_operation(_operation_key text)
returns integer language plpgsql security definer set search_path=public,pg_temp
as $$
declare h public.item_operation_history%rowtype; current_snapshot jsonb; original public.freezer_items%rowtype; restored_count integer:=0; assignments text;
begin
  if auth.uid() is null then raise exception 'RECOVERY_FORBIDDEN'; end if;
  perform pg_advisory_xact_lock(hashtextextended('item-recovery',0));
  if not exists(select 1 from public.item_operation_history where operation_key=_operation_key and undone_at is null and action<>'create') then raise exception 'RECOVERY_ALREADY_DONE'; end if;
  for h in select * from public.item_operation_history where operation_key=_operation_key order by case when action='delete' then 0 else 1 end,created_at for update loop
    if h.undone_at is not null or h.action='create' or h.before_state is null then raise exception 'RECOVERY_UNSUPPORTED'; end if;
    if (public.is_system_admin(auth.uid()) or (h.lab_id in (select public.get_user_lab_ids(auth.uid())) and ((h.before_state->>'user_id')::uuid=auth.uid() or public.has_lab_role(auth.uid(),h.lab_id,array['lab_manager'::public.app_role])))) is not true then raise exception 'RECOVERY_FORBIDDEN'; end if;
    if h.after_state is not null and h.after_state->>'lab_id' is distinct from h.before_state->>'lab_id' then raise exception 'RECOVERY_FORBIDDEN'; end if;
    perform 1 from public.freezer_items where id=h.item_id for update;
    select to_jsonb(f) into current_snapshot from public.freezer_items f where id=h.item_id;
    if (h.action='delete' and current_snapshot is not null) or (h.action<>'delete' and (current_snapshot is null or current_snapshot-'updated_at' is distinct from h.after_state-'updated_at')) then raise exception 'RECOVERY_CONFLICT'; end if;
    if exists(select 1 from public.item_operation_history newer where newer.item_id=h.item_id and newer.created_at>h.created_at and newer.operation_key<>h.operation_key and newer.undone_at is null) then raise exception 'RECOVERY_CONFLICT'; end if;
    if h.before_state->>'storage_unit_id' is null or not exists(select 1 from public.storage_units where id=(h.before_state->>'storage_unit_id')::uuid and lab_id=h.lab_id) then raise exception 'RECOVERY_LOCATION_MISSING'; end if;
    restored_count:=restored_count+1;
  end loop;
  perform set_config('app.restoring_item','true',true);
  select string_agg(format('%I = r.%I',attname,attname),',' order by attnum) into assignments
  from pg_attribute where attrelid='public.freezer_items'::regclass and attnum>0 and not attisdropped;
  for h in select * from public.item_operation_history where operation_key=_operation_key order by case when action='delete' then 0 else 1 end,created_at loop
    original:=jsonb_populate_record(null::public.freezer_items,h.before_state);
    if h.action='delete' then insert into public.freezer_items select original.*;
    else execute format('update public.freezer_items f set %s from jsonb_populate_record(null::public.freezer_items,$1) r where f.id=$2',assignments) using h.before_state,h.item_id;
    end if;
    insert into public.item_audit_log(lab_id,item_id,item_name,action,actor_id,details)
    values(h.lab_id,h.item_id,original.item_name,'restore',auth.uid(),jsonb_build_object('operation_key',_operation_key,'original_action',h.action));
  end loop;
  update public.item_operation_history set undone_at=clock_timestamp(),undone_by=auth.uid() where operation_key=_operation_key;
  return restored_count;
end;
$$;
revoke all on function public.undo_item_operation(text) from public, anon;
grant execute on function public.undo_item_operation(text) to authenticated;

create or replace function public.record_backup_download(_backup_id uuid)
returns void language plpgsql security definer set search_path=public,pg_temp
as $$
begin
  if auth.uid() is null or not exists(select 1 from public.lab_backup_runs r where r.id=_backup_id and r.status='complete' and (public.is_system_admin(auth.uid()) or public.has_lab_role(auth.uid(),r.lab_id,array['lab_manager'::public.app_role]))) then
    raise exception 'Access denied' using errcode='42501';
  end if;
  insert into public.backup_download_log(backup_id,user_id) values(_backup_id,auth.uid());
end;
$$;
revoke all on function public.record_backup_download(uuid) from public, anon;
grant execute on function public.record_backup_download(uuid) to authenticated;

create or replace function public.verify_scheduled_job(_job text,_token text)
returns boolean language sql stable security definer set search_path=public,pg_temp
as $$ select exists(select 1 from public.scheduled_job_credentials where job_name=_job and token=_token and length(_token)=64); $$;
revoke all on function public.verify_scheduled_job(text,text) from public, anon, authenticated;
grant execute on function public.verify_scheduled_job(text,text) to service_role;

drop policy if exists "Lab leaders download private backups" on storage.objects;
create policy "Lab managers download private backups" on storage.objects for select to authenticated
using (bucket_id='lab-backups' and exists(
  select 1 from public.lab_backup_runs r where r.file_path=name and r.status='complete'
  and (public.is_system_admin((select auth.uid())) or public.has_lab_role((select auth.uid()),r.lab_id,array['lab_manager'::public.app_role]))
));
