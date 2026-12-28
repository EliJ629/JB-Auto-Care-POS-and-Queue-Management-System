-- JB Auto Care: database schema, security rules and seed prices.
-- Run once in Supabase: SQL Editor > New query > paste > Run.
-- This file already includes every later update. If you ran an older copy,
-- run the files in supabase/migrations instead.

create extension if not exists pgcrypto;

-- ---------- Tables ----------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 80),
  role text not null default 'manager' check (role in ('manager', 'admin')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 2 and 80),
  phone text check (phone is null or phone ~ '^09[0-9]{9}$'),
  commission_rate numeric(5,2) constraint staff_commission_rate_check
    check (commission_rate is null or (commission_rate >= 1 and commission_rate <= 100 and commission_rate = round(commission_rate))),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.staff_duty (
  staff_id uuid not null references public.staff (id) on delete cascade,
  duty_date date not null default (now() at time zone 'Asia/Manila')::date,
  set_by uuid references public.profiles (id),
  primary key (staff_id, duty_date)
);

create table public.vehicle_types (
  id serial primary key,
  name text not null unique,
  category text not null check (category in ('car', 'motorcycle')),
  size_tier text check (size_tier in ('small', 'medium', 'large', 'xl', 'van')),
  examples text,
  sort_order int not null default 0,
  is_active boolean not null default true
);

create table public.services (
  id serial primary key,
  name text not null unique,
  kind text not null check (kind in ('wash', 'addon', 'package', 'detailing', 'flat', 'motorcycle')),
  price_mode text not null check (price_mode in ('per_type', 'per_tier', 'flat', 'minimum')),
  includes text,
  sort_order int not null default 0,
  is_active boolean not null default true
);

create table public.service_prices (
  id serial primary key,
  service_id int not null references public.services (id) on delete cascade,
  vehicle_type_id int references public.vehicle_types (id) on delete cascade,
  size_tier text check (size_tier in ('small', 'medium', 'large', 'xl', 'van')),
  price numeric(10,2) not null check (price >= 0 and price <= 100000),
  check (num_nonnulls(vehicle_type_id, size_tier) <= 1)
);
create unique index service_prices_unique on public.service_prices
  (service_id, coalesce(vehicle_type_id, 0), coalesce(size_tier, ''));

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 2 and 80),
  contact_number text check (contact_number is null or contact_number ~ '^09[0-9]{9}$'),
  created_at timestamptz not null default now()
);

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id) on delete cascade,
  plate_number text not null unique check (plate_number ~ '^[A-Z0-9 -]{2,10}$'),
  vehicle_type_id int not null references public.vehicle_types (id),
  model text check (model is null or char_length(model) <= 60),
  created_at timestamptz not null default now()
);

create table public.shifts (
  id uuid primary key default gen_random_uuid(),
  manager_id uuid not null references public.profiles (id),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  opening_float numeric(10,2) not null default 0 check (opening_float >= 0 and opening_float <= 100000),
  cash_counted numeric(10,2) check (cash_counted is null or cash_counted >= 0)
);
create unique index one_open_shift_per_manager on public.shifts (manager_id) where ended_at is null;

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  job_no bigint generated always as identity unique,
  customer_id uuid not null references public.customers (id),
  vehicle_id uuid not null references public.vehicles (id),
  vehicle_type_id int not null references public.vehicle_types (id),
  size_tier text check (size_tier in ('small', 'medium', 'large', 'xl', 'van')),
  staff_id uuid not null references public.staff (id),
  status text not null check (status in ('queued', 'ongoing', 'done', 'cancelled', 'void')),
  total numeric(10,2) not null constraint jobs_total_check check (total >= 0 and total <= 100000),
  adjustment numeric(10,2) not null default 0 constraint jobs_adjustment_check check (adjustment between -100000 and 100000),
  payment_method text check (payment_method in ('cash', 'gcash')),
  created_by uuid not null references public.profiles (id),
  shift_id uuid references public.shifts (id),
  paid_shift_id uuid references public.shifts (id),
  queued_at timestamptz,
  started_at timestamptz,
  done_at timestamptz,
  cancel_reason text check (cancel_reason is null or char_length(cancel_reason) <= 200),
  void_reason text check (void_reason is null or char_length(void_reason) <= 200),
  created_at timestamptz not null default now()
);
create index jobs_status_idx on public.jobs (status);
create index jobs_done_at_idx on public.jobs (done_at);

-- Every washer who worked on a job (one or more).
create table public.job_staff (
  job_id uuid not null references public.jobs (id) on delete cascade,
  staff_id uuid not null references public.staff (id),
  primary key (job_id, staff_id)
);
create index job_staff_staff_idx on public.job_staff (staff_id);

-- A car can be on the board (Queue or On-going) only once.
create unique index jobs_one_open_per_vehicle on public.jobs (vehicle_id) where status in ('queued', 'ongoing');

create table public.job_items (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  service_id int references public.services (id),
  description text not null check (char_length(description) between 1 and 80),
  list_price numeric(10,2) not null check (list_price >= 0),
  charged_price numeric(10,2) not null check (charged_price >= 0 and charged_price <= 100000),
  is_custom boolean not null default false
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id),
  method text not null check (method in ('cash', 'gcash')),
  amount numeric(10,2) not null check (amount >= 0),
  cash_received numeric(10,2),
  change_given numeric(10,2),
  paymongo_intent_id text unique,
  status text not null check (status in ('pending', 'paid', 'failed', 'expired', 'refunded')),
  shift_id uuid references public.shifts (id),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  table_name text not null,
  record_id text,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

-- ---------- Helper functions ----------

create or replace function public.is_active_user()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and is_active);
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and is_active and role = 'admin');
$$;

-- Managers cannot change a job after it is paid or voided.
create or replace function public.guard_closed_jobs()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.status in ('done', 'void') and not public.is_admin() and auth.uid() is not null then
    raise exception 'Only an admin can change a paid job';
  end if;
  return new;
end;
$$;
create trigger jobs_guard before update on public.jobs
  for each row execute function public.guard_closed_jobs();

-- Audit trail for money and settings.
create or replace function public.write_audit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into audit_log (actor_id, action, table_name, record_id, before, after)
  values (
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    coalesce((case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end) ->> 'id', null),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end;
$$;
create trigger audit_service_prices after insert or update or delete on public.service_prices
  for each row execute function public.write_audit();
create trigger audit_services after insert or update or delete on public.services
  for each row execute function public.write_audit();
create trigger audit_staff after insert or update or delete on public.staff
  for each row execute function public.write_audit();
create trigger audit_profiles after update on public.profiles
  for each row execute function public.write_audit();
create trigger audit_payments after insert or update on public.payments
  for each row execute function public.write_audit();
create trigger audit_jobs_status after update of status, total on public.jobs
  for each row execute function public.write_audit();

-- Closes a job and records its payment in one step, so a job can never be
-- marked done without a payment row (or paid twice).
create or replace function public.complete_job_payment(
  p_job_id uuid,
  p_method text,
  p_cash_received numeric default null,
  p_intent_id text default null
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_job jobs%rowtype;
  v_shift uuid;
  v_payment uuid;
begin
  if auth.uid() is not null and not public.is_active_user() then
    raise exception 'Not allowed';
  end if;
  if p_method not in ('cash', 'gcash') then
    raise exception 'Invalid payment method';
  end if;

  select * into v_job from jobs where id = p_job_id for update;
  if not found then raise exception 'Job not found'; end if;
  if v_job.status <> 'ongoing' then raise exception 'Job is not waiting for payment'; end if;

  if p_method = 'cash' and (p_cash_received is null or p_cash_received < v_job.total) then
    raise exception 'Cash received is less than the total';
  end if;

  if auth.uid() is not null then
    select id into v_shift from shifts where manager_id = auth.uid() and ended_at is null;
  else
    v_shift := v_job.shift_id;
  end if;

  if p_method = 'gcash' and p_intent_id is not null then
    update payments set status = 'paid', paid_at = now(), shift_id = coalesce(v_shift, shift_id)
      where paymongo_intent_id = p_intent_id and job_id = p_job_id
      returning id into v_payment;
  end if;

  if v_payment is null then
    insert into payments (job_id, method, amount, cash_received, change_given, status, shift_id, paid_at, paymongo_intent_id)
    values (
      p_job_id, p_method, v_job.total,
      case when p_method = 'cash' then p_cash_received end,
      case when p_method = 'cash' then p_cash_received - v_job.total end,
      'paid', v_shift, now(), p_intent_id
    )
    returning id into v_payment;
  end if;

  update jobs set status = 'done', payment_method = p_method, done_at = now(), paid_shift_id = v_shift
    where id = p_job_id;

  return v_payment;
end;
$$;
revoke all on function public.complete_job_payment(uuid, text, numeric, text) from public, anon;
grant execute on function public.complete_job_payment(uuid, text, numeric, text) to authenticated, service_role;

-- ---------- Row Level Security ----------

alter table public.profiles enable row level security;
alter table public.staff enable row level security;
alter table public.staff_duty enable row level security;
alter table public.vehicle_types enable row level security;
alter table public.services enable row level security;
alter table public.service_prices enable row level security;
alter table public.customers enable row level security;
alter table public.vehicles enable row level security;
alter table public.shifts enable row level security;
alter table public.jobs enable row level security;
alter table public.job_items enable row level security;
alter table public.job_staff enable row level security;
alter table public.payments enable row level security;
alter table public.audit_log enable row level security;

-- Everyone signed in and active can read the working data.
create policy "read profiles" on public.profiles for select using (public.is_active_user());
create policy "read staff" on public.staff for select using (public.is_active_user());
create policy "read duty" on public.staff_duty for select using (public.is_active_user());
create policy "read vehicle types" on public.vehicle_types for select using (public.is_active_user());
create policy "read services" on public.services for select using (public.is_active_user());
create policy "read prices" on public.service_prices for select using (public.is_active_user());
create policy "read customers" on public.customers for select using (public.is_active_user());
create policy "read vehicles" on public.vehicles for select using (public.is_active_user());
create policy "read shifts" on public.shifts for select using (public.is_active_user());
create policy "read jobs" on public.jobs for select using (public.is_active_user());
create policy "read job items" on public.job_items for select using (public.is_active_user());
create policy "read job staff" on public.job_staff for select using (public.is_active_user());
create policy "read payments" on public.payments for select using (public.is_active_user());
create policy "read audit" on public.audit_log for select using (public.is_admin());

-- Counter work: managers and admins.
create policy "write duty" on public.staff_duty for all using (public.is_active_user()) with check (public.is_active_user());
create policy "insert customers" on public.customers for insert with check (public.is_active_user());
create policy "update customers" on public.customers for update using (public.is_active_user());
create policy "insert vehicles" on public.vehicles for insert with check (public.is_active_user());
create policy "update vehicles" on public.vehicles for update using (public.is_active_user());
create policy "open own shift" on public.shifts for insert with check (manager_id = auth.uid() and public.is_active_user());
create policy "close own shift" on public.shifts for update using (manager_id = auth.uid() or public.is_admin());
create policy "insert jobs" on public.jobs for insert with check (public.is_active_user() and created_by = auth.uid());
create policy "update jobs" on public.jobs for update using (public.is_active_user());
create policy "insert job items" on public.job_items for insert with check (public.is_active_user());
create policy "insert job staff" on public.job_staff for insert with check (public.is_active_user());
create policy "insert payments" on public.payments for insert with check (public.is_active_user());
create policy "update payments" on public.payments for update using (public.is_active_user());

-- Admin only: prices, services, staff and accounts.
create policy "admin vehicle types" on public.vehicle_types for all using (public.is_admin()) with check (public.is_admin());
create policy "admin services" on public.services for all using (public.is_admin()) with check (public.is_admin());
create policy "admin prices" on public.service_prices for all using (public.is_admin()) with check (public.is_admin());
create policy "admin staff" on public.staff for all using (public.is_admin()) with check (public.is_admin());
create policy "admin profiles" on public.profiles for update using (public.is_admin()) with check (public.is_admin());

-- Live updates for the job board and the GCash window.
alter publication supabase_realtime add table public.jobs, public.payments;

-- ---------- Seed: vehicle types and prices (price list effective Aug 22, 2026) ----------

insert into public.vehicle_types (name, category, size_tier, examples, sort_order) values
  ('Small', 'car', 'small', 'Sedan, Wigo, Swift, Eon', 1),
  ('Medium 1', 'car', 'medium', '5-seaters', 2),
  ('Medium 2', 'car', 'medium', 'Hilux pickup, 7-seaters', 3),
  ('Ford Ranger', 'car', 'large', 'Ford Ranger', 4),
  ('Large Pickup', 'car', 'xl', 'Ram, Tundra, big BYD', 5),
  ('Large', 'car', 'large', 'Fortuner, MU-X, Innova', 6),
  ('Extra Large', 'car', 'xl', 'Land Cruiser, Van, Patrol', 7),
  ('High Roof', 'car', 'van', 'High-roof vans', 8),
  ('Artista Van', 'car', 'van', 'Artista vans', 9),
  ('Motorcycle', 'motorcycle', null, 'Click, XRM, Sniper', 10),
  ('Big Motorbike', 'motorcycle', null, 'Big bikes', 11);

insert into public.services (name, kind, price_mode, includes, sort_order) values
  ('Base wash', 'wash', 'per_type', 'Body wash, vacuum, tire black', 1),
  ('Armor All', 'addon', 'per_type', null, 2),
  ('Underwash', 'addon', 'per_type', null, 3),
  ('Wax', 'addon', 'per_type', null, 4),
  ('Motor wash with Armor', 'motorcycle', 'per_type', 'Regular motorcycle wash with Armor All', 5),
  ('Big motorbike wash', 'motorcycle', 'per_type', null, 6),
  ('Big motorbike with Armor', 'motorcycle', 'per_type', null, 7),
  ('Big motorbike with Wax', 'motorcycle', 'per_type', null, 8),
  ('Complete Package', 'package', 'per_tier', 'Free Bac to Zero, engine wash or engine dry clean', 9),
  ('Package 1,000', 'package', 'flat', 'Bac to Zero, body wash, vacuum, tire black, Armor All', 10),
  ('Interior Detailing Full-All-In', 'detailing', 'per_tier', 'Pull-out carpet, body wash, tire black, vacuum, Bac to Zero', 11),
  ('Exterior Detailing', 'detailing', 'per_tier', 'Body wash, tire black, vacuum, underwash', 12),
  ('Wax Buff', 'detailing', 'per_tier', null, 13),
  ('Bac to Zero only', 'flat', 'flat', null, 14),
  ('Engine wash', 'flat', 'flat', null, 15),
  ('Pull-out carpet', 'flat', 'minimum', 'Price depends on the car; minimum shown', 16),
  ('Glass cleaning', 'flat', 'flat', null, 17),
  ('Headlight restoration, single', 'flat', 'flat', null, 18),
  ('Headlight restoration, double', 'flat', 'flat', null, 19);

-- Per vehicle type: base wash, Armor All, underwash, wax.
insert into public.service_prices (service_id, vehicle_type_id, price)
select s.id, vt.id, p.price
from (values
  ('Small', 'Base wash', 200), ('Small', 'Armor All', 100), ('Small', 'Underwash', 200), ('Small', 'Wax', 250),
  ('Medium 1', 'Base wash', 250), ('Medium 1', 'Armor All', 120), ('Medium 1', 'Underwash', 250), ('Medium 1', 'Wax', 370),
  ('Medium 2', 'Base wash', 300), ('Medium 2', 'Armor All', 120), ('Medium 2', 'Underwash', 300), ('Medium 2', 'Wax', 370),
  ('Ford Ranger', 'Base wash', 320), ('Ford Ranger', 'Armor All', 120), ('Ford Ranger', 'Underwash', 320), ('Ford Ranger', 'Wax', 370),
  ('Large Pickup', 'Base wash', 350), ('Large Pickup', 'Armor All', 150), ('Large Pickup', 'Underwash', 350), ('Large Pickup', 'Wax', 370),
  ('Large', 'Base wash', 320), ('Large', 'Armor All', 150), ('Large', 'Underwash', 320), ('Large', 'Wax', 400),
  ('Extra Large', 'Base wash', 370), ('Extra Large', 'Armor All', 150), ('Extra Large', 'Underwash', 370), ('Extra Large', 'Wax', 400),
  ('High Roof', 'Base wash', 400), ('High Roof', 'Armor All', 150), ('High Roof', 'Underwash', 400), ('High Roof', 'Wax', 500),
  ('Artista Van', 'Base wash', 500), ('Artista Van', 'Armor All', 170), ('Artista Van', 'Underwash', 500), ('Artista Van', 'Wax', 500),
  ('Motorcycle', 'Motor wash with Armor', 250),
  ('Big Motorbike', 'Big motorbike wash', 300),
  ('Big Motorbike', 'Big motorbike with Armor', 360),
  ('Big Motorbike', 'Big motorbike with Wax', 500)
) as p(type_name, service_name, price)
join public.vehicle_types vt on vt.name = p.type_name
join public.services s on s.name = p.service_name;

-- Per size tier: packages and detailing.
insert into public.service_prices (service_id, size_tier, price)
select s.id, p.tier, p.price
from (values
  ('Complete Package', 'small', 1600), ('Complete Package', 'medium', 1800), ('Complete Package', 'large', 1900),
  ('Complete Package', 'xl', 2000), ('Complete Package', 'van', 2100),
  ('Interior Detailing Full-All-In', 'small', 5000), ('Interior Detailing Full-All-In', 'medium', 6000),
  ('Interior Detailing Full-All-In', 'large', 7000), ('Interior Detailing Full-All-In', 'xl', 8000),
  ('Exterior Detailing', 'small', 5000), ('Exterior Detailing', 'medium', 6000),
  ('Exterior Detailing', 'large', 7000), ('Exterior Detailing', 'xl', 8000),
  ('Wax Buff', 'small', 1500), ('Wax Buff', 'medium', 2000), ('Wax Buff', 'large', 2500), ('Wax Buff', 'xl', 3000)
) as p(service_name, tier, price)
join public.services s on s.name = p.service_name;

-- Flat prices, any vehicle.
insert into public.service_prices (service_id, price)
select s.id, p.price
from (values
  ('Package 1,000', 1000), ('Bac to Zero only', 800), ('Engine wash', 300), ('Pull-out carpet', 2000),
  ('Glass cleaning', 1500), ('Headlight restoration, single', 500), ('Headlight restoration, double', 800)
) as p(service_name, price)
join public.services s on s.name = p.service_name;

-- ---------- Security update (same as migrations/004_security.sql) ----------

-- 1. GCash can only be marked paid by PayMongo's webhook (or the server's
--    test button), never straight from a signed-in session.
create or replace function public.complete_job_payment(
  p_job_id uuid,
  p_method text,
  p_cash_received numeric default null,
  p_intent_id text default null
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_job jobs%rowtype;
  v_shift uuid;
  v_payment uuid;
begin
  if auth.uid() is not null and not public.is_active_user() then
    raise exception 'Not allowed';
  end if;
  if p_method not in ('cash', 'gcash') then
    raise exception 'Invalid payment method';
  end if;
  if p_method = 'gcash' and auth.uid() is not null then
    raise exception 'GCash payments are confirmed by PayMongo only';
  end if;

  select * into v_job from jobs where id = p_job_id for update;
  if not found then raise exception 'Job not found'; end if;
  if v_job.status <> 'ongoing' then raise exception 'Job is not waiting for payment'; end if;

  if p_method = 'cash' and (p_cash_received is null or p_cash_received < v_job.total or p_cash_received > 100000) then
    raise exception 'Cash received is less than the total';
  end if;

  if auth.uid() is not null then
    select id into v_shift from shifts where manager_id = auth.uid() and ended_at is null;
  else
    v_shift := v_job.shift_id;
  end if;

  if p_method = 'gcash' and p_intent_id is not null then
    update payments set status = 'paid', paid_at = now(), shift_id = coalesce(v_shift, shift_id)
      where paymongo_intent_id = p_intent_id and job_id = p_job_id
      returning id into v_payment;
  end if;

  if v_payment is null then
    insert into payments (job_id, method, amount, cash_received, change_given, status, shift_id, paid_at, paymongo_intent_id)
    values (
      p_job_id, p_method, v_job.total,
      case when p_method = 'cash' then p_cash_received end,
      case when p_method = 'cash' then p_cash_received - v_job.total end,
      'paid', v_shift, now(), p_intent_id
    )
    returning id into v_payment;
  end if;

  update jobs set status = 'done', payment_method = p_method, done_at = now(), paid_shift_id = v_shift
    where id = p_job_id;

  return v_payment;
end;
$$;
revoke all on function public.complete_job_payment(uuid, text, numeric, text) from public, anon;
grant execute on function public.complete_job_payment(uuid, text, numeric, text) to authenticated, service_role;

-- 2. Starting and cancelling a job go through checked functions. Managers can
--    no longer edit a job row directly (total, status, washer...).
create or replace function public.start_job(p_job_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_active_user() then raise exception 'Not allowed'; end if;
  perform 1 from jobs where id = p_job_id and status = 'queued' for update;
  if not found then raise exception 'This job was already started or closed.'; end if;
  -- Its washers must not be working on another car.
  if exists (
    select 1
    from job_staff mine
    join job_staff other on other.staff_id = mine.staff_id and other.job_id <> mine.job_id
    join jobs j on j.id = other.job_id and j.status = 'ongoing'
    where mine.job_id = p_job_id
  ) then
    raise exception 'A washer on this car is still busy on another car.';
  end if;
  update jobs set status = 'ongoing', started_at = now() where id = p_job_id;
end;
$$;

create or replace function public.cancel_job(p_job_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_active_user() then raise exception 'Not allowed'; end if;
  if p_reason is null or length(trim(p_reason)) < 3 or length(p_reason) > 200 then
    raise exception 'Give a short reason (at least 3 characters).';
  end if;
  update jobs set status = 'cancelled', cancel_reason = trim(p_reason)
    where id = p_job_id and status in ('queued', 'ongoing');
  if not found then raise exception 'Only unpaid jobs can be cancelled.'; end if;
end;
$$;

revoke all on function public.start_job(uuid) from public, anon;
revoke all on function public.cancel_job(uuid, text) from public, anon;
grant execute on function public.start_job(uuid) to authenticated, service_role;
grant execute on function public.cancel_job(uuid, text) to authenticated, service_role;

drop policy if exists "update jobs" on public.jobs;
drop policy if exists "admin update jobs" on public.jobs;
create policy "admin update jobs" on public.jobs for update using (public.is_admin()) with check (public.is_admin());

-- New jobs start in the Queue or On-going, unpaid, under the user's own name.
drop policy if exists "insert jobs" on public.jobs;
create policy "insert jobs" on public.jobs for insert with check (
  public.is_active_user()
  and created_by = auth.uid()
  and status in ('queued', 'ongoing')
  and done_at is null
  and payment_method is null
  and paid_shift_id is null
);

-- 3. Services and washers can only be added to the user's own open job.
drop policy if exists "insert job items" on public.job_items;
create policy "insert job items" on public.job_items for insert with check (
  public.is_active_user()
  and exists (
    select 1 from public.jobs j
    where j.id = job_items.job_id and j.created_by = auth.uid() and j.status in ('queued', 'ongoing')
  )
);

drop policy if exists "insert job staff" on public.job_staff;
create policy "insert job staff" on public.job_staff for insert with check (
  public.is_active_user()
  and exists (
    select 1 from public.jobs j
    where j.id = job_staff.job_id and j.created_by = auth.uid() and j.status in ('queued', 'ongoing')
  )
);

-- 4. Payments: a signed-in user may only create a pending GCash request for
--    the exact total of an open job. Paid rows come from complete_job_payment;
--    only an Admin can change a payment (refund on void).
drop policy if exists "insert payments" on public.payments;
create policy "insert payments" on public.payments for insert with check (
  public.is_active_user()
  and method = 'gcash'
  and status = 'pending'
  and paid_at is null
  and exists (
    select 1 from public.jobs j
    where j.id = payments.job_id and j.status = 'ongoing' and j.total = payments.amount
  )
);
drop policy if exists "update payments" on public.payments;
drop policy if exists "admin update payments" on public.payments;
create policy "admin update payments" on public.payments for update using (public.is_admin()) with check (public.is_admin());

-- 5. Shifts: a manager can only close their own open shift. The opening cash
--    and start time can't be changed afterwards.
drop policy if exists "close own shift" on public.shifts;
create policy "close own shift" on public.shifts for update
  using ((manager_id = auth.uid() and ended_at is null) or public.is_admin())
  with check (manager_id = auth.uid() or public.is_admin());
revoke update on public.shifts from authenticated;
grant update (ended_at, cash_counted) on public.shifts to authenticated;

-- ---------- Cancel limit and plates (same as migrations/005_cancel_limit_and_plates.sql) ----------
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
