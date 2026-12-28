-- Update 005: cancel limit and tidy plate numbers.
-- Run once: Supabase > SQL Editor > New query > paste > Run.

-- 1. A car that has been On-going for 10 minutes or more can't be cancelled.
create or replace function public.cancel_job(p_job_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_job jobs%rowtype;
begin
  if not public.is_active_user() then raise exception 'Not allowed'; end if;
  if p_reason is null or length(trim(p_reason)) < 3 or length(p_reason) > 220 then
    raise exception 'Give a short reason (at least 3 characters).';
  end if;
  select * into v_job from jobs where id = p_job_id for update;
  if not found or v_job.status not in ('queued', 'ongoing') then
    raise exception 'Only unpaid jobs can be cancelled.';
  end if;
  if v_job.status = 'ongoing' and v_job.started_at <= now() - interval '10 minutes' then
    raise exception 'This car has been washed for 10 minutes or more, so it can no longer be cancelled.';
  end if;
  update jobs set status = 'cancelled', cancel_reason = trim(p_reason) where id = p_job_id;
end;
$$;
revoke all on function public.cancel_job(uuid, text) from public, anon;
grant execute on function public.cancel_job(uuid, text) to authenticated, service_role;

-- 2. Save every plate the same way ("ABC 1234"), so a returning car is found
--    however the plate was typed. Skips a plate if the tidy form already exists.
update public.vehicles v
set plate_number = t.tidy
from (
  select id,
    regexp_replace(
      regexp_replace(upper(regexp_replace(plate_number, '[^A-Za-z0-9]', '', 'g')), '([A-Z])([0-9])', '\1 \2', 'g'),
      '([0-9])([A-Z])', '\1 \2', 'g'
    ) as tidy
  from public.vehicles
) t
where v.id = t.id
  and v.plate_number <> t.tidy
  and not exists (select 1 from public.vehicles o where o.plate_number = t.tidy and o.id <> v.id);
