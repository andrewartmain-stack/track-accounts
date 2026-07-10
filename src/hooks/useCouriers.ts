import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { getCourierFileSignedUrls } from '../lib/storage'
import {
  mapCourierRow,
  mergeCourierEvent,
  mergePlatformStatusEvent,
  type CourierRow,
  type PlatformStatusRow,
} from '../lib/realtimeMerge'
import type { Courier, Platform, PlatformStatus } from '../types'

type PlatformStatusJoinRow = {
  platform: Platform
  status: PlatformStatus
  account_id: string | null
  transfer_required: boolean
}

function useCouriers(managerId: string) {
  const [couriers, setCouriers] = useState<Courier[]>([])
  const [loading, setLoading] = useState(true)
  const cancelledRef = useRef(false)

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('couriers')
      .select('*, courier_platform_status(platform, status, account_id, transfer_required), courier_notes(count)')
      .eq('manager_id', managerId)
      .order('created_at', { ascending: false })

    if (cancelledRef.current) return
    if (!error && data) {
      const rows = data as (CourierRow & {
        courier_platform_status: PlatformStatusJoinRow[]
        courier_notes: { count: number }[]
      })[]
      const paths = rows.flatMap((row) => [row.document_path, row.selfie_path]).filter((path): path is string => Boolean(path))
      const urlMap = await getCourierFileSignedUrls(paths)
      if (cancelledRef.current) return

      setCouriers(
        rows.map((row) => {
          const { courier_platform_status, courier_notes, ...courierRow } = row
          const platforms = (courier_platform_status ?? []).map((entry) => ({
            platform: entry.platform,
            status: entry.status,
            accountId: entry.account_id ?? undefined,
            transferRequired: entry.transfer_required,
          }))
          return mapCourierRow(
            courierRow,
            platforms,
            courierRow.document_path ? urlMap.get(courierRow.document_path) : undefined,
            courierRow.selfie_path ? urlMap.get(courierRow.selfie_path) : undefined,
            courier_notes?.[0]?.count ?? 0,
          )
        }),
      )
    }
    setLoading(false)
  }, [managerId])

  useEffect(() => {
    cancelledRef.current = false
    load()

    async function resolveCourierPreviews(row: CourierRow) {
      const paths = [row.document_path, row.selfie_path].filter((path): path is string => Boolean(path))
      if (paths.length === 0) return
      const urlMap = await getCourierFileSignedUrls(paths)
      if (cancelledRef.current) return
      setCouriers((current) =>
        current.map((courier) =>
          courier.id === row.id
            ? {
                ...courier,
                documentPreview: row.document_path ? urlMap.get(row.document_path) : undefined,
                selfiePreview: row.selfie_path ? urlMap.get(row.selfie_path) : undefined,
              }
            : courier,
        ),
      )
    }

    const channel = supabase
      .channel(`couriers-${managerId}`)
      .on<CourierRow>(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'couriers', filter: `manager_id=eq.${managerId}` },
        (payload) => {
          setCouriers((current) => mergeCourierEvent(current, payload))
          if (payload.eventType !== 'DELETE') resolveCourierPreviews(payload.new)
        },
      )
      .on<PlatformStatusRow>(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'courier_platform_status', filter: `manager_id=eq.${managerId}` },
        (payload) => setCouriers((current) => mergePlatformStatusEvent(current, payload)),
      )
      .subscribe((status, err) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error(`[realtime] couriers-${managerId} subscription ${status}`, err)
        } else {
          console.debug(`[realtime] couriers-${managerId} subscription ${status}`)
        }
      })

    return () => {
      cancelledRef.current = true
      supabase.removeChannel(channel)
    }
  }, [managerId, load])

  return { couriers, loading, setCouriers, refetch: load }
}

export default useCouriers
