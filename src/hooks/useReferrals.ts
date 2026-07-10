import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { mapReferralRow, mergeReferralEvent, type ReferralRow } from '../lib/realtimeMerge'
import type { Referral } from '../types'

function useReferrals(managerId: string) {
  const [referrals, setReferrals] = useState<Referral[]>([])
  const [loading, setLoading] = useState(true)
  const cancelledRef = useRef(false)

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('referrals')
      .select('*, referred:couriers!referred_courier_id(name)')
      .eq('manager_id', managerId)
      .order('created_at', { ascending: false })

    if (cancelledRef.current) return
    if (!error && data) {
      setReferrals(
        data.map((row) => {
          const { referred, ...referralRow } = row as ReferralRow & { referred: { name: string } | null }
          return mapReferralRow(referralRow, referred?.name ?? 'Unknown')
        }),
      )
    }
    setLoading(false)
  }, [managerId])

  useEffect(() => {
    cancelledRef.current = false
    load()

    const channel = supabase
      .channel(`referrals-${managerId}`)
      .on<ReferralRow>(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'referrals', filter: `manager_id=eq.${managerId}` },
        (payload) => {
          setReferrals((current) => {
            const merged = mergeReferralEvent(current, payload)
            if (merged === null) {
              load()
              return current
            }
            return merged
          })
        },
      )
      .subscribe((status, err) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error(`[realtime] referrals-${managerId} subscription ${status}`, err)
        } else {
          console.debug(`[realtime] referrals-${managerId} subscription ${status}`)
        }
      })

    return () => {
      cancelledRef.current = true
      supabase.removeChannel(channel)
    }
  }, [managerId, load])

  return { referrals, loading, setReferrals, refetch: load }
}

export default useReferrals
