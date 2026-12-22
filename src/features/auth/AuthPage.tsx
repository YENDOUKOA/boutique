import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, Eye, EyeOff, KeyRound, MessageCircle, ShieldCheck, ShoppingBag, Truck } from 'lucide-react'
import { useAuth, type Account, type CodeTarget } from './AuthContext'
import { AuthForm, type AuthMode } from './AuthForm'

interface Props {
  initialMode: AuthMode
  variant?: 'client' | 'admin'
  onSuccess: (account: Account) => void
}

const field =
  'w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm placeholder:text-muted/70 transition-colors focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15'

const CLIENT_POINTS = [
  { Icon: ShieldCheck, title: 'Sans mot de passe', text: 'Un code à usage unique envoyé par SMS ou par e-mail.' },
  { Icon: Truck, title: 'Livraison en Côte d’Ivoire', text: 'Abidjan et villes de l’intérieur, tarif affiché avant commande.' },
  { Icon: MessageCircle, title: 'Suivi direct WhatsApp', text: 'Confirmez et suivez votre commande en un message.' },
]

const ADMIN_POINTS = [
  { Icon: KeyRound, title: 'Connexion rapide', text: 'Accédez à votre espace avec votre e-mail et votre mot de passe.' },
  { Icon: ShoppingBag, title: 'Catalogue & stock', text: 'Gérez vos articles, variantes, prix et niveaux de stock.' },
  { Icon: ShieldCheck, title: 'Accès sécurisé', text: 'Droits vérifiés côté serveur (Supabase RLS & rôle admin).' },
]

export function AuthPage({ initialMode, variant = 'client', onSuccess }: Props) {
  const isAdmin = variant === 'admin'
  const { signInWithPassword } = useAuth()
  const [adminMethod, setAdminMethod] = useState<'password' | 'otp'>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [step, setStep] = useState<{ mode: AuthMode; target: CodeTarget | null }>({
    mode: isAdmin ? 'signin' : initialMode,
    target: null,
  })

  useEffect(() => {
    document.title = isAdmin
      ? 'Connexion administration · Boutique CI'
      : step.mode === 'signup'
        ? 'Inscription · Boutique CI'
        : 'Connexion · Boutique CI'
    return () => { document.title = 'Boutique CI' }
  }, [isAdmin, step.mode])

  const onStepChange = useCallback((next: { mode: AuthMode; target: CodeTarget | null }) => {
    setStep(next)
  }, [])

  const onModeChange = useCallback((mode: AuthMode) => {
    if (!isAdmin) {
      window.location.hash = mode === 'signup' ? '#/inscription' : '#/connexion'
    }
  }, [isAdmin])

  async function submitPassword(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      onSuccess(await signInWithPassword(email, password))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'E-mail ou mot de passe incorrect.')
    } finally {
      setBusy(false)
    }
  }

  const useAdminPasswordForm = isAdmin && adminMethod === 'password'
  const points = isAdmin ? ADMIN_POINTS : CLIENT_POINTS

  return (
    <div className="bg-auth flex min-h-screen items-stretch justify-center lg:p-6">
      <div className="anim-pop-in flex w-full max-w-5xl flex-col overflow-hidden bg-white shadow-2xl lg:my-auto lg:min-h-[620px] lg:flex-row lg:rounded-3xl lg:border lg:border-white/15">
        {/* Panneau de marque vert forêt & motif géométrique */}
        <aside className="bg-auth-panel relative flex flex-col justify-between p-6 text-white sm:p-8 lg:w-[46%] lg:p-10">
          <div className="flex items-center justify-between">
            <a href="#/" className="inline-flex items-center gap-2.5 font-display text-xl font-bold tracking-tight text-white">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sun text-ink shadow-sm">
                <ShoppingBag className="h-5 w-5" />
              </span>
              Boutique CI
            </a>
            {isAdmin && (
              <span className="rounded-full border border-sun/40 bg-sun/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-sun">
                Admin
              </span>
            )}
          </div>

          <div className="my-8 lg:my-0">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sun">
              {isAdmin ? 'Espace de gestion' : 'Boutique en ligne · CI'}
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold leading-tight sm:text-4xl">
              {isAdmin
                ? 'Pilotez votre boutique en toute simplicité.'
                : 'Votre shopping livré partout en Côte d’Ivoire.'}
            </h1>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/80">
              {isAdmin
                ? 'Connectez-vous avec votre compte administrateur pour gérer les produits, les stocks et les frais de livraison.'
                : 'Créez votre compte ou reconnectez-vous en quelques secondes pour commander depuis votre panier.'}
            </p>

            <ul className="mt-7 hidden space-y-4 lg:block">
              {points.map(({ Icon, title, text }) => (
                <li key={title} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sun">
                    <Icon className="h-4.5 w-4.5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold">{title}</p>
                    <p className="text-xs leading-relaxed text-white/75">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="hidden border-t border-white/15 pt-5 text-xs text-white/70 lg:block">
            {isAdmin ? 'Accès protégé par vérification serveur (Supabase RLS).' : 'Paiement à la commande ou confirmation sur WhatsApp.'}
          </div>
        </aside>

        {/* Zone formulaire sur fond crème doux */}
        <main className="bg-auth-canvas flex flex-1 flex-col justify-center p-6 sm:p-10 lg:p-12">
          <div className="mx-auto w-full max-w-md">
            <a
              href="#/"
              className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-leaf"
            >
              <ArrowLeft className="h-4 w-4" />
              Retour à la boutique
            </a>

            <div className="rounded-2xl border border-line/80 bg-white/95 p-6 shadow-sm sm:p-7">
              <div className="mb-5">
                <h2 className="font-display text-2xl font-bold text-ink">
                  {useAdminPasswordForm
                    ? 'Connexion administrateur'
                    : step.target
                      ? 'Vérifiez votre code'
                      : isAdmin
                        ? 'Connexion administrateur'
                        : step.mode === 'signup'
                          ? 'Créer votre compte'
                          : 'Bon retour'}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {useAdminPasswordForm
                    ? 'Saisissez votre e-mail et votre mot de passe administrateur.'
                    : step.target
                      ? `Code envoyé ${step.target.channel === 'sms' ? 'par SMS au' : 'par e-mail à'} ${step.target.value}.`
                      : isAdmin
                        ? 'Recevez un code unique sur votre téléphone ou e-mail autorisé.'
                        : step.mode === 'signup'
                          ? 'Pas de mot de passe à retenir : un code unique vous est envoyé.'
                          : 'Saisissez votre numéro ou votre e-mail pour recevoir un code.'}
                </p>
              </div>

              {useAdminPasswordForm ? (
                <form onSubmit={submitPassword} className="space-y-4" noValidate>
                  <label className="block text-sm">
                    <span className="mb-1.5 block font-medium">Adresse e-mail</span>
                    <input
                      required
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      autoFocus
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@exemple.com"
                      className={field}
                    />
                  </label>

                  <label className="block text-sm">
                    <span className="mb-1.5 block font-medium">Mot de passe</span>
                    <div className="relative">
                      <input
                        required
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Votre mot de passe"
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
                    {busy ? 'Connexion…' : 'Se connecter'}
                  </button>
                </form>
              ) : (
                <AuthForm
                  initialMode={isAdmin ? 'signin' : initialMode}
                  allowSignup={!isAdmin}
                  onSuccess={onSuccess}
                  onModeChange={onModeChange}
                  onStepChange={onStepChange}
                />
              )}

              {isAdmin && (
                <div className="mt-5 border-t border-line/70 pt-3.5 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null)
                      setAdminMethod((m) => (m === 'password' ? 'otp' : 'password'))
                    }}
                    className="text-xs font-medium text-muted underline underline-offset-2 transition hover:text-leaf"
                  >
                    {adminMethod === 'password'
                      ? 'Se connecter par code unique (SMS / e-mail)'
                      : 'Se connecter avec e-mail et mot de passe'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
