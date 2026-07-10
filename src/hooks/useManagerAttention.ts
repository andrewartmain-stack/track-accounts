import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

/**
 * Admin-only: how many "Not Applied" platform entries + non-resolved
 * requests each manager has, keyed by manager_id. Refetches (cheap at
 * this scale) on any relevant change rather than doing incremental math.
 */
function useManagerAttention() {
  const [counts, setCounts] = useState<Map<string, number>>(new Map())

  useEffect(() => {
    let cancelled = false

    async function load() {
      const [notAppliedRes, openRequestsRes] = await Promise.all([
        supabase.from('courier_platform_status').select('manager_id').eq('status', 'Not Applied'),
        supabase.from('requests').select('manager_id').neq('status', 'Resolved'),
      ])
      if (cancelled) return

      const next = new Map<string, number>()
      for (const row of notAppliedRes.data ?? []) {
        next.set(row.manager_id, (next.get(row.manager_id) ?? 0) + 1)
      }
      for (const row of openRequestsRes.data ?? []) {
        next.set(row.manager_id, (next.get(row.manager_id) ?? 0) + 1)
      }
      setCounts(next)
    }

    load()

    const channel = supabase
      .channel('manager-attention')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'courier_platform_status' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'requests' }, load)
      .subscribe()

    return () => {
      cancelled = true
      supabase.removeChannel(channel)
    }
  }, [])

  return counts
}

export default useManagerAttention
