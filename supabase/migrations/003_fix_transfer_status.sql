-- Courier Accounts Studio — migration 3
-- The platform status model changed shape twice while iterating on
-- migration 002 (Transferred/Duplicate -> Transfer Request Sent ->
-- removed in favor of a transfer_required flag on "Not Applied"). If
-- any courier_platform_status rows were written while an intermediate
-- version was live, their status won't match today's 4 canonical
-- values and they'll silently vanish from every kanban column instead
-- of erroring.
--
-- Safe to run regardless of which earlier version of migration 002 you
-- already applied — every step below is idempotent.

alter table courier_platform_status
  add column if not exists account_id text,
  add column if not exists transfer_required boolean not null default false;

-- Normalize any leftover values from earlier drafts of the status enum.
update courier_platform_status
set status = 'Not Applied', transfer_required = true
where status in ('Transfer Request Sent', 'Transferred', 'Duplicate');

alter table courier_platform_status
  drop constraint if exists courier_platform_status_status_check,
  add constraint courier_platform_status_status_check
    check (status in ('Not Applied','Waiting for Activation','Active','Rejected'));
