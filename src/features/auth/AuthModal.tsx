import { useCallback, useEffect, useState } from 'react'
import { X } from 'lucide-react'
import type { Account, CodeTarget } from './AuthContext'
import { AuthForm, type AuthMode } from './AuthForm'

export type { AuthMode }

interface Props {
  initialMode: AuthMode
  onClose: () => void
  onSuccess: (account: Account) => void
}

export function AuthModal({ initialMode, onClose, onSuccess }: Props) {
  const [step, setStep] = useState<{ mode: AuthMode; target: CodeTarget | null }>({
    mode: initialMode,
    target: null,
  })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const onStepChange = useCallback((next: { mode: AuthMode; target: CodeTarget | null }) => {
    setStep(next)
  }, [])

  const fullPageHref = step.mode === 'signup' ? '#/inscription' : '#/connexion'

  return (
    <div
      className="anim-fade-in fixed inset-0 z-50 flex items-end justify-center bg-leaf-deep/60 p-0 backdrop-blur-[3px] sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        className="anim-pop-in bg-auth-canvas w-full max-w-md overflow-hidden rounded-t-3xl border border-line/80 shadow-2xl sm:rounded-3xl"
      >
        {/* Bandeau décoratif vert forêt & or */}
        <div className="bg-account-hero px-6 pb-5 pt-5 text-white">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-sun">Boutique CI</p>
              <h2 id="auth-title" className="mt-1 font-display text-2xl font-bold leading-tight">
                {step.target ? 'Saisissez le code' : step.mode === 'signup' ? 'Créer votre compte' : 'Bon retour'}
              </h2>
              <p className="mt-1 text-sm text-white/80">
                {step.target
                  ? `Code envoyé ${step.target.channel === 'sms' ? 'par SMS au' : 'par e-mail à'} ${step.target.value}.`
                  : step.mode === 'signup'
                    ? 'Sans mot de passe : un code unique vous est envoyé.'
                    : 'Connectez-vous rapidement avec un code unique.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="rounded-full p-2 text-white/80 transition hover:bg-white/15 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="p-6">
          <AuthForm initialMode={initialMode} onSuccess={onSuccess} onStepChange={onStepChange} />
          <p className="mt-4 border-t border-line/70 pt-3 text-center text-xs text-muted">
            <a href={fullPageHref} onClick={onClose} className="underline underline-offset-2 transition hover:text-leaf">
              Ouvrir en page complète
            </a>
          </p>
        </div>
      </div>
    </div>
  )
}
