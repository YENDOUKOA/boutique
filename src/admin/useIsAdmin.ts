import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../features/auth/AuthContext'

/** Pour l'AFFICHAGE seulement. La vraie protection est dans la base (policies RLS + is_admin()). */
export function useIsAdmin() {
  const { user, loading: authLoading } = useAuth()
  const [state, setState] = useState<{ uid: string | null; isAdmin: boolean }>({ uid: null, isAdmin: false })

  useEffect(() => {
    if (!user) return
    let active = true
    supabase.rpc('is_admin').then(({ data, error }) => {
      if (active) setState({ uid: user.id, isAdmin: !error && data === true })
    })
    return () => { active = false }
  }, [user])

  const checked = Boolean(user) && state.uid === user?.id
  return {
    isAdmin: checked && state.isAdmin,
    loading: authLoading || (Boolean(user) && !checked),
  }
}
