import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { useAuth, type Account } from './AuthContext'

export type AuthMode = 'signup' | 'signin'

interface Props {
  initialMode: AuthMode
  onSuccess: (account: Account) => void
  onModeChange?: (mode: AuthMode) => void
  /** Cache les onglets Inscription / Connexion (utile pour l'accès administrateur). */
  allowSignup?: boolean
  /** Notifie le parent quand l'onglet actif change. */
  onStepChange?: (state: { mode: AuthMode }) => void
}

const field =
  'w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm placeholder:text-muted/70 transition-colors focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15'

export function AuthForm({ initialMode, onSuccess, onModeChange, allowSignup = true, onStepChange }: Props) {
  const { signUpWithPassword, signInWithPassword } = useAuth()
  const [mode, setMode] = useState<AuthMode>(allowSignup ? initialMode : 'signin')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const firstField = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setMode(allowSignup ? initialMode : 'signin')
    setError(null)
    setNotice(null)
  }, [initialMode, allowSignup])

  useEffect(() => {
    onStepChange?.({ mode })
  }, [mode, onStepChange])

  useEffect(() => {
    firstField.current?.focus()
  }, [mode])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setBusy(true)
    try {
      if (mode === 'signup' && allowSignup) {
        const res = await signUpWithPassword({ firstName, lastName, phone, email, password })
        if (res.needsConfirmation) {
          setNotice(
            'Compte créé ! Vérifiez votre boîte e-mail pour confirmer votre adresse, puis connectez-vous.',
          )
          setMode('signin')
          onModeChange?.('signin')
          return
        }
        onSuccess(res.account)
      } else {
        onSuccess(await signInWithPassword(allowSignup ? identifier : email, password))
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur est survenue. Réessayez.')
    } finally {
      setBusy(false)
    }
  }

  const reset = (m: AuthMode) => {
    setMode(m)
    setError(null)
    setNotice(null)
    onModeChange?.(m)
  }

  return (
    <>
      {allowSignup && (
        <div role="tablist" className="mb-5 grid grid-cols-2 rounded-xl bg-line/60 p-1 text-sm font-medium">
          {(['signup', 'signin'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => reset(m)}
              className={`rounded-lg py-2 transition ${mode === m ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'}`}
            >
              {m === 'signup' ? 'Inscription' : 'Connexion'}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={submit} className="space-y-3.5" noValidate>
        {mode === 'signup' && allowSignup && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm">
                <span className="mb-1.5 block font-medium">Prénom</span>
                <input
                  ref={firstField}
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  autoComplete="given-name"
                  placeholder="Aïcha"
                  className={field}
                />
              </label>
              <label className="text-sm">
                <span className="mb-1.5 block font-medium">Nom</span>
                <input
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  autoComplete="family-name"
                  placeholder="Koné"
                  className={field}
                />
              </label>
            </div>

            <label className="block text-sm">
              <span className="mb-1.5 block font-medium">
                Téléphone WhatsApp <span className="text-alert">*</span>
              </span>
              <input
                required
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                autoComplete="tel"
                placeholder="07 01 02 03 04"
                className={field}
              />
            </label>

            <label className="block text-sm">
              <span className="mb-1.5 block font-medium">
                Adresse e-mail <span className="font-normal text-muted">(facultatif)</span>
              </span>
              <input
                type="email"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vous@exemple.com"
                autoComplete="email"
                className={field}
              />
            </label>
          </>
        )}

        {mode === 'signin' && allowSignup && (
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium">Téléphone ou adresse e-mail</span>
            <input
              ref={firstField}
              required
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="07 01 02 03 04 ou vous@exemple.com"
              autoComplete="username"
              className={field}
            />
          </label>
        )}

        {!allowSignup && (
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium">Adresse e-mail</span>
            <input
              ref={firstField}
              required
              type="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@exemple.com"
              autoComplete="email"
              className={field}
            />
          </label>
        )}

        <label className="block text-sm">
          <span className="mb-1.5 block font-medium">Mot de passe</span>
          <div className="relative">
            <input
              required
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'signup' ? '6 caractères minimum' : 'Votre mot de passe'}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              className={`${field} pr-11`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-muted transition hover:bg-line/60 hover:text-ink"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </label>

        {notice && (
          <p role="status" className="rounded-xl border border-leaf/25 bg-leaf-soft px-3.5 py-2.5 text-sm text-leaf">
            {notice}
          </p>
        )}
        {error && (
          <p role="alert" className="rounded-xl border border-alert/20 bg-alert/10 px-3.5 py-2.5 text-sm text-alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-leaf py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-leaf/92 disabled:opacity-50"
        >
          {busy
            ? mode === 'signup'
              ? 'Création du compte…'
              : 'Connexion…'
            : mode === 'signup'
              ? 'Créer mon compte'
              : 'Se connecter'}
        </button>
      </form>

      {allowSignup && (
        <p className="mt-5 text-center text-sm text-muted">
          {mode === 'signup' ? 'Déjà un compte ?' : 'Pas encore de compte ?'}{' '}
          <button
            type="button"
            onClick={() => reset(mode === 'signup' ? 'signin' : 'signup')}
            className="font-semibold text-leaf underline underline-offset-2 transition hover:text-leaf/80"
          >
            {mode === 'signup' ? 'Se connecter' : 'S’inscrire'}
          </button>
        </p>
      )}
    </>
  )
}
