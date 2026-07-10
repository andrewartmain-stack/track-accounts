import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Profile } from '../types'

function useProfile(session: Session | null) {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!session) {
      setProfile(null)
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)

    supabase
      .from('profiles')
      .select('id, role, manager_id, display_name')
      .eq('id', session.user.id)
      .single()
      .then(({ data, error }) => {
        if (cancelled) return
        if (error || !data) {
          setProfile(null)
        } else {
          setProfile({
            id: data.id,
            role: data.role,
            managerId: data.manager_id,
            displayName: data.display_name,
          })
        }
        setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [session])

  return { profile, loading }
}

export default useProfile
