import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { ManagerRow } from '../types'

function useManagers() {
  const [managers, setManagers] = useState<ManagerRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    supabase
      .from('managers')
      .select('id, name')
      .order('name')
      .then(({ data, error }) => {
        if (cancelled) return
        if (!error && data) setManagers(data)
        setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  return { managers, loading }
}

export default useManagers
