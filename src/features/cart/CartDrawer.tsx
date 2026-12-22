import { useEffect, useMemo, useState } from 'react'
import { Minus, Plus, Trash2, X, MessageCircle } from 'lucide-react'
import { useCart } from './CartContext'
import { useAuth } from '../auth/AuthContext'
import { fcfa } from '../../lib/format'
import { buildChatWhatsAppUrl, buildOrderWhatsAppUrl } from '../../lib/whatsapp'
import { toE164 } from '../../lib/phone'
import { getPublicImageUrl, type Locality } from '../../lib/shop'

interface Props {
  localities: Locality[]
  onClose: () => void
}

export function CartDrawer({ localities, onClose }: Props) {
  const { user } = useAuth()
  const cart = useCart()
  const [localityId, setLocalityId] = useState('')
  const [address, setAddress] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const locality = useMemo(() => localities.find((l) => l.id === localityId), [localities, localityId])
  const deliveryFee = locality ? Number(locality.delivery_fee) : 0
  const total = cart.subtotal + deliveryFee
  const customerPhone = user ? (user.phone ?? toE164(phone, 'CI')) : null
  const orderUrl = useMemo(() => {
    if (!user || !locality || !address.trim() || !customerPhone) return ''
    return buildOrderWhatsAppUrl({
      customerName: `${user.firstName} ${user.lastName}`.trim() || 'Client',
      customerPhone,
      locality: locality.name,
      address: address.trim(),
      lines: cart.lines.map((l) => ({ name: l.name, label: l.label, quantity: l.quantity, unitPrice: l.unitPrice })),
      subtotal: cart.subtotal,
      deliveryFee,
      total,
    })
  }, [user, locality, address, customerPhone, cart.lines, cart.subtotal, deliveryFee, total])

  function validateOrder() {
    if (!locality) return setError('Choisissez votre localité de livraison.')
    if (!address.trim()) return setError('Indiquez votre adresse de livraison.')
    if (!customerPhone) return setError('Indiquez un numéro WhatsApp valide (ex. 07 01 02 03 04).')
    if (!orderUrl) return setError('Numéro WhatsApp de la boutique non configuré (VITE_WHATSAPP_SELLER_PHONE).')
    setError(null)
  }

  return (
    <div className="anim-fade-in fixed inset-0 z-40 bg-leaf-deep/55 backdrop-blur-[2px]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
        className="anim-slide-in bg-drawer absolute right-0 top-0 flex h-full w-full max-w-md flex-col shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 id="cart-title" className="font-display text-xl font-bold">Votre panier</h2>
          <button type="button" onClick={onClose} aria-label="Fermer le panier" className="rounded-full p-2 text-muted hover:bg-line/60">
            <X className="h-5 w-5" />
          </button>
        </div>

        {cart.lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
            <p className="font-display text-lg font-semibold">Votre panier est vide</p>
            <p className="text-sm text-muted">Choisissez un article dans le catalogue pour commencer.</p>
            <button type="button" onClick={onClose} className="mt-2 rounded-lg bg-leaf px-5 py-2.5 text-sm font-semibold text-white">
              Voir le catalogue
            </button>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-line overflow-y-auto px-5">
              {cart.lines.map((l) => (
                <li key={l.variantId} className="flex gap-3 py-4">
                  <div className="h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-leaf-soft">
                    {l.image && <img src={getPublicImageUrl(l.image)} alt="" className="h-full w-full object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium leading-tight">{l.name}</p>
                    <p className="text-sm text-muted">{l.label}</p>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center rounded-lg border border-line bg-white">
                        <button type="button" aria-label="Diminuer la quantité" disabled={l.quantity <= 1} onClick={() => cart.setQuantity(l.variantId, l.quantity - 1)} className="p-2 disabled:opacity-30">
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="w-7 text-center text-sm" aria-live="polite">{l.quantity}</span>
                        <button type="button" aria-label="Augmenter la quantité" disabled={l.quantity >= l.stock} onClick={() => cart.setQuantity(l.variantId, l.quantity + 1)} className="p-2 disabled:opacity-30">
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="font-semibold">{fcfa(l.unitPrice * l.quantity)}</p>
                    </div>
                  </div>
                  <button type="button" aria-label={`Retirer ${l.name}`} onClick={() => cart.remove(l.variantId)} className="self-start rounded-full p-2 text-muted hover:bg-line/60">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>

            <div className="space-y-3 border-t border-line bg-white px-5 py-4">
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Localité de livraison</span>
                <select value={localityId} onChange={(e) => setLocalityId(e.target.value)} className="w-full rounded-lg border border-line bg-white px-3 py-2.5">
                  <option value="">Choisir…</option>
                  {localities.map((l) => (
                    <option key={l.id} value={l.id}>{l.name} ({fcfa(Number(l.delivery_fee))})</option>
                  ))}
                </select>
              </label>
              {!user?.phone && (
                <label className="block text-sm">
                  <span className="mb-1 block font-medium">Votre numéro WhatsApp</span>
                  <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07 01 02 03 04" autoComplete="tel" className="w-full rounded-lg border border-line bg-white px-3 py-2.5" />
                </label>
              )}
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Adresse précise</span>
                <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Quartier, rue, repère" autoComplete="street-address" className="w-full rounded-lg border border-line bg-white px-3 py-2.5" />
              </label>

              <dl className="space-y-1 text-sm">
                <div className="flex justify-between"><dt className="text-muted">Sous-total</dt><dd>{fcfa(cart.subtotal)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Livraison</dt><dd>{locality ? fcfa(deliveryFee) : 'selon la localité'}</dd></div>
                <div className="flex justify-between border-t border-line pt-2 text-base font-bold"><dt>Total</dt><dd>{fcfa(total)}</dd></div>
              </dl>

              {error && <p role="alert" className="rounded-lg bg-alert/10 px-3 py-2 text-sm text-alert">{error}</p>}

              {orderUrl ? (
                <a
                  href={orderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setError(null)}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-leaf py-3 text-sm font-semibold text-white transition hover:bg-leaf/90"
                >
                  <MessageCircle className="h-4 w-4" /> Commander sur WhatsApp
                </a>
              ) : (
                <button
                  type="button"
                  onClick={validateOrder}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-leaf py-3 text-sm font-semibold text-white transition hover:bg-leaf/90"
                >
                  <MessageCircle className="h-4 w-4" /> Commander sur WhatsApp
                </button>
              )}
              {buildChatWhatsAppUrl() && (
                <a
                  href={buildChatWhatsAppUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-line bg-white py-2.5 text-sm font-medium text-leaf transition hover:border-leaf"
                >
                  <MessageCircle className="h-4 w-4" /> Discuter sur WhatsApp
                </a>
              )}
              <button type="button" disabled className="w-full rounded-lg border border-line py-3 text-sm font-medium text-muted" title="Disponible avec l'authentification et le paiement en ligne">
                Payer par Wave (bientôt disponible)
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  )
}
