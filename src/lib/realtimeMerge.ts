import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js'
import type {
  BonusStatus,
  ContractStatus,
  Courier,
  CourierNote,
  Platform,
  PlatformEntry,
  PlatformStatus,
  Referral,
  RequestItem,
  RequestStatus,
  RequestType,
} from '../types'

export type CourierRow = {
  id: string
  manager_id: string
  name: string
  email: string
  phone: string
  city: string | null
  iban: string | null
  commission_rate: number | null
  contract_status: ContractStatus
  document_path: string | null
  selfie_path: string | null
  created_at: string
}

export type PlatformStatusRow = {
  id: string
  courier_id: string
  manager_id: string
  platform: Platform
  status: PlatformStatus
  account_id: string | null
  transfer_required: boolean
}

export function mapCourierRow(
  row: CourierRow,
  platforms: PlatformEntry[] = [],
  documentPreview?: string,
  selfiePreview?: string,
  notesCount?: number,
): Courier {
  return {
    id: row.id,
    managerId: row.manager_id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    city: row.city ?? undefined,
    iban: row.iban ?? undefined,
    commissionRate: row.commission_rate ?? undefined,
    contractStatus: row.contract_status,
    platforms,
    documentPreview,
    selfiePreview,
    notesCount,
    createdAt: row.created_at.slice(0, 10),
  }
}

/**
 * Patches a known courier in place, preserving its previously-resolved
 * document/selfie signed URLs — realtime payloads only carry the raw
 * storage path, not a usable signed URL. The hook re-resolves those
 * asynchronously afterward if the path actually changed.
 */
export function mergeCourierEvent(
  current: Courier[],
  payload: RealtimePostgresChangesPayload<CourierRow>,
): Courier[] {
  if (payload.eventType === 'DELETE') {
    const oldId = (payload.old as Partial<CourierRow>).id
    return current.filter((courier) => courier.id !== oldId)
  }

  const existingIndex = current.findIndex((courier) => courier.id === payload.new.id)
  if (existingIndex === -1) return [mapCourierRow(payload.new), ...current]

  const next = [...current]
  const existing = next[existingIndex]
  next[existingIndex] = mapCourierRow(
    payload.new,
    existing.platforms,
    existing.documentPreview,
    existing.selfiePreview,
    existing.notesCount,
  )
  return next
}

export function mergePlatformStatusEvent(
  current: Courier[],
  payload: RealtimePostgresChangesPayload<PlatformStatusRow>,
): Courier[] {
  const row = (payload.eventType === 'DELETE' ? payload.old : payload.new) as Partial<PlatformStatusRow>
  const courierId = row.courier_id
  if (!courierId) return current

  return current.map((courier) => {
    if (courier.id !== courierId) return courier

    if (payload.eventType === 'DELETE') {
      return { ...courier, platforms: courier.platforms.filter((entry) => entry.platform !== row.platform) }
    }

    const { platform, status, account_id, transfer_required } = payload.new
    const accountId = account_id ?? undefined
    const transferRequired = transfer_required
    const hasEntry = courier.platforms.some((entry) => entry.platform === platform)
    const platforms = hasEntry
      ? courier.platforms.map((entry) =>
          entry.platform === platform ? { platform, status, accountId, transferRequired } : entry,
        )
      : [...courier.platforms, { platform, status, accountId, transferRequired }]
    return { ...courier, platforms }
  })
}

export type RequestRow = {
  id: string
  manager_id: string
  type: RequestType
  courier_id: string
  platform: Platform | null
  notes: string | null
  attachment_path: string | null
  status: RequestStatus
  created_at: string
}

export function mapRequestRow(row: RequestRow, courierName: string, attachmentPreview?: string): RequestItem {
  return {
    id: row.id,
    managerId: row.manager_id,
    type: row.type,
    courierId: row.courier_id,
    courierName,
    platform: row.platform ?? undefined,
    notes: row.notes ?? undefined,
    attachmentPreview,
    status: row.status,
    createdAt: row.created_at.slice(0, 10),
  }
}

/**
 * Patches a known request in place (status/notes/etc. change), preserving
 * the locally-known courierName and resolved attachment preview URL since
 * realtime payloads only carry the requests table's own columns (a raw
 * storage path, not a usable signed URL, and no joined courier name).
 * Returns `null` if this is an INSERT for an id we don't have yet — the
 * caller should refetch in that case rather than guess a display name.
 */
export function mergeRequestEvent(
  current: RequestItem[],
  payload: RealtimePostgresChangesPayload<RequestRow>,
): RequestItem[] | null {
  if (payload.eventType === 'DELETE') {
    const oldId = (payload.old as Partial<RequestRow>).id
    return current.filter((request) => request.id !== oldId)
  }

  const existingIndex = current.findIndex((request) => request.id === payload.new.id)
  if (existingIndex === -1) return null

  const next = [...current]
  next[existingIndex] = mapRequestRow(payload.new, next[existingIndex].courierName, next[existingIndex].attachmentPreview)
  return next
}

export type ReferralRow = {
  id: string
  manager_id: string
  referrer_courier_id: string | null
  referrer_name: string | null
  referrer_phone: string | null
  referred_courier_id: string
  bonus_amount: number | null
  bonus_status: BonusStatus
  created_at: string
}

export function mapReferralRow(row: ReferralRow, referredName: string): Referral {
  return {
    id: row.id,
    managerId: row.manager_id,
    referrerCourierId: row.referrer_courier_id,
    referrerName: row.referrer_name ?? 'Unknown',
    referrerPhone: row.referrer_phone ?? undefined,
    referredCourierId: row.referred_courier_id,
    referredName,
    bonusAmount: row.bonus_amount,
    bonusStatus: row.bonus_status,
    createdAt: row.created_at.slice(0, 10),
  }
}

/** Same "unknown insert => null, caller refetches" contract as mergeRequestEvent. */
export function mergeReferralEvent(
  current: Referral[],
  payload: RealtimePostgresChangesPayload<ReferralRow>,
): Referral[] | null {
  if (payload.eventType === 'DELETE') {
    const oldId = (payload.old as Partial<ReferralRow>).id
    return current.filter((referral) => referral.id !== oldId)
  }

  const existingIndex = current.findIndex((referral) => referral.id === payload.new.id)
  if (existingIndex === -1) return null

  const next = [...current]
  next[existingIndex] = mapReferralRow(payload.new, next[existingIndex].referredName)
  return next
}

export type NoteRow = {
  id: string
  courier_id: string
  manager_id: string
  body: string
  created_by: string | null
  created_at: string
}

export function mapNoteRow(row: NoteRow): CourierNote {
  return {
    id: row.id,
    courierId: row.courier_id,
    managerId: row.manager_id,
    body: row.body,
    createdBy: row.created_by ?? undefined,
    createdAt: row.created_at,
  }
}

export function mergeNoteEvent(current: CourierNote[], payload: RealtimePostgresChangesPayload<NoteRow>): CourierNote[] {
  if (payload.eventType === 'DELETE') {
    const oldId = (payload.old as Partial<NoteRow>).id
    return current.filter((note) => note.id !== oldId)
  }
  if (current.some((note) => note.id === payload.new.id)) return current
  return [mapNoteRow(payload.new), ...current]
}
