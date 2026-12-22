/**
 * AUTHENTIFICATION RÉELLE (Supabase) : code à usage unique (OTP) reçu par SMS ou par e-mail.
 * Le reste de l'application n'a pas changé : il utilise toujours useAuth() -> { user, ... }.
 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'
import { toE164 } from '../../lib/phone'

export interface Account {
  id: string
  firstName: string
  lastName: string
  phone?: string // E.164, si le client s'est inscrit par SMS
  email?: string // si le client s'est inscrit par e-mail
}

export type Channel = 'sms' | 'email'
export interface CodeTarget {
  channel: Channel
  value: string // numéro E.164 ou adresse e-mail
}

export interface RequestCodeInput {
  mode: 'signup' | 'signin'
  channel: Channel
  identifier: string
  firstName?: string
  lastName?: string
}

interface AuthState {
  user: Account | null
  loading: boolean
  requestCode: (input: RequestCodeInput) => Promise<CodeTarget>
  verifyCode: (target: CodeTarget, code: string) => Promise<Account>
  signInWithPassword: (email: string, password: string) => Promise<Account>
  signOut: () => Promise<void>
}

export const initialsOf = (a: Pick<Account, 'firstName' | 'lastName' | 'email'>) =>
  `${a.firstName.trim()[0] ?? ''}${a.lastName.trim()[0] ?? ''}`.toUpperCase() ||
  (a.email?.[0] ?? 'C').toUpperCase()

function toAccount(u: User): Account {
  const meta = (u.user_metadata ?? {}) as Record<string, unknown>
  return {
    id: u.id,
    firstName: String(meta.first_name ?? ''),
    lastName: String(meta.last_name ?? ''),
    phone: u.phone ? `+${u.phone.replace(/^\+/, '')}` : undefined,
    email: u.email || undefined,
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const Ctx = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Account | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session ? toAccount(data.session.user) : null)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session ? toAccount(session.user) : null)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,

      async requestCode({ mode, channel, identifier, firstName = '', lastName = '' }) {
        if (mode === 'signup' && (!firstName.trim() || !lastName.trim())) {
          throw new Error('Indiquez votre nom et votre prénom.')
        }

        let target: CodeTarget
        if (channel === 'sms') {
          const phone = toE164(identifier, 'CI')
          if (!phone) throw new Error('Numéro invalide. Exemple : 07 01 02 03 04.')
          target = { channel, value: phone }
        } else {
          const email = identifier.trim().toLowerCase()
          if (!EMAIL_RE.test(email)) throw new Error('Adresse e-mail invalide.')
          target = { channel, value: email }
        }

        const options = {
          shouldCreateUser: mode === 'signup',
          data: mode === 'signup' ? { first_name: firstName.trim(), last_name: lastName.trim() } : undefined,
        }
        const { error } = await supabase.auth.signInWithOtp(
          channel === 'sms' ? { phone: target.value, options } : { email: target.value, options },
        )

        if (error) {
          const msg = error.message.toLowerCase()
          if (msg.includes('signups not allowed') || msg.includes('not found')) {
            throw new Error(
              `Aucun compte avec ${channel === 'sms' ? 'ce numéro' : 'cet e-mail'}. Créez un compte.`,
            )
          }
          if (error.status === 429 || msg.includes('rate') || msg.includes('seconds')) {
            throw new Error('Trop de tentatives. Patientez une minute avant de redemander un code.')
          }
          throw new Error('Impossible d’envoyer le code pour le moment. Réessayez dans un instant.')
        }
        return target
      },

      async verifyCode(target, code) {
        const token = code.trim()
        const { data, error } = await supabase.auth.verifyOtp(
          target.channel === 'sms'
            ? { phone: target.value, token, type: 'sms' }
            : { email: target.value, token, type: 'email' },
        )
        if (error || !data.user) throw new Error('Code incorrect ou expiré.')
        const account = toAccount(data.user)
        setUser(account)
        return account
      },

      async signInWithPassword(rawEmail, password) {
        const email = rawEmail.trim().toLowerCase()
        if (!EMAIL_RE.test(email)) throw new Error('Adresse e-mail invalide.')
        if (!password) throw new Error('Indiquez votre mot de passe.')

        const { data, error } = await supabase.auth.signInWithPassword({ email, password })
        if (error || !data.user) {
          const msg = (error?.message ?? '').toLowerCase()
          if (msg.includes('invalid login credentials')) {
            throw new Error('E-mail ou mot de passe incorrect.')
          }
          if (msg.includes('email not confirmed')) {
            throw new Error('Ce compte n’est pas encore confirmé dans Supabase (activez « Auto Confirm User »).')
          }
          if (error?.status === 429 || msg.includes('rate')) {
            throw new Error('Trop de tentatives. Patientez un instant avant de réessayer.')
          }
          throw new Error('Connexion impossible pour le moment. Réessayez.')
        }
        const account = toAccount(data.user)
        setUser(account)
        return account
      },

      async signOut() {
        await supabase.auth.signOut()
        setUser(null)
      },
    }),
    [user, loading],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth doit être utilisé dans <AuthProvider>')
  return v
}
