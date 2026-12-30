import { useEffect } from 'react'
import { MessageCircle, Minus, Plus, Trash2, X } from 'lucide-react'
import { useCart } from './CartContext'
import { buildChatWhatsAppUrl, buildSelectionWhatsAppUrl } from '../../lib/whatsapp'
import { getPublicImageUrl, type Locality } from '../../lib/shop'

interface Props {
  localities: Locality[]
  onClose: () => void
  onRequireAuth?: () => void
}

/** Tiroir de sélection simple : aucun prix, aucun paiement en ligne, envoi direct sur WhatsApp. */
export function CartDrawer({ onClose }: Props) {
  const cart = useCart()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const selectionUrl = cart.lines.length > 0
    ? buildSelectionWhatsAppUrl(
        cart.lines.map((l) => ({ name: l.name, label: l.label, quantity: l.quantity })),
      )
    : buildChatWhatsAppUrl()

  return (
    <div
      className="anim-fade-in fixed inset-0 z-40 bg-leaf-deep/55 backdrop-blur-[2px]"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
        className="anim-slide-in bg-drawer absolute right-0 top-0 flex h-full w-full max-w-md flex-col shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <h2 id="cart-title" className="font-display text-xl font-bold text-ink">
              Ma sélection
            </h2>
            {cart.count > 0 && (
              <p className="text-xs text-muted">
                {cart.count} article{cart.count > 1 ? 's' : ''} sélectionné{cart.count > 1 ? 's' : ''}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer ma sélection"
            className="rounded-full p-2 text-muted transition hover:bg-line/60"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {cart.lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
            <p className="font-display text-lg font-semibold text-ink">Votre sélection est vide</p>
            <p className="text-sm text-muted">
              Ajoutez des articles pour demander leurs prix et disponibilités en un seul message WhatsApp.
            </p>
            <div className="mt-2 flex w-full max-w-xs flex-col gap-2">
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-xl bg-leaf px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-leaf-deep"
              >
                Voir le catalogue
              </button>
              {selectionUrl && (
                <a
                  href={selectionUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-white px-5 py-2.5 text-sm font-medium text-leaf transition hover:border-leaf"
                >
                  <MessageCircle className="h-4 w-4" />
                  Écrire sur WhatsApp
                </a>
              )}
            </div>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-line overflow-y-auto px-5">
              {cart.lines.map((l) => (
                <li key={l.variantId} className="flex gap-3 py-4">
                  <div className="h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-leaf-soft">
                    {l.image && (
                      <img src={getPublicImageUrl(l.image)} alt="" className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium leading-tight text-ink">{l.name}</p>
                    {l.label && l.label !== 'Standard' && (
                      <p className="mt-0.5 text-xs text-muted">{l.label}</p>
                    )}
                    <div className="mt-2.5 flex items-center">
                      <div className="flex items-center rounded-lg border border-line bg-white">
                        <button
                          type="button"
                          aria-label="Diminuer la quantité"
                          disabled={l.quantity <= 1}
                          onClick={() => cart.setQuantity(l.variantId, l.quantity - 1)}
                          className="p-2 disabled:opacity-30"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-7 text-center text-sm font-medium" aria-live="polite">
                          {l.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label="Augmenter la quantité"
                          onClick={() => cart.setQuantity(l.variantId, l.quantity + 1)}
                          className="p-2"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Retirer ${l.name}`}
                    onClick={() => cart.remove(l.variantId)}
                    className="self-start rounded-full p-2 text-muted transition hover:bg-line/60 hover:text-alert"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>

            <div className="space-y-2.5 border-t border-line bg-white px-5 py-4">
              <p className="text-center text-xs text-muted">
                Aucun paiement en ligne. Nous vous répondons sur WhatsApp avec les prix et la disponibilité.
              </p>

              {selectionUrl && (
                <a
                  href={selectionUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-leaf py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-leaf-deep"
                >
                  <MessageCircle className="h-4 w-4" />
                  Envoyer ma demande sur WhatsApp
                </a>
              )}

              <button
                type="button"
                onClick={() => cart.clear()}
                className="w-full rounded-xl py-2 text-xs font-medium text-muted transition hover:text-alert"
              >
                Vider ma sélection
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  )
}
