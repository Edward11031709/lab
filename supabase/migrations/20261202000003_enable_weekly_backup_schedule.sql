create schema if not exists extensions;
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
insert into public.scheduled_job_credentials(job_name) values ('weekly-backup') on conflict (job_name) do nothing;
do $$
begin
  if exists (select 1 from cron.job where jobname='lab-weekly-backup') then
    perform cron.unschedule((select jobid from cron.job where jobname='lab-weekly-backup' limit 1));
  end if;
  perform cron.schedule(
    'lab-weekly-backup','0 18 * * 0',
    $job$
      select net.http_post(
        url := 'https://bmwhsjmwqgccyadqphgc.supabase.co/functions/v1/weekly-backup',
        headers := jsonb_build_object('Content-Type','application/json','x-job-token',(select token from public.scheduled_job_credentials where job_name='weekly-backup')),
        body := '{}'::jsonb,
        timeout_milliseconds := 600000
      );
    $job$
  );
end;
$$;
