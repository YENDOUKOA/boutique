import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, MessageCircle, ShieldCheck, ShoppingBag, Truck } from 'lucide-react'
import type { Account, CodeTarget } from './AuthContext'
import { AuthForm, type AuthMode } from './AuthForm'

interface Props {
  initialMode: AuthMode
  variant?: 'client' | 'admin'
  onSuccess: (account: Account) => void
}

const CLIENT_POINTS = [
  { Icon: ShieldCheck, title: 'Sans mot de passe', text: 'Un code à usage unique envoyé par SMS ou par e-mail.' },
  { Icon: Truck, title: 'Livraison en Côte d’Ivoire', text: 'Abidjan et villes de l’intérieur, tarif affiché avant commande.' },
  { Icon: MessageCircle, title: 'Suivi direct WhatsApp', text: 'Confirmez et suivez votre commande en un message.' },
]

const ADMIN_POINTS = [
  { Icon: ShieldCheck, title: 'Accès sécurisé', text: 'Réservé aux comptes disposant des droits administrateur.' },
  { Icon: ShoppingBag, title: 'Catalogue & stock', text: 'Gérez vos articles, variantes, prix et niveaux de stock.' },
  { Icon: Truck, title: 'Zones de livraison', text: 'Ajustez vos localités et frais de livraison à tout moment.' },
]

export function AuthPage({ initialMode, variant = 'client', onSuccess }: Props) {
  const isAdmin = variant === 'admin'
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
                  {step.target
                    ? 'Vérifiez votre code'
                    : isAdmin
                      ? 'Connexion administrateur'
                      : step.mode === 'signup'
                        ? 'Créer votre compte'
                        : 'Bon retour'}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {step.target
                    ? `Code envoyé ${step.target.channel === 'sms' ? 'par SMS au' : 'par e-mail à'} ${step.target.value}.`
                    : isAdmin
                      ? 'Recevez un code unique sur votre téléphone ou e-mail autorisé.'
                      : step.mode === 'signup'
                        ? 'Pas de mot de passe à retenir : un code unique vous est envoyé.'
                        : 'Saisissez votre numéro ou votre e-mail pour recevoir un code.'}
                </p>
              </div>

              <AuthForm
                initialMode={isAdmin ? 'signin' : initialMode}
                allowSignup={!isAdmin}
                onSuccess={onSuccess}
                onModeChange={onModeChange}
                onStepChange={onStepChange}
              />
            </div>

            {!isAdmin && (
              <p className="mt-5 text-center text-xs text-muted">
                Vous gérez la boutique ?{' '}
                <a href="#/admin/produits" className="font-medium text-leaf underline underline-offset-2 hover:text-leaf/80">
                  Accéder à l’administration
                </a>
              </p>
            )}
          </div>
        </main>
      </div>
    </div>
  )
}
