/**
 * AUTHENTIFICATION RÉELLE (Supabase) : e-mail + mot de passe.
 * Aucun envoi d'e-mail OTP à chaque connexion : évite les rebonds et les limites SMTP.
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

export interface SignUpInput {
  firstName: string
  lastName: string
  email: string
  phone?: string
  password: string
}

interface AuthState {
  user: Account | null
  loading: boolean
  signUpWithPassword: (input: SignUpInput) => Promise<{ account: Account; needsConfirmation: boolean }>
  signInWithPassword: (email: string, password: string) => Promise<Account>
  signOut: () => Promise<void>
}

export const initialsOf = (a: Pick<Account, 'firstName' | 'lastName' | 'email'>) =>
  `${a.firstName.trim()[0] ?? ''}${a.lastName.trim()[0] ?? ''}`.toUpperCase() ||
  (a.email?.[0] ?? 'C').toUpperCase()

function toAccount(u: User): Account {
  const meta = (u.user_metadata ?? {}) as Record<string, unknown>
  const metaPhone = typeof meta.phone === 'string' && meta.phone.trim() ? meta.phone.trim() : undefined
  return {
    id: u.id,
    firstName: String(meta.first_name ?? ''),
    lastName: String(meta.last_name ?? ''),
    phone: u.phone ? `+${u.phone.replace(/^\+/, '')}` : metaPhone,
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

      async signUpWithPassword({ firstName, lastName, email: rawEmail, phone: rawPhone = '', password }) {
        if (!firstName.trim() || !lastName.trim()) {
          throw new Error('Indiquez votre prénom et votre nom.')
        }
        const email = rawEmail.trim().toLowerCase()
        if (!EMAIL_RE.test(email)) {
          throw new Error('Adresse e-mail invalide.')
        }
        let normalizedPhone: string | undefined
        if (rawPhone.trim()) {
          const parsed = toE164(rawPhone, 'CI')
          if (!parsed) throw new Error('Numéro de téléphone invalide. Exemple : 07 01 02 03 04.')
          normalizedPhone = parsed
        }
        if (password.length < 6) {
          throw new Error('Le mot de passe doit contenir au moins 6 caractères.')
        }

        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              first_name: firstName.trim(),
              last_name: lastName.trim(),
              ...(normalizedPhone ? { phone: normalizedPhone } : {}),
            },
          },
        })

        if (error || !data.user) {
          const msg = (error?.message ?? '').toLowerCase()
          if (msg.includes('already registered') || msg.includes('already exists')) {
            throw new Error('Un compte existe déjà avec cette adresse e-mail. Connectez-vous.')
          }
          if (msg.includes('password')) {
            throw new Error('Choisissez un mot de passe d’au moins 6 caractères.')
          }
          if (error?.status === 429 || msg.includes('rate')) {
            throw new Error('Trop de tentatives. Patientez un instant avant de réessayer.')
          }
          throw new Error('Impossible de créer le compte pour le moment. Réessayez.')
        }

        const account = toAccount(data.user)
        const needsConfirmation = !data.session
        if (!needsConfirmation) {
          setUser(account)
        }
        return { account, needsConfirmation }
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
