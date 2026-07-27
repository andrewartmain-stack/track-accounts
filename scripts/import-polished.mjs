import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';
import readXlsxFile from 'read-excel-file/node';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const workspaceRoot = path.resolve(__dirname, '..');

function loadEnvFile(filePath) {
  const content = readFileSync(filePath, 'utf8');
  const values = {};
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const separatorIndex = trimmed.indexOf('=');
    if (separatorIndex === -1) continue;
    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed.slice(separatorIndex + 1).trim();
    values[key] = value.replace(/^['"]|['"]$/g, '');
  }
  return values;
}

const env = loadEnvFile(path.join(workspaceRoot, '.env.local'));
const supabase = createClient(
  env.VITE_SUPABASE_URL,
  env.VITE_SUPABASE_ANON_KEY,
);

const workbook = await readXlsxFile(
  path.join(workspaceRoot, 'Sub fleet Abu ElKawamel & Abu Rayen (2).xlsx'),
  { sheet: 'polished' },
);
const rows = workbook.data.slice(1);
const header = workbook.data[0];
const index = (name) =>
  header.findIndex(
    (h) => String(h).trim().toLowerCase() === String(name).trim().toLowerCase(),
  );

const cityIdx = index('city');
const recommenderIdx = index('recommender');
const phoneIdx = index('phone numbe');
const nameIdx = index('name');
const emailIdx = index('email');
const boltIdx = index('bolt');
const woltIdx = index('wolt');
const glovoIdx = index('glovo');
const commissionIdx = index('commission');
const ibanIdx = index('iban');
const contractIdx = index('contract');

function normalizeText(value) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return text || null;
}

function parseNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const parsed =
    typeof value === 'number' ? value : Number(String(value).trim());
  return Number.isFinite(parsed) ? parsed : null;
}

function parsePlatformCell(value) {
  const text = normalizeText(value);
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

const { data: managersData, error: managersError } = await supabase
  .from('managers')
  .select('id, name');
if (managersError) throw managersError;
console.log('Managers:', JSON.stringify(managersData, null, 2));

const targetManager =
  managersData?.find((manager) => manager.name === 'New Accounts ACK') ??
  managersData?.[0];
if (!targetManager) throw new Error('No manager found to import into');
console.log('Using manager:', targetManager.name, targetManager.id);

const targetManagerId = targetManager.id;

const { data: existing, error: existingError } = await supabase
  .from('couriers')
  .select('id, phone')
  .eq('manager_id', targetManagerId);
if (existingError) throw existingError;
const byPhone = new Map(
  (existing || []).map((row) => [String(row.phone), row.id]),
);

let updated = 0;
let created = 0;
let skipped = 0;

for (const row of rows) {
  const name = normalizeText(row[nameIdx]);
  const phone = normalizeText(row[phoneIdx]);
  if (!name || !phone) {
    skipped += 1;
    continue;
  }

  const phoneKey = phone.replace(/\s+/g, '');
  const email = normalizeText(row[emailIdx]) || '';
  const city = normalizeText(row[cityIdx]) || null;
  const commissionRate = parseNumber(row[commissionIdx]);
  const iban = normalizeText(row[ibanIdx]) || null;
  const contractStatus = normalizeText(row[contractIdx]) ? 'Sent' : 'Not Sent';

  const existingId = byPhone.get(phoneKey);
  if (existingId) {
    const { error } = await supabase
      .from('couriers')
      .update({
        name,
        email,
        phone: phoneKey,
        city,
        iban,
        commission_rate: commissionRate,
        contract_status: contractStatus,
      })
      .eq('id', existingId);
    if (error) throw error;
    updated += 1;
  } else {
    const { data: inserted, error } = await supabase
      .from('couriers')
      .insert({
        manager_id: targetManagerId,
        name,
        email,
        phone: phoneKey,
        city,
        iban,
        commission_rate: commissionRate,
        contract_status: contractStatus,
      })
      .select()
      .single();
    if (error) throw error;
    byPhone.set(phoneKey, inserted.id);
    created += 1;
  }

  const courierId = byPhone.get(phoneKey);
  const bolt = parsePlatformCell(row[boltIdx]);
  const wolt = parsePlatformCell(row[woltIdx]);
  const glovo = parsePlatformCell(row[glovoIdx]);
  for (const [platform, entryValue] of [
    ['Bolt', bolt],
    ['Wolt', wolt],
    ['Glovo', glovo],
  ]) {
    if (!entryValue) continue;
    const { error } = await supabase.from('courier_platform_status').upsert(
      {
        courier_id: courierId,
        manager_id: targetManagerId,
        platform,
        status: entryValue.status,
        account_id: entryValue.accountId,
        transfer_required: entryValue.transferRequired,
      },
      { onConflict: 'courier_id,platform' },
    );
    if (error) throw error;
  }

  const recommender = normalizeText(row[recommenderIdx]);
  if (recommender) {
    const { error } = await supabase.from('referrals').upsert(
      {
        manager_id: targetManagerId,
        referrer_name: recommender,
        referred_courier_id: courierId,
        bonus_amount: null,
        bonus_status: 'Pending',
        referrer_courier_id: null,
      },
      { onConflict: 'referred_courier_id' },
    );
    if (error) throw error;
  }
}

console.log(
  JSON.stringify({ updated, created, skipped, total: rows.length }, null, 2),
);
