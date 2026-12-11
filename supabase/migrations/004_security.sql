-- Update 004: tighter database rules.
-- Run once: Supabase > SQL Editor > New query > paste > Run.
--
-- Why: the publishable key is public (it is in every page), so a signed-in
-- manager could talk to the database directly, skipping the app's screens.
-- These rules make the database itself refuse anything the app wouldn't do.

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
