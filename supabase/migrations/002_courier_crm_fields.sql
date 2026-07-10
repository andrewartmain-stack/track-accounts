-- Courier Accounts Studio — migration 2
-- Extends the schema to match the richer "polished" sub-fleet sheet:
-- IBAN/commission/contract on couriers, an account_id + a
-- transfer-required flag on courier_platform_status, free-text
-- recommenders on referrals, and a running notes log per courier.
--
-- Paste this whole file into the Supabase SQL Editor and run it once,
-- on top of an existing schema.sql-provisioned project.

-- ============================================================
-- couriers: financial + contract fields
-- ============================================================

alter table couriers
  add column iban text,
  add column commission_rate numeric(5,4),
  add column contract_status text not null default 'Not Sent'
    check (contract_status in ('Not Sent','Sent','Signed'));

-- ============================================================
-- courier_platform_status: account id + transfer-required flag
-- ============================================================

-- transfer_required only means something while status is "Not Applied" —
-- it flags that the account needs a transfer initiated (e.g. moving an
-- existing account between fleets) rather than a fresh application.
alter table courier_platform_status
  add column account_id text,
  add column transfer_required boolean not null default false;

-- ============================================================
-- referrals: free-text recommenders (not always a tracked courier)
-- ============================================================

alter table referrals
  alter column referrer_courier_id drop not null,
  add column referrer_name text,
  add column referrer_phone text;

update referrals r set referrer_name = c.name
  from couriers c where c.id = r.referrer_courier_id and r.referrer_name is null;

-- ============================================================
-- courier_notes: running, append-only note log per courier
-- ============================================================

create table courier_notes (
  id uuid primary key default gen_random_uuid(),
  courier_id uuid not null references couriers(id) on delete cascade,
  manager_id uuid not null references managers(id),
  body text not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

alter table courier_notes enable row level security;
create policy courier_notes_select on courier_notes for select using (is_admin() or manager_id = current_manager_id());
create policy courier_notes_insert on courier_notes for insert with check (is_admin() or manager_id = current_manager_id());
create policy courier_notes_delete on courier_notes for delete using (is_admin());
-- No update policy: notes are an immutable log, not editable in place.

alter publication supabase_realtime add table courier_notes;
alter table courier_notes replica identity full;

-- Keep the manager_id sync trigger covering the new table too, so
-- reassigning a courier to a different manager still cascades.
create or replace function sync_courier_manager_id() returns trigger
language plpgsql security definer as $$
begin
  update courier_platform_status set manager_id = new.manager_id where courier_id = new.id;
  update requests set manager_id = new.manager_id where courier_id = new.id;
  update referrals set manager_id = new.manager_id where referred_courier_id = new.id;
  update courier_notes set manager_id = new.manager_id where courier_id = new.id;
  return new;
end;
$$;
