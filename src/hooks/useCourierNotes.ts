import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { fetchCourierNotes } from '../lib/notes'
import { mergeNoteEvent, type NoteRow } from '../lib/realtimeMerge'
import type { CourierNote } from '../types'

function useCourierNotes(courierId: string) {
  const [notes, setNotes] = useState<CourierNote[]>([])
  const [loading, setLoading] = useState(true)
  const cancelledRef = useRef(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchCourierNotes(courierId)
      if (!cancelledRef.current) setNotes(data)
    } finally {
      if (!cancelledRef.current) setLoading(false)
    }
  }, [courierId])

  useEffect(() => {
    cancelledRef.current = false
    load()

    const channel = supabase
      .channel(`courier-notes-${courierId}`)
      .on<NoteRow>(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'courier_notes', filter: `courier_id=eq.${courierId}` },
        (payload) => setNotes((current) => mergeNoteEvent(current, payload)),
      )
      .subscribe()

    return () => {
      cancelledRef.current = true
      supabase.removeChannel(channel)
    }
  }, [courierId, load])

  return { notes, loading, setNotes }
}

export default useCourierNotes
