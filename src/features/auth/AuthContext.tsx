/**
 * AUTHENTIFICATION (Supabase) :
 * - Inscription client : téléphone obligatoire, e-mail facultatif, mot de passe.
 *   Si l'e-mail n'est pas fourni, un identifiant interne synthétique est généré à partir du téléphone.
 * - Connexion : par numéro de téléphone OU adresse e-mail + mot de passe.
 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'
import { toE164 } from '../../lib/phone'

export interface Account {
  id: string
  firstName: string
  lastName: string
  phone?: string // E.164
  email?: string // uniquement si le client a renseigné un vrai e-mail
}

export interface SignUpInput {
  firstName: string
  lastName: string
  phone: string
  email?: string
  password: string
}

interface AuthState {
  user: Account | null
  loading: boolean
  signUpWithPassword: (input: SignUpInput) => Promise<{ account: Account; needsConfirmation: boolean }>
  signInWithPassword: (identifier: string, password: string) => Promise<Account>
  signOut: () => Promise<void>
}

const SYNTHETIC_DOMAIN = '@zoe-boutique.com'
export const isSyntheticEmail = (email?: string | null) =>
  Boolean(email && email.toLowerCase().endsWith(SYNTHETIC_DOMAIN))

export function phoneToAuthEmail(e164: string): string {
  const digits = e164.replace(/\D/g, '')
  return `${digits}${SYNTHETIC_DOMAIN}`
}

export const initialsOf = (a: Pick<Account, 'firstName' | 'lastName' | 'email'>) =>
  `${a.firstName.trim()[0] ?? ''}${a.lastName.trim()[0] ?? ''}`.toUpperCase() ||
  (a.email?.[0] ?? 'C').toUpperCase()

function toAccount(u: User): Account {
  const meta = (u.user_metadata ?? {}) as Record<string, unknown>
  const metaPhone = typeof meta.phone === 'string' && meta.phone.trim() ? meta.phone.trim() : undefined
  const realEmail = u.email && !isSyntheticEmail(u.email) ? u.email : undefined
  return {
    id: u.id,
    firstName: String(meta.first_name ?? ''),
    lastName: String(meta.last_name ?? ''),
    phone: u.phone ? `+${u.phone.replace(/^\+/, '')}` : metaPhone,
    email: realEmail,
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

      async signUpWithPassword({ firstName, lastName, phone: rawPhone, email: rawEmail = '', password }) {
        if (!firstName.trim() || !lastName.trim()) {
          throw new Error('Indiquez votre prénom et votre nom.')
        }
        const normalizedPhone = toE164(rawPhone, 'CI')
        if (!normalizedPhone) {
          throw new Error('Numéro de téléphone obligatoire et invalide. Exemple : 07 01 02 03 04.')
        }
        const trimmedEmail = rawEmail.trim().toLowerCase()
        if (trimmedEmail && !EMAIL_RE.test(trimmedEmail)) {
          throw new Error('Adresse e-mail invalide.')
        }
        if (password.length < 6) {
          throw new Error('Le mot de passe doit contenir au moins 6 caractères.')
        }

        const authEmail = trimmedEmail || phoneToAuthEmail(normalizedPhone)

        const { data, error } = await supabase.auth.signUp({
          email: authEmail,
          password,
          options: {
            data: {
              first_name: firstName.trim(),
              last_name: lastName.trim(),
              phone: normalizedPhone,
              ...(trimmedEmail ? { real_email: trimmedEmail } : {}),
            },
          },
        })

        if (error || !data.user) {
          const msg = (error?.message ?? '').toLowerCase()
          if (msg.includes('already registered') || msg.includes('already exists')) {
            throw new Error(
              trimmedEmail
                ? 'Un compte existe déjà avec cette adresse e-mail. Connectez-vous.'
                : 'Un compte existe déjà avec ce numéro de téléphone. Connectez-vous.',
            )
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

      async signInWithPassword(rawIdentifier, password) {
        const identifier = rawIdentifier.trim()
        if (!identifier) throw new Error('Indiquez votre numéro de téléphone ou votre adresse e-mail.')
        if (!password) throw new Error('Indiquez votre mot de passe.')

        let authEmail: string
        if (identifier.includes('@')) {
          const lower = identifier.toLowerCase()
          if (!EMAIL_RE.test(lower)) throw new Error('Adresse e-mail invalide.')
          authEmail = lower
        } else {
          const normalizedPhone = toE164(identifier, 'CI')
          if (!normalizedPhone) {
            throw new Error('Numéro de téléphone invalide. Exemple : 07 01 02 03 04.')
          }
          authEmail = phoneToAuthEmail(normalizedPhone)
        }

        const { data, error } = await supabase.auth.signInWithPassword({ email: authEmail, password })
        if (error || !data.user) {
          const msg = (error?.message ?? '').toLowerCase()
          if (msg.includes('invalid login credentials')) {
            throw new Error(
              identifier.includes('@')
                ? 'E-mail ou mot de passe incorrect.'
                : 'Numéro de téléphone ou mot de passe incorrect (si vous avez renseigné un e-mail à l’inscription, connectez-vous avec votre e-mail).',
            )
          }
          if (msg.includes('email not confirmed')) {
            throw new Error('Ce compte n’est pas encore confirmé dans Supabase (désactivez « Confirm email » dans Authentication > Providers > Email).')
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
