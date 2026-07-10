-- Courier Accounts Studio — initial schema
-- Paste this whole file into the Supabase SQL Editor and run it once,
-- on a brand-new project.

-- ============================================================
-- Tables
-- ============================================================

create table managers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now(),
  archived_at timestamptz
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin','manager')),
  manager_id uuid references managers(id),
  display_name text,
  created_at timestamptz not null default now(),
  constraint role_manager_pairing check (
    (role = 'admin' and manager_id is null) or
    (role = 'manager' and manager_id is not null)
  )
);

create table couriers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text not null,
  manager_id uuid not null references managers(id),
  city text,
  iban text,
  commission_rate numeric(5,4),
  contract_status text not null default 'Not Sent' check (contract_status in ('Not Sent','Sent','Signed')),
  document_path text,
  selfie_path text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- Normalized per-platform status (one row per courier x platform).
-- Maps 1:1 onto the app's Kanban model and gives one clean realtime
-- event per card move, instead of diffing a whole-row JSONB array.
create table courier_platform_status (
  id uuid primary key default gen_random_uuid(),
  courier_id uuid not null references couriers(id) on delete cascade,
  manager_id uuid not null references managers(id),
  platform text not null check (platform in ('Bolt','Wolt','Glovo')),
  status text not null check (status in ('Not Applied','Waiting for Activation','Active','Rejected')) default 'Not Applied',
  account_id text,
  -- Only meaningful while status is "Not Applied" — flags that the
  -- account needs a transfer initiated rather than a fresh application.
  transfer_required boolean not null default false,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  unique (courier_id, platform)
);

create table requests (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('Change phone number','Change email','Change city','Offboarding','Transfer','Block account','Unblock account','Other')),
  courier_id uuid not null references couriers(id) on delete cascade,
  manager_id uuid not null references managers(id),
  platform text check (platform in ('Bolt','Wolt','Glovo')),
  notes text,
  attachment_path text,
  status text not null check (status in ('Open','In Progress','Resolved')) default 'Open',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- Dedicated referrals table (tracks bonus/payment status per referral).
-- referrer_courier_id is nullable because recommenders are often
-- outside recruiters, not couriers tracked in this system — referrer_name
-- is the source of truth for display; the courier link is opportunistic.
create table referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_courier_id uuid references couriers(id) on delete cascade,
  referrer_name text,
  referrer_phone text,
  referred_courier_id uuid not null unique references couriers(id) on delete cascade,
  manager_id uuid not null references managers(id), -- = referred courier's manager_id
  bonus_amount numeric(10,2),
  bonus_status text not null check (bonus_status in ('Not Due','Pending','Paid')) default 'Not Due',
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

-- Running, append-only note log per courier.
create table courier_notes (
  id uuid primary key default gen_random_uuid(),
  courier_id uuid not null references couriers(id) on delete cascade,
  manager_id uuid not null references managers(id),
  body text not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- Keep denormalized manager_id in sync if a courier is ever reassigned
-- to a different manager.
create function sync_courier_manager_id() returns trigger
language plpgsql security definer as $$
begin
  update courier_platform_status set manager_id = new.manager_id where courier_id = new.id;
  update requests set manager_id = new.manager_id where courier_id = new.id;
  update referrals set manager_id = new.manager_id where referred_courier_id = new.id;
  update courier_notes set manager_id = new.manager_id where courier_id = new.id;
  return new;
end;
$$;

create trigger trg_sync_courier_manager_id
  after update of manager_id on couriers
  for each row execute function sync_courier_manager_id();

-- ============================================================
-- Row Level Security helper functions
-- (security definer + owned by the SQL-editor role => bypasses RLS
-- internally, so these never cause recursive policy evaluation)
-- ============================================================

create function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

create function current_manager_id() returns uuid
language sql stable security definer set search_path = public as $$
  select manager_id from profiles where id = auth.uid();
$$;

-- ============================================================
-- Row Level Security policies
-- ============================================================

alter table profiles enable row level security;
create policy profiles_select on profiles for select using (id = auth.uid() or is_admin());
create policy profiles_admin_write on profiles for all using (is_admin()) with check (is_admin());

alter table managers enable row level security;
create policy managers_select on managers for select using (is_admin() or id = current_manager_id());
create policy managers_admin_write on managers for all using (is_admin()) with check (is_admin());

alter table couriers enable row level security;
create policy couriers_select on couriers for select using (is_admin() or manager_id = current_manager_id());
create policy couriers_insert on couriers for insert with check (is_admin() or manager_id = current_manager_id());
create policy couriers_update on couriers for update using (is_admin()) with check (is_admin());
create policy couriers_delete on couriers for delete using (is_admin());

alter table courier_platform_status enable row level security;
create policy cps_select on courier_platform_status for select using (is_admin() or manager_id = current_manager_id());
create policy cps_insert on courier_platform_status for insert with check (is_admin() or manager_id = current_manager_id());
create policy cps_update on courier_platform_status for update using (is_admin()) with check (is_admin());
create policy cps_delete on courier_platform_status for delete using (is_admin());

alter table requests enable row level security;
create policy requests_select on requests for select using (is_admin() or manager_id = current_manager_id());
create policy requests_insert on requests for insert with check (is_admin() or manager_id = current_manager_id());
create policy requests_update on requests for update using (is_admin()) with check (is_admin());
create policy requests_delete on requests for delete using (is_admin());

alter table referrals enable row level security;
create policy referrals_select on referrals for select using (is_admin() or manager_id = current_manager_id());
create policy referrals_insert on referrals for insert with check (is_admin() or manager_id = current_manager_id());
create policy referrals_update on referrals for update using (is_admin()) with check (is_admin());
create policy referrals_delete on referrals for delete using (is_admin());
-- bonus_amount/bonus_status are only ever set by admin-only UI code paths;
-- enforced here at the row level (INSERT vs UPDATE), not per-column.
-- Deletes are admin-only everywhere; courier_platform_status/requests/referrals
-- also need their own DELETE policy (not just couriers') so that
-- ON DELETE CASCADE from a deleted courier row is actually allowed under RLS.

alter table courier_notes enable row level security;
create policy courier_notes_select on courier_notes for select using (is_admin() or manager_id = current_manager_id());
create policy courier_notes_insert on courier_notes for insert with check (is_admin() or manager_id = current_manager_id());
create policy courier_notes_delete on courier_notes for delete using (is_admin());
-- No update policy: notes are an immutable log, not editable in place.

-- ============================================================
-- Storage: private buckets, path-prefixed by manager_id
-- ============================================================

insert into storage.buckets (id, name, public) values
  ('courier-documents', 'courier-documents', false),
  ('request-attachments', 'request-attachments', false);

create policy courier_documents_select on storage.objects for select
  using (
    bucket_id = 'courier-documents'
    and (is_admin() or (storage.foldername(name))[1] = current_manager_id()::text)
  );

create policy courier_documents_insert on storage.objects for insert
  with check (
    bucket_id = 'courier-documents'
    and (is_admin() or (storage.foldername(name))[1] = current_manager_id()::text)
  );

-- upload(..., { upsert: true }) can take the update path if the object
-- already exists, so this bucket needs an UPDATE policy too.
create policy courier_documents_update on storage.objects for update
  using (
    bucket_id = 'courier-documents'
    and (is_admin() or (storage.foldername(name))[1] = current_manager_id()::text)
  );

create policy request_attachments_select on storage.objects for select
  using (
    bucket_id = 'request-attachments'
    and (is_admin() or (storage.foldername(name))[1] = current_manager_id()::text)
  );

create policy request_attachments_insert on storage.objects for insert
  with check (
    bucket_id = 'request-attachments'
    and (is_admin() or (storage.foldername(name))[1] = current_manager_id()::text)
  );

-- ============================================================
-- Realtime: tables must be explicitly added to this publication or
-- postgres_changes subscriptions receive nothing (no error either —
-- the client just never gets an event, which looks like "realtime is
-- broken" when really it was never turned on for these tables).
-- ============================================================

alter publication supabase_realtime add table couriers;
alter publication supabase_realtime add table courier_platform_status;
alter publication supabase_realtime add table requests;
alter publication supabase_realtime add table referrals;
alter publication supabase_realtime add table courier_notes;

-- REPLICA IDENTITY FULL: by default Postgres only includes primary-key
-- columns in the "old row" for UPDATE/DELETE WAL events. Our RLS-scoped
-- realtime filtering needs manager_id present on that old row too
-- (especially for DELETE, where there's no "new row" to check instead).
alter table couriers replica identity full;
alter table courier_platform_status replica identity full;
alter table requests replica identity full;
alter table referrals replica identity full;
alter table courier_notes replica identity full;

-- ============================================================
-- Seed: the 11 existing manager/queue names
-- ============================================================

insert into managers (name) values
  ('Matei Aky (K)'),
  ('Movi (MV)'),
  ('Issa (I)'),
  ('Doody (L)'),
  ('Bouhayia (O)'),
  ('Ali Bucharest (U)'),
  ('Airna (AT)'),
  ('New Accounts ACK'),
  ('Jut Brothers'),
  ('New team BOLT'),
  ('Ali Aboalia (AC)');

-- ============================================================
-- Provisioning template (run manually, per user, AFTER creating
-- the matching auth user via Dashboard -> Authentication -> Users)
-- ============================================================

-- 1) Admin user — replace <ADMIN_AUTH_USER_ID> with the UUID Supabase
--    assigned when you created the admin's auth user:
--
-- insert into profiles (id, role, display_name)
-- values ('<ADMIN_AUTH_USER_ID>', 'admin', 'Your Name');

-- 2) Manager user — replace <MANAGER_AUTH_USER_ID> and pick the right
--    manager row's id (or look it up: select id, name from managers;):
--
-- insert into profiles (id, role, manager_id, display_name)
-- values (
--   '<MANAGER_AUTH_USER_ID>',
--   'manager',
--   (select id from managers where name = 'Matei Aky (K)'),
--   'Matei'
-- );
