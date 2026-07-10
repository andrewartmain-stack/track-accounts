import { supabase } from './supabase'
import { uploadCourierFile } from './storage'
import type { ContractStatus, Platform, PlatformStatus } from '../types'

export type CreateCourierInput = {
  managerId: string
  name: string
  email: string
  phone: string
  city?: string
  iban?: string
  commissionRate?: number
  contractStatus?: ContractStatus
  platforms: Platform[]
  documentFile?: File
  selfieFile?: File
  referredByCourierId?: string
  referrerName?: string
  referrerPhone?: string
  bonusAmount?: number
}

export async function createCourier(input: CreateCourierInput): Promise<string> {
  const assetId = crypto.randomUUID()
  const [documentPath, selfiePath] = await Promise.all([
    input.documentFile ? uploadCourierFile(input.managerId, assetId, 'document', input.documentFile) : Promise.resolve(null),
    input.selfieFile ? uploadCourierFile(input.managerId, assetId, 'selfie', input.selfieFile) : Promise.resolve(null),
  ])

  const { data: courier, error } = await supabase
    .from('couriers')
    .insert({
      manager_id: input.managerId,
      name: input.name,
      email: input.email,
      phone: input.phone,
      city: input.city ?? null,
      iban: input.iban ?? null,
      commission_rate: input.commissionRate ?? null,
      contract_status: input.contractStatus ?? 'Not Sent',
      document_path: documentPath,
      selfie_path: selfiePath,
    })
    .select()
    .single()

  if (error || !courier) throw error ?? new Error('Failed to create courier')

  if (input.platforms.length > 0) {
    const { error: platformError } = await supabase.from('courier_platform_status').insert(
      input.platforms.map((platform) => ({
        courier_id: courier.id,
        manager_id: input.managerId,
        platform,
        status: 'Not Applied' as const,
      })),
    )
    if (platformError) throw platformError
  }

  if (input.referrerName) {
    const { error: referralError } = await supabase.from('referrals').insert({
      manager_id: input.managerId,
      referrer_courier_id: input.referredByCourierId ?? null,
      referrer_name: input.referrerName,
      referrer_phone: input.referrerPhone ?? null,
      referred_courier_id: courier.id,
      bonus_amount: input.bonusAmount ?? null,
    })
    if (referralError) throw referralError
  }

  return courier.id as string
}

export async function updatePlatformStatus(courierId: string, platform: Platform, status: PlatformStatus) {
  // transfer_required only means something while status is "Not Applied" —
  // clear it whenever the status moves on so a stale flag can't linger.
  const update = status === 'Not Applied' ? { status } : { status, transfer_required: false }
  const { error } = await supabase.from('courier_platform_status').update(update).match({ courier_id: courierId, platform })
  if (error) throw error
}

export async function updatePlatformAccountId(courierId: string, platform: Platform, accountId: string | null) {
  const { error } = await supabase
    .from('courier_platform_status')
    .update({ account_id: accountId })
    .match({ courier_id: courierId, platform })
  if (error) throw error
}

export async function updatePlatformTransferRequired(courierId: string, platform: Platform, transferRequired: boolean) {
  const { error } = await supabase
    .from('courier_platform_status')
    .update({ transfer_required: transferRequired })
    .match({ courier_id: courierId, platform })
  if (error) throw error
}

export type UpdateCourierInput = {
  name: string
  email: string
  phone: string
  city?: string
  iban?: string
  commissionRate?: number
  contractStatus?: ContractStatus
}

export async function updateCourier(courierId: string, input: UpdateCourierInput) {
  const { error } = await supabase
    .from('couriers')
    .update({
      name: input.name,
      email: input.email,
      phone: input.phone,
      city: input.city ?? null,
      iban: input.iban ?? null,
      commission_rate: input.commissionRate ?? null,
      contract_status: input.contractStatus ?? 'Not Sent',
    })
    .eq('id', courierId)
  if (error) throw error
}

export async function deleteCourier(courierId: string) {
  const { error } = await supabase.from('couriers').delete().eq('id', courierId)
  if (error) throw error
}

export async function deletePlatform(courierId: string, platform: Platform) {
  const { error } = await supabase.from('courier_platform_status').delete().match({ courier_id: courierId, platform })
  if (error) throw error
}
