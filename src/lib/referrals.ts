import { supabase } from './supabase'
import { mapReferralRow, type ReferralRow } from './realtimeMerge'
import type { BonusStatus, Referral } from '../types'

export async function updateReferralBonus(referralId: string, bonusAmount: number | null, bonusStatus: BonusStatus) {
  const { error } = await supabase
    .from('referrals')
    .update({ bonus_amount: bonusAmount, bonus_status: bonusStatus })
    .eq('id', referralId)
  if (error) throw error
}

export type CourierReferralInput = {
  referrerName: string
  referrerPhone?: string
  bonusAmount?: number | null
}

export async function getCourierReferral(courierId: string): Promise<Referral | null> {
  const { data, error } = await supabase
    .from('referrals')
    .select('*, referred:couriers!referred_courier_id(name)')
    .eq('referred_courier_id', courierId)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const { referred, ...referralRow } = data as ReferralRow & { referred: { name: string } | null }
  return mapReferralRow(referralRow, referred?.name ?? 'Unknown')
}

/**
 * Creates, updates, or deletes the one referral row for a courier
 * (referred_courier_id is unique). Passing `null`, or an empty
 * referrer name, deletes any existing referral for this courier.
 * Only referrer fields are touched — bonus_status is left alone so it
 * isn't silently reset by an unrelated edit.
 */
export async function upsertCourierReferral(courierId: string, managerId: string, input: CourierReferralInput | null) {
  if (!input || !input.referrerName.trim()) {
    const { error } = await supabase.from('referrals').delete().eq('referred_courier_id', courierId)
    if (error) throw error
    return
  }

  const { error } = await supabase.from('referrals').upsert(
    {
      referred_courier_id: courierId,
      manager_id: managerId,
      referrer_name: input.referrerName.trim(),
      referrer_phone: input.referrerPhone?.trim() || null,
      bonus_amount: input.bonusAmount ?? null,
    },
    { onConflict: 'referred_courier_id' },
  )
  if (error) throw error
}
