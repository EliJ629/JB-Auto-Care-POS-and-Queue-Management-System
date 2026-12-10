-- Update 002: several washers per car, an editable total, stricter commission.
-- You already ran schema.sql, so run only this file once:
-- Supabase > SQL Editor > New query > paste > Run.

-- 1. Several washers can work on one car.
create table if not exists public.job_staff (
  job_id uuid not null references public.jobs (id) on delete cascade,
  staff_id uuid not null references public.staff (id),
  primary key (job_id, staff_id)
);
create index if not exists job_staff_staff_idx on public.job_staff (staff_id);

-- Copy the washer of every existing job into the new table.
insert into public.job_staff (job_id, staff_id)
select id, staff_id from public.jobs
on conflict do nothing;

alter table public.job_staff enable row level security;
drop policy if exists "read job staff" on public.job_staff;
create policy "read job staff" on public.job_staff for select using (public.is_active_user());
drop policy if exists "insert job staff" on public.job_staff;
create policy "insert job staff" on public.job_staff for insert with check (public.is_active_user());

-- 2. The total amount can differ from the sum of the services.
-- adjustment = total minus the services' sum (negative is a discount).
alter table public.jobs add column if not exists adjustment numeric(10,2) not null default 0;
alter table public.jobs drop constraint if exists jobs_adjustment_check;
alter table public.jobs add constraint jobs_adjustment_check check (adjustment between -100000 and 100000);
alter table public.jobs drop constraint if exists jobs_total_check;
alter table public.jobs add constraint jobs_total_check check (total >= 0 and total <= 100000);

-- 3. Commission: empty, or a whole number from 1 to 100.
update public.staff set commission_rate = null where commission_rate = 0;
update public.staff set commission_rate = round(commission_rate) where commission_rate is not null;
alter table public.staff drop constraint if exists staff_commission_rate_check;
alter table public.staff add constraint staff_commission_rate_check
  check (commission_rate is null or (commission_rate >= 1 and commission_rate <= 100 and commission_rate = round(commission_rate)));
