import { useEffect, useMemo, useState } from 'react'
import { AuthContext } from './authContext'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [profileError, setProfileError] = useState('')

  useEffect(() => {
    if (!supabase) return undefined

    let active = true
    async function loadProfile(user) {
      if (!user) {
        if (active) {
          setProfile(null)
          setProfileError('')
          setLoading(false)
        }
        return
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, role, account_status')
        .eq('id', user.id)
        .maybeSingle()

      if (!active) return
      setProfile(data)
      const missingProfileMessage = data ? '' : 'Your profile is missing. Contact an administrator to restore access.'
      setProfileError(error?.message ?? missingProfileMessage)
      setLoading(false)
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setLoading(true)
      queueMicrotask(() => loadProfile(nextSession?.user ?? null))
    })

    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (error) throw error
        if (!active) return
        setSession(data.session)
        return loadProfile(data.session?.user ?? null)
      })
      .catch((error) => {
        if (active) {
          setProfileError(error.message)
          setLoading(false)
        }
      })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const value = useMemo(() => ({
    session,
    user: session?.user ?? null,
    profile,
    loading,
    profileError,
    configured: isSupabaseConfigured,
    async signIn(email, password) {
      if (!supabase) return { error: new Error('Supabase is not configured. Add the project URL and anon key to your local environment.') }
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      return { error }
    },
    async register({ fullName, email, password }) {
      if (!supabase) return { error: new Error('Supabase is not configured. Add the project URL and anon key to your local environment.') }
      const { error, data } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
          emailRedirectTo: window.location.origin,
        },
      })
      return { error, needsEmailConfirmation: !error && !data.session }
    },
    async signOut() {
      if (!supabase) return { error: new Error('Supabase is not configured.') }
      return supabase.auth.signOut()
    },
  }), [session, profile, loading, profileError])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
