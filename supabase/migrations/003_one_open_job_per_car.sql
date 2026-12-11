-- Update 003: a car can be on the board (Queue or On-going) only once.
-- Run once: Supabase > SQL Editor > New query > paste > Run.

-- If a car is already on the board twice, keep its newest open job and
-- cancel the older ones, so the rule below can be switched on.
update public.jobs j
set status = 'cancelled', cancel_reason = 'Duplicate open job, closed by update 003'
where j.status in ('queued', 'ongoing')
  and exists (
    select 1 from public.jobs newer
    where newer.vehicle_id = j.vehicle_id
      and newer.status in ('queued', 'ongoing')
      and newer.created_at > j.created_at
  );

create unique index if not exists jobs_one_open_per_vehicle
  on public.jobs (vehicle_id)
  where status in ('queued', 'ongoing');
