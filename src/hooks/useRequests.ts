import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { getRequestAttachmentSignedUrls } from '../lib/storage'
import { mapRequestRow, mergeRequestEvent, type RequestRow } from '../lib/realtimeMerge'
import type { RequestItem } from '../types'

function useRequests(managerId: string) {
  const [requests, setRequests] = useState<RequestItem[]>([])
  const [loading, setLoading] = useState(true)
  const cancelledRef = useRef(false)

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('requests')
      .select('*, couriers(name)')
      .eq('manager_id', managerId)
      .order('created_at', { ascending: false })

    if (cancelledRef.current) return
    if (!error && data) {
      const rows = data as (RequestRow & { couriers: { name: string } | null })[]
      const paths = rows.map((row) => row.attachment_path).filter((path): path is string => Boolean(path))
      const urlMap = await getRequestAttachmentSignedUrls(paths)
      if (cancelledRef.current) return

      setRequests(
        rows.map((row) => {
          const { couriers, ...requestRow } = row
          return mapRequestRow(
            requestRow,
            couriers?.name ?? 'Unknown courier',
            requestRow.attachment_path ? urlMap.get(requestRow.attachment_path) : undefined,
          )
        }),
      )
    }
    setLoading(false)
  }, [managerId])

  useEffect(() => {
    cancelledRef.current = false
    load()

    const channel = supabase
      .channel(`requests-${managerId}`)
      .on<RequestRow>(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'requests', filter: `manager_id=eq.${managerId}` },
        (payload) => {
          setRequests((current) => {
            const merged = mergeRequestEvent(current, payload)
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
          console.error(`[realtime] requests-${managerId} subscription ${status}`, err)
        } else {
          console.debug(`[realtime] requests-${managerId} subscription ${status}`)
        }
      })

    return () => {
      cancelledRef.current = true
      supabase.removeChannel(channel)
    }
  }, [managerId, load])

  return { requests, loading, setRequests, refetch: load }
}

export default useRequests
