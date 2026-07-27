import { supabase } from './supabase';
import { addCourierNote } from './notes';
import { upsertCourierReferral } from './referrals';
import type { ContractStatus, Platform, PlatformStatus } from '../types';

export const PLATFORMS_FOR_IMPORT: Platform[] = ['Bolt', 'Wolt', 'Glovo'];

export type ImportPlatformResult = {
  status: PlatformStatus;
  accountId: string | null;
  transferRequired: boolean;
};

/**
 * Sheet platform cells mix an actual account ID (e.g. "U618768") with
 * status words. Anything that isn't a recognized status word is treated
 * as the account ID itself, with status "Active". "TRANSFER"/"MOVED…"
 * cells mean the account isn't applied here yet but needs a transfer
 * rather than a fresh application, so they map to "Not Applied" with
 * transferRequired set instead of a status of their own.
 *
 * A blank cell or "N/A" carries no real signal — it typically just
 * means the courier never uses that platform, not "still needs to
 * apply" — so it returns `null` and no courier_platform_status row
 * gets created for it at all (no fake "Not Applied" card).
 */
export function parsePlatformCell(raw: unknown): ImportPlatformResult | null {
  const text = raw === null || raw === undefined ? '' : String(raw).trim();
  if (!text) return null;

  const upper = text.toUpperCase();
  if (upper === 'N/A' || upper === 'NA') return null;
  if (upper === 'PENDING')
    return {
      status: 'Waiting for Activation',
      accountId: null,
      transferRequired: false,
    };
  if (upper === 'REJECTED')
    return { status: 'Rejected', accountId: null, transferRequired: false };
  if (
    upper === 'TRANSFER' ||
    upper === 'TRANSFERRED' ||
    upper.startsWith('MOVED')
  ) {
    return { status: 'Not Applied', accountId: null, transferRequired: true };
  }
  return { status: 'Active', accountId: text, transferRequired: false };
}

export function parseContractCell(raw: unknown): ContractStatus {
  const text = raw === null || raw === undefined ? '' : String(raw).trim();
  return text ? 'Sent' : 'Not Sent';
}

function parseNumberCell(raw: unknown): number | undefined {
  if (raw === null || raw === undefined || raw === '') return undefined;
  const value = typeof raw === 'number' ? raw : Number(String(raw).trim());
  return Number.isFinite(value) ? value : undefined;
}

function textCell(raw: unknown): string | undefined {
  const text = raw === null || raw === undefined ? '' : String(raw).trim();
  return text || undefined;
}

export function normalizeHeader(header: unknown): string {
  return String(header ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

type FieldKey =
  | 'city'
  | 'recommender'
  | 'recommenderPhone'
  | 'name'
  | 'phone'
  | 'email'
  | 'bolt'
  | 'wolt'
  | 'glovo'
  | 'bonusAmount'
  | 'commission'
  | 'iban'
  | 'contract'
  | 'note';

const HEADER_ALIASES: Record<FieldKey, string[]> = {
  city: ['city'],
  recommender: ['recommender'],
  recommenderPhone: ['nrrecommender', 'recommenderphone', 'recommendernumber'],
  name: ['name'],
  phone: ['phonenumbe', 'phonenumber', 'phone'],
  email: ['email'],
  bolt: ['bolt'],
  wolt: ['wolt'],
  glovo: ['glovo'],
  bonusAmount: ['ctr'],
  commission: ['commission', 'commissionrate', 'subfleet'],
  iban: ['iban'],
  contract: ['contract'],
  note: ['note', 'notes'],
};

export function buildHeaderMap(
  headerRow: unknown[],
): Partial<Record<FieldKey, number>> {
  const normalized = headerRow.map(normalizeHeader);
  const map: Partial<Record<FieldKey, number>> = {};
  for (const [field, aliases] of Object.entries(HEADER_ALIASES) as [
    FieldKey,
    string[],
  ][]) {
    const index = normalized.findIndex((header) => aliases.includes(header));
    if (index !== -1) map[field] = index;
  }
  return map;
}

export type ImportedCourier = {
  rowNumber: number;
  name?: string;
  phone?: string;
  email?: string;
  city?: string;
  iban?: string;
  commissionRate?: number;
  contractStatus: ContractStatus;
  platforms: Partial<Record<Platform, ImportPlatformResult>>;
  referrerName?: string;
  referrerPhone?: string;
  bonusAmount?: number;
  note?: string;
  warnings: string[];
  skip: boolean;
};

/** `rowNumber` is 1-based and counts from the first data row (i.e. excludes the header row). */
export function mapSheetRows(
  headerRow: unknown[],
  dataRows: unknown[][],
): ImportedCourier[] {
  const columns = buildHeaderMap(headerRow);
  const cell = (row: unknown[], field: FieldKey): unknown => {
    const index = columns[field];
    return index === undefined ? undefined : row[index];
  };

  return dataRows.map((row, i) => {
    const warnings: string[] = [];
    const name = textCell(cell(row, 'name'));
    const phone = textCell(cell(row, 'phone'));

    if (!name) warnings.push('Missing name — row skipped');
    if (!phone)
      warnings.push(
        'Missing phone — will always be inserted as new (no way to match an existing courier)',
      );

    const commissionRaw = parseNumberCell(cell(row, 'commission'));

    const platforms: Partial<Record<Platform, ImportPlatformResult>> = {};
    const bolt = parsePlatformCell(cell(row, 'bolt'));
    const wolt = parsePlatformCell(cell(row, 'wolt'));
    const glovo = parsePlatformCell(cell(row, 'glovo'));
    if (bolt) platforms.Bolt = bolt;
    if (wolt) platforms.Wolt = wolt;
    if (glovo) platforms.Glovo = glovo;

    return {
      rowNumber: i + 1,
      name,
      phone,
      email: textCell(cell(row, 'email')),
      city: textCell(cell(row, 'city')),
      iban: textCell(cell(row, 'iban')),
      commissionRate: commissionRaw,
      contractStatus: parseContractCell(cell(row, 'contract')),
      platforms,
      referrerName: textCell(cell(row, 'recommender')),
      referrerPhone: textCell(cell(row, 'recommenderPhone')),
      bonusAmount: parseNumberCell(cell(row, 'bonusAmount')),
      note: textCell(cell(row, 'note')),
      warnings,
      skip: !name,
    };
  });
}

/**
 * If the same platform account ID shows up on more than one courier in
 * this batch, warn about it instead of silently importing both as
 * "Active" — the sheet's own "PAID?" duplicate flag is unreliable, so
 * we detect this directly and leave the decision to the reviewer.
 */
export function flagDuplicateAccountIds(
  rows: ImportedCourier[],
): ImportedCourier[] {
  const seen = new Map<string, Set<string>>();
  for (const platform of PLATFORMS_FOR_IMPORT) seen.set(platform, new Set());

  return rows.map((row) => {
    if (row.skip) return row;
    const warnings = [...row.warnings];

    for (const platform of PLATFORMS_FOR_IMPORT) {
      const entry = row.platforms[platform];
      if (!entry?.accountId) continue;
      const seenIds = seen.get(platform)!;
      if (seenIds.has(entry.accountId)) {
        warnings.push(
          `${platform} account ID "${entry.accountId}" also appears on an earlier row — please review for duplicates`,
        );
      } else {
        seenIds.add(entry.accountId);
      }
    }

    return { ...row, warnings };
  });
}

export type ImportResult = {
  created: number;
  updated: number;
  skipped: number;
};

/**
 * Upserts every importable row (skip === false) into the given manager's
 * roster, matching existing couriers by phone number. Rows without a
 * phone are always inserted as new (there's no reliable key to match on).
 */
export async function commitImport(
  managerId: string,
  rows: ImportedCourier[],
): Promise<ImportResult> {
  const importable = rows.filter((row) => !row.skip);
  const result: ImportResult = {
    created: 0,
    updated: 0,
    skipped: rows.length - importable.length,
  };

  const { data: existing, error: existingError } = await supabase
    .from('couriers')
    .select('id, phone')
    .eq('manager_id', managerId);
  if (existingError) throw existingError;
  const byPhone = new Map(
    (existing ?? []).map((row) => [row.phone as string, row.id as string]),
  );

  for (const row of importable) {
    const existingId = row.phone ? byPhone.get(row.phone) : undefined;
    let courierId: string;
    let isNew = false;

    if (existingId) {
      const updatePayload: Record<string, unknown> = {};
      if (row.name) updatePayload.name = row.name;
      if (row.email) updatePayload.email = row.email;
      if (row.phone) updatePayload.phone = row.phone;
      if (row.city) updatePayload.city = row.city;
      if (row.iban) updatePayload.iban = row.iban;
      if (row.commissionRate !== undefined)
        updatePayload.commission_rate = row.commissionRate;
      updatePayload.contract_status = row.contractStatus;

      const { error: updateError } = await supabase
        .from('couriers')
        .update(updatePayload)
        .eq('id', existingId);
      if (updateError) throw updateError;
      courierId = existingId;
      result.updated++;
    } else {
      const { data: inserted, error: insertError } = await supabase
        .from('couriers')
        .insert({
          manager_id: managerId,
          name: row.name ?? '',
          email: row.email ?? '',
          phone: row.phone ?? '',
          city: row.city ?? null,
          iban: row.iban ?? null,
          commission_rate: row.commissionRate ?? null,
          contract_status: row.contractStatus,
        })
        .select()
        .single();
      if (insertError || !inserted)
        throw insertError ?? new Error('Failed to create courier');
      courierId = inserted.id as string;
      if (row.phone) byPhone.set(row.phone, courierId);
      isNew = true;
      result.created++;
    }

    for (const platform of PLATFORMS_FOR_IMPORT) {
      const entry = row.platforms[platform];
      if (!entry) continue;
      const { error: platformError } = await supabase
        .from('courier_platform_status')
        .upsert(
          {
            courier_id: courierId,
            manager_id: managerId,
            platform,
            status: entry.status,
            account_id: entry.accountId,
            transfer_required: entry.transferRequired,
          },
          { onConflict: 'courier_id,platform' },
        );
      if (platformError) throw platformError;
    }

    if (row.referrerName) {
      await upsertCourierReferral(courierId, managerId, {
        referrerName: row.referrerName,
        referrerPhone: row.referrerPhone,
        bonusAmount: row.bonusAmount ?? null,
      });
    }

    if (isNew && row.note) {
      await addCourierNote(courierId, managerId, `Imported note: ${row.note}`);
    }
  }

  return result;
}
