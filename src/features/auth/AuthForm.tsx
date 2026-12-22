import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Mail, Smartphone } from 'lucide-react'
import { useAuth, type Account, type Channel, type CodeTarget } from './AuthContext'

export type AuthMode = 'signup' | 'signin'

interface Props {
  initialMode: AuthMode
  onSuccess: (account: Account) => void
  onModeChange?: (mode: AuthMode) => void
  /** Cache les onglets Inscription / Connexion (utile pour l'accès administrateur). */
  allowSignup?: boolean
  /** Texte d'en-tête affiché par le parent si besoin. */
  onStepChange?: (state: { mode: AuthMode; target: CodeTarget | null }) => void
}

const field =
  'w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm placeholder:text-muted/70 transition-colors focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15'

const RESEND_SECONDS = 30

export function AuthForm({ initialMode, onSuccess, onModeChange, allowSignup = true, onStepChange }: Props) {
  const { requestCode, verifyCode } = useAuth()
  const [mode, setMode] = useState<AuthMode>(allowSignup ? initialMode : 'signin')
  const [channel, setChannel] = useState<Channel>('sms')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [identifier, setIdentifier] = useState('')
  const [code, setCode] = useState('')
  const [target, setTarget] = useState<CodeTarget | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const firstField = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setMode(allowSignup ? initialMode : 'signin')
    setTarget(null)
    setError(null)
  }, [initialMode, allowSignup])

  useEffect(() => {
    onStepChange?.({ mode, target })
  }, [mode, target, onStepChange])

  useEffect(() => {
    firstField.current?.focus()
  }, [mode, channel, target])

  useEffect(() => {
    if (cooldown <= 0) return
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => window.clearTimeout(t)
  }, [cooldown])

  async function send(e?: FormEvent) {
    e?.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const t = await requestCode({ mode, channel, identifier, firstName, lastName })
      setTarget(t)
      setCode('')
      setCooldown(RESEND_SECONDS)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur est survenue. Réessayez.')
    } finally {
      setBusy(false)
    }
  }

  async function verify(e: FormEvent) {
    e.preventDefault()
    if (!target) return
    setError(null)
    setBusy(true)
    try {
      onSuccess(await verifyCode(target, code))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Code incorrect ou expiré.')
    } finally {
      setBusy(false)
    }
  }

  const reset = (m: AuthMode) => {
    setMode(m)
    setTarget(null)
    setError(null)
    onModeChange?.(m)
  }

  if (target) {
    return (
      <form onSubmit={verify} className="space-y-4">
        <input
          ref={firstField}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={8}
          aria-label="Code de vérification"
          placeholder="······"
          className={`${field} py-3 text-center text-2xl font-semibold tracking-[0.45em]`}
        />

        {error && <p role="alert" className="rounded-xl border border-alert/20 bg-alert/10 px-3.5 py-2.5 text-sm text-alert">{error}</p>}

        <button
          type="submit"
          disabled={busy || code.length < 6}
          className="w-full rounded-xl bg-leaf py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-leaf/92 disabled:opacity-50"
        >
          {busy ? 'Vérification…' : 'Valider le code'}
        </button>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-sm">
          <button
            type="button"
            onClick={() => { setTarget(null); setError(null) }}
            className="text-muted underline underline-offset-2 transition hover:text-ink"
          >
            Changer {target.channel === 'sms' ? 'de numéro' : 'd’e-mail'}
          </button>
          <button
            type="button"
            disabled={cooldown > 0 || busy}
            onClick={() => send()}
            className="font-semibold text-leaf transition hover:text-leaf/80 disabled:text-muted"
          >
            {cooldown > 0 ? `Renvoyer (${cooldown} s)` : 'Renvoyer le code'}
          </button>
        </div>
      </form>
    )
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

      <form onSubmit={send} className="space-y-3.5" noValidate>
        {mode === 'signup' && allowSignup && (
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm">
              <span className="mb-1.5 block font-medium">Prénom</span>
              <input ref={firstField} required value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" placeholder="Aïcha" className={field} />
            </label>
            <label className="text-sm">
              <span className="mb-1.5 block font-medium">Nom</span>
              <input required value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" placeholder="Koné" className={field} />
            </label>
          </div>
        )}

        <div>
          <span className="mb-1.5 block text-sm font-medium">Recevoir le code</span>
          <div role="group" aria-label="Où recevoir le code" className="grid grid-cols-2 gap-2 text-sm">
            {([
              { id: 'sms', label: 'Par SMS', Icon: Smartphone },
              { id: 'email', label: 'Par e-mail', Icon: Mail },
            ] as const).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={channel === id}
                onClick={() => { setChannel(id); setIdentifier(''); setError(null) }}
                className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 transition ${
                  channel === id
                    ? 'border-leaf bg-leaf-soft font-semibold text-leaf shadow-xs'
                    : 'border-line bg-white text-ink hover:border-leaf/50'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </div>
        </div>

        <label className="block text-sm">
          <span className="mb-1.5 block font-medium">{channel === 'sms' ? 'Numéro de téléphone' : 'Adresse e-mail'}</span>
          <input
            ref={mode === 'signin' || !allowSignup ? firstField : undefined}
            required
            type={channel === 'sms' ? 'tel' : 'email'}
            inputMode={channel === 'sms' ? 'tel' : 'email'}
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder={channel === 'sms' ? '07 01 02 03 04' : 'vous@exemple.com'}
            autoComplete={channel === 'sms' ? 'tel' : 'email'}
            className={field}
          />
        </label>

        {error && <p role="alert" className="rounded-xl border border-alert/20 bg-alert/10 px-3.5 py-2.5 text-sm text-alert">{error}</p>}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-leaf py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-leaf/92 disabled:opacity-50"
        >
          {busy ? 'Envoi du code…' : 'Recevoir mon code'}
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
