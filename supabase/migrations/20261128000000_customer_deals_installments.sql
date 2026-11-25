-- ALHANA MOTORS: customer transactions (cash / installment / reservation / trade-in ...), installment schedule,
-- payments with receipts, and the "Installments follow-up center" summary. Manager only.
-- Apply after 20261127000000_vehicle_video_upload.sql. Safe to re-run.

begin;

create sequence if not exists public.deal_no_seq start 1;
create sequence if not exists public.receipt_no_seq start 1;

create table if not exists public.deals (
  id uuid primary key default gen_random_uuid(),
  deal_no text not null unique,
  deal_type text not null default 'cash_sale' check (deal_type in
    ('cash_sale','installment_sale','reservation','trade_in','buy_from_customer','cancellation','refund','other')),
  status text not null default 'new' check (status in ('new','review','approved','completed','cancelled','defaulted')),
  customer_name text not null check (length(trim(customer_name)) between 2 and 120),
  customer_phone text check (customer_phone is null or length(customer_phone) <= 30),
  alt_phone text check (alt_phone is null or length(alt_phone) <= 30),
  customer_address text check (customer_address is null or length(customer_address) <= 400),
  national_id text check (national_id is null or length(national_id) <= 30),
  vehicle_id uuid references public.vehicles (id) on delete set null,
  vehicle_title text check (vehicle_title is null or length(vehicle_title) <= 200),
  vehicle_year integer check (vehicle_year is null or vehicle_year between 1950 and 2100),
  plate_number text check (plate_number is null or length(plate_number) <= 30),
  vehicle_state text check (vehicle_state is null or length(vehicle_state) <= 300),
  list_price numeric(14,2) check (list_price is null or list_price >= 0),
  final_price numeric(14,2) check (final_price is null or final_price >= 0),
  discount_egp numeric(14,2) not null default 0 check (discount_egp >= 0),
  paid_amount numeric(14,2) not null default 0 check (paid_amount >= 0),   -- maintained by record_payment()
  payment_method text check (payment_method is null or payment_method in ('cash','transfer','card','cheque','other')),
  payment_date date,
  down_payment numeric(14,2) check (down_payment is null or down_payment >= 0),
  installments_count integer check (installments_count is null or installments_count between 1 and 120),
  installment_amount numeric(14,2),
  frequency text not null default 'monthly' check (frequency in ('monthly','quarterly','other')),
  interval_months integer not null default 1 check (interval_months between 1 and 24),
  first_due_date date,
  admin_fee numeric(14,2) not null default 0 check (admin_fee >= 0),
  guarantor_name text check (guarantor_name is null or length(guarantor_name) <= 120),
  guarantor_phone text check (guarantor_phone is null or length(guarantor_phone) <= 30),
  installment_request_status text check (installment_request_status is null or installment_request_status in ('review','accepted','rejected')),
  required_docs text check (required_docs is null or length(required_docs) <= 1000),
  trade_in jsonb not null default '{}'::jsonb check (jsonb_typeof(trade_in) = 'object'),
  assigned_employee_id uuid references public.employees (id) on delete set null,
  notes text check (notes is null or length(notes) <= 4000),
  attachments jsonb not null default '[]'::jsonb check (jsonb_typeof(attachments) = 'array'),
  created_by uuid,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists deals_status_idx on public.deals (status, created_at desc);
create index if not exists deals_vehicle_idx on public.deals (vehicle_id);

create table if not exists public.deal_installments (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals (id) on delete cascade,
  seq integer not null check (seq >= 1),
  due_date date not null,
  amount numeric(14,2) not null check (amount >= 0),
  paid_amount numeric(14,2) not null default 0 check (paid_amount >= 0),
  paid_at timestamptz,
  unique (deal_id, seq)
);
create index if not exists deal_installments_due_idx on public.deal_installments (due_date) where paid_amount < amount;

create table if not exists public.deal_payments (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals (id) on delete cascade,
  installment_id uuid references public.deal_installments (id) on delete set null,
  receipt_no text not null unique,
  amount numeric(14,2) not null check (amount > 0),
  kind text not null default 'installment' check (kind in ('down_payment','cash','installment','settlement')),
  method text check (method is null or method in ('cash','transfer','card','cheque','other')),
  paid_at timestamptz not null default now(),
  notes text check (notes is null or length(notes) <= 1000),
  created_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists deal_payments_deal_idx on public.deal_payments (deal_id, paid_at desc);
create index if not exists deal_payments_paid_idx on public.deal_payments (paid_at desc);

-- Numbers: DL-0001, RC-000001
create or replace function public.deals_fill_no()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.deal_no is null or length(trim(new.deal_no)) = 0 then
    new.deal_no := 'DL-' || lpad(nextval('public.deal_no_seq')::text, 4, '0');
  end if;
  if new.created_by is null then new.created_by := auth.uid(); end if;
  return new;
end; $$;
drop trigger if exists deals_fill_no on public.deals;
create trigger deals_fill_no before insert on public.deals for each row execute function public.deals_fill_no();
drop trigger if exists deals_set_updated_at on public.deals;
create trigger deals_set_updated_at before update on public.deals for each row execute function public.set_updated_at();

-- Manager only (permission-based employee access comes in a later phase).
alter table public.deals enable row level security;
alter table public.deal_installments enable row level security;
alter table public.deal_payments enable row level security;
revoke all on table public.deals, public.deal_installments, public.deal_payments from public, anon, authenticated;
grant select, insert, update, delete on table public.deals to authenticated;
grant select, insert, update, delete on table public.deal_installments to authenticated;
grant select on table public.deal_payments to authenticated;     -- payments are written only through record_payment()
grant usage, select on sequence public.deal_no_seq to authenticated;
drop policy if exists deals_admin_all on public.deals;
create policy deals_admin_all on public.deals for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists deal_installments_admin_all on public.deal_installments;
create policy deal_installments_admin_all on public.deal_installments for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists deal_payments_admin_read on public.deal_payments;
create policy deal_payments_admin_read on public.deal_payments for select to authenticated using (public.is_admin());

-- Private bucket for ID photos, contracts, receipts and other documents.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('deal-files', 'deal-files', false, 10485760, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;
drop policy if exists deal_files_admin_select on storage.objects;
create policy deal_files_admin_select on storage.objects for select to authenticated using (bucket_id = 'deal-files' and public.is_admin());
drop policy if exists deal_files_admin_insert on storage.objects;
create policy deal_files_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'deal-files' and (storage.foldername(name))[1] = 'deals' and public.is_admin());
drop policy if exists deal_files_admin_delete on storage.objects;
create policy deal_files_admin_delete on storage.objects for delete to authenticated using (bucket_id = 'deal-files' and public.is_admin());

-- ---------------------------------------------------------------------------
-- Installment schedule: financed amount = final price - down payment + admin fee, split evenly,
-- the last installment absorbs the rounding difference. Refuses to rebuild a schedule that already has payments.
-- ---------------------------------------------------------------------------
create or replace function public.generate_installments(p_deal_id uuid)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  d public.deals%rowtype;
  financed numeric(14,2);
  base numeric(14,2);
  step integer;
  n integer;
  k integer;
begin
  if not public.is_admin() then raise exception 'Administrator access required' using errcode = '42501'; end if;
  select * into d from public.deals where id = p_deal_id for update;
  if not found then raise exception 'deal not found' using errcode = 'P0002'; end if;
  if d.final_price is null or d.installments_count is null or d.first_due_date is null then
    raise exception 'final price, installments count and first due date are required' using errcode = '22023';
  end if;
  if exists (select 1 from public.deal_installments where deal_id = p_deal_id and paid_amount > 0) then
    raise exception 'schedule already has payments' using errcode = '23514';
  end if;
  financed := d.final_price - coalesce(d.down_payment, 0) + d.admin_fee;
  if financed < 0 then raise exception 'down payment exceeds the price' using errcode = '22023'; end if;
  n := d.installments_count;
  step := case d.frequency when 'monthly' then 1 when 'quarterly' then 3 else d.interval_months end;
  base := trunc(financed / n, 2);
  delete from public.deal_installments where deal_id = p_deal_id;
  for k in 1..n loop
    insert into public.deal_installments (deal_id, seq, due_date, amount)
    values (p_deal_id, k, (d.first_due_date + make_interval(months => step * (k - 1)))::date,
            case when k = n then financed - base * (n - 1) else base end);
  end loop;
  update public.deals set installment_amount = base where id = p_deal_id;
  return n;
end; $$;
revoke all on function public.generate_installments(uuid) from public, anon;
grant execute on function public.generate_installments(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Record a payment (atomic). kind 'down_payment' / 'cash' count toward the deal only;
-- 'installment' / 'settlement' are applied to installments (given one first, then oldest unpaid).
-- ---------------------------------------------------------------------------
create or replace function public.record_payment(
  p_deal_id uuid, p_amount numeric, p_kind text default 'installment', p_method text default 'cash',
  p_paid_at timestamptz default now(), p_installment_id uuid default null, p_notes text default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  d public.deals%rowtype;
  left_amount numeric(14,2) := p_amount;
  inst record;
  take numeric(14,2);
  first_inst uuid := null;
  receipt text;
  pay_id uuid;
  owed_total numeric(14,2);
begin
  if not public.is_admin() then raise exception 'Administrator access required' using errcode = '42501'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'amount must be positive' using errcode = '22023'; end if;
  if p_kind not in ('down_payment','cash','installment','settlement') then raise exception 'invalid kind' using errcode = '22023'; end if;
  select * into d from public.deals where id = p_deal_id for update;
  if not found then raise exception 'deal not found' using errcode = 'P0002'; end if;
  if d.status = 'cancelled' then raise exception 'deal is cancelled' using errcode = '23514'; end if;

  owed_total := coalesce(d.final_price, 0) + d.admin_fee;
  if d.paid_amount + p_amount > owed_total + 0.001 then
    raise exception 'amount exceeds the remaining balance' using errcode = '23514';
  end if;

  if p_kind in ('installment','settlement') then
    for inst in
      select * from public.deal_installments
      where deal_id = p_deal_id and paid_amount < amount
      order by (id = p_installment_id) desc, seq
      for update
    loop
      exit when left_amount <= 0;
      take := least(left_amount, inst.amount - inst.paid_amount);
      update public.deal_installments
        set paid_amount = paid_amount + take,
            paid_at = case when paid_amount + take >= amount then p_paid_at else paid_at end
        where id = inst.id;
      if first_inst is null then first_inst := inst.id; end if;
      left_amount := left_amount - take;
    end loop;
    if left_amount > 0.001 then raise exception 'amount exceeds the unpaid installments' using errcode = '23514'; end if;
  end if;

  receipt := 'RC-' || lpad(nextval('public.receipt_no_seq')::text, 6, '0');
  insert into public.deal_payments (deal_id, installment_id, receipt_no, amount, kind, method, paid_at, notes, created_by)
  values (p_deal_id, first_inst, receipt, p_amount, p_kind, p_method, p_paid_at, p_notes, auth.uid())
  returning id into pay_id;

  update public.deals
    set paid_amount = paid_amount + p_amount,
        status = case when paid_amount + p_amount >= owed_total - 0.001 and status in ('new','review','approved','defaulted') then 'completed'
                      when status = 'defaulted' then 'approved' else status end
    where id = p_deal_id;

  return jsonb_build_object('payment_id', pay_id, 'receipt_no', receipt);
end; $$;
revoke all on function public.record_payment(uuid, numeric, text, text, timestamptz, uuid, text) from public, anon;
grant execute on function public.record_payment(uuid, numeric, text, text, timestamptz, uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Installments follow-up center
-- ---------------------------------------------------------------------------
create or replace function public.get_installments_center()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Africa/Cairo')::date;
  month_start timestamptz := (date_trunc('month', now() at time zone 'Africa/Cairo')) at time zone 'Africa/Cairo';
  day_start timestamptz := (today::timestamp) at time zone 'Africa/Cairo';
  result jsonb;
begin
  if not public.is_admin() then raise exception 'Administrator access required' using errcode = '42501'; end if;
  with open_inst as (
    select i.*, d.deal_no, d.customer_name, d.customer_phone, d.status as deal_status
    from public.deal_installments i
    join public.deals d on d.id = i.deal_id
    where i.paid_amount < i.amount and d.status not in ('cancelled','completed') and not d.is_archived
  ), overdue as (select * from open_inst where due_date < today),
  defaulting as (
    select deal_id, deal_no, customer_name, customer_phone, count(*) as late_count, sum(amount - paid_amount) as late_amount, min(due_date) as oldest_due
    from overdue group by deal_id, deal_no, customer_name, customer_phone
  )
  select jsonb_build_object(
    'today', today,
    'remaining_total', coalesce((select sum(greatest(0, coalesce(final_price,0) + admin_fee - paid_amount)) from public.deals
                                  where status not in ('cancelled','completed') and not is_archived
                                    and deal_type in ('installment_sale','cash_sale','trade_in')), 0),
    'due_today', jsonb_build_object('count', (select count(*) from open_inst where due_date = today),
                                    'amount', coalesce((select sum(amount - paid_amount) from open_inst where due_date = today), 0)),
    'upcoming_7', jsonb_build_object('count', (select count(*) from open_inst where due_date > today and due_date <= today + 7),
                                     'amount', coalesce((select sum(amount - paid_amount) from open_inst where due_date > today and due_date <= today + 7), 0)),
    'overdue', jsonb_build_object('count', (select count(*) from overdue),
                                  'amount', coalesce((select sum(amount - paid_amount) from overdue), 0)),
    'collected_today', coalesce((select sum(amount) from public.deal_payments where paid_at >= day_start), 0),
    'collected_month', coalesce((select sum(amount) from public.deal_payments where paid_at >= month_start), 0),
    'defaulted_customers', coalesce((select jsonb_agg(to_jsonb(x) order by x.late_count desc, x.oldest_due)
        from (select * from defaulting where late_count >= 3 union
              select dd.id, dd.deal_no, dd.customer_name, dd.customer_phone, coalesce(df.late_count, 0), coalesce(df.late_amount, 0), df.oldest_due
              from public.deals dd left join defaulting df on df.deal_id = dd.id where dd.status = 'defaulted' and not dd.is_archived) x), '[]'::jsonb),
    'overdue_list', coalesce((select jsonb_agg(jsonb_build_object('deal_id', deal_id, 'deal_no', deal_no, 'customer_name', customer_name, 'customer_phone', customer_phone,
                  'seq', seq, 'due_date', due_date, 'remaining', amount - paid_amount, 'days_late', today - due_date) order by due_date)
        from (select * from overdue order by due_date limit 30) o), '[]'::jsonb),
    'upcoming_list', coalesce((select jsonb_agg(jsonb_build_object('deal_id', deal_id, 'deal_no', deal_no, 'customer_name', customer_name, 'customer_phone', customer_phone,
                  'seq', seq, 'due_date', due_date, 'remaining', amount - paid_amount) order by due_date)
        from (select * from open_inst where due_date >= today order by due_date limit 30) u), '[]'::jsonb)
  ) into result;
  return result;
end; $$;
revoke all on function public.get_installments_center() from public, anon;
grant execute on function public.get_installments_center() to authenticated;

commit;
