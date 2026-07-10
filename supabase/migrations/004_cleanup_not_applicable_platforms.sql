-- Courier Accounts Studio — migration 4
-- The importer used to create a "Not Applied" courier_platform_status
-- row for every platform column in the sheet, even when the cell was
-- blank/"N/A" — which usually just means the courier never uses that
-- platform, not "still needs to apply". That's been fixed going
-- forward (see lib/importRoster.ts), but rows already created that
-- way are still sitting in the database as fake to-dos. This deletes
-- them.
--
-- Heuristic: only couriers created by import ever got a placeholder
-- row for every platform regardless of relevance — couriers added
-- manually through "Add courier" only ever get rows for platforms the
-- manager explicitly picked, so their "Not Applied" rows are real
-- to-dos and must not be touched. Imported couriers never have a
-- document/selfie photo (the bulk importer doesn't collect those), so
-- "no document AND no selfie" reliably identifies them.
--
-- Only rows with zero signal are removed: status = 'Not Applied',
-- no account_id, and transfer_required = false. Anything with an
-- account_id, a real status, or the transfer-required flag set is
-- left alone.

delete from courier_platform_status cps
using couriers c
where cps.courier_id = c.id
  and c.document_path is null
  and c.selfie_path is null
  and cps.status = 'Not Applied'
  and cps.account_id is null
  and cps.transfer_required = false;
