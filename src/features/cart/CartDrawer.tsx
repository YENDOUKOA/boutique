import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  MessageCircle,
  Minus,
  Plus,
  Smartphone,
  Trash2,
  Truck,
  X,
} from 'lucide-react'
import { useCart } from './CartContext'
import { useAuth } from '../auth/AuthContext'
import { fcfa } from '../../lib/format'
import { buildChatWhatsAppUrl, buildOrderWhatsAppUrl } from '../../lib/whatsapp'
import { buildWavePayUrl, computeWaveFee, computeWaveTotal } from '../../lib/wave'
import { createShopOrder, type PaymentMethod, type ShopOrder } from '../../lib/orders'
import { toE164 } from '../../lib/phone'
import { getPublicImageUrl, type Locality } from '../../lib/shop'

interface Props {
  localities: Locality[]
  onClose: () => void
  onRequireAuth?: () => void
}

type Step = 'cart' | 'payment' | 'done'

const UNAVAILABLE_PROVIDERS = [
  { id: 'orange', name: 'Orange Money', Icon: Smartphone },
  { id: 'djamo', name: 'Djamo', Icon: CreditCard },
  { id: 'visa', name: 'Visa / Mastercard', Icon: CreditCard },
] as const

export function CartDrawer({ localities, onClose, onRequireAuth }: Props) {
  const { user } = useAuth()
  const cart = useCart()
  const [step, setStep] = useState<Step>('cart')
  const [localityId, setLocalityId] = useState('')
  const [address, setAddress] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [unavailableMsg, setUnavailableMsg] = useState<string | null>(null)
  const [busyMethod, setBusyMethod] = useState<PaymentMethod | null>(null)
  const [createdOrder, setCreatedOrder] = useState<ShopOrder | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const locality = useMemo(() => localities.find((l) => l.id === localityId), [localities, localityId])
  const deliveryFee = locality ? Number(locality.delivery_fee) : 0
  const total = cart.subtotal + deliveryFee
  const waveFee = computeWaveFee(total)
  const waveTotal = computeWaveTotal(total)
  const customerPhone = user ? (user.phone ?? toE164(phone, 'CI')) : null
  const chatUrl = buildChatWhatsAppUrl()

  function proceedToPayment() {
    if (!user) {
      onRequireAuth?.()
      return
    }
    if (!locality) return setError('Choisissez votre localité de livraison.')
    if (!customerPhone) return setError('Indiquez un numéro WhatsApp valide (ex. 07 01 02 03 04).')
    if (!address.trim()) return setError('Indiquez votre adresse précise de livraison.')
    setError(null)
    setUnavailableMsg(null)
    setStep('payment')
  }

  async function placeOrder(method: PaymentMethod) {
    if (!user) {
      onRequireAuth?.()
      return
    }
    if (!locality || !customerPhone || !address.trim()) {
      setStep('cart')
      return setError('Veuillez compléter vos informations de livraison.')
    }
    setError(null)
    setUnavailableMsg(null)
    setBusyMethod(method)
    try {
      const fee = method === 'wave' ? waveFee : 0
      const finalAmount = total + fee
      const order = await createShopOrder({
        userId: user.id,
        customerName: `${user.firstName} ${user.lastName}`.trim() || 'Client',
        customerPhone,
        localityName: locality.name,
        address: address.trim(),
        items: cart.lines.map((l) => ({
          variantId: l.variantId,
          productId: l.productId,
          name: l.name,
          label: l.label,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
        })),
        subtotal: cart.subtotal,
        deliveryFee,
        paymentMethod: method,
        paymentFee: fee,
        totalAmount: finalAmount,
      })
      setCreatedOrder(order)
      cart.clear()
      setStep('done')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible d’enregistrer la commande. Réessayez.')
    } finally {
      setBusyMethod(null)
    }
  }

  const orderWhatsAppUrl = createdOrder
    ? buildOrderWhatsAppUrl({
        reference: createdOrder.reference,
        customerName: createdOrder.customer_name,
        customerPhone: createdOrder.customer_phone,
        locality: createdOrder.locality_name,
        address: createdOrder.address,
        lines: createdOrder.items.map((l) => ({
          name: l.name,
          label: l.label,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
        })),
        subtotal: createdOrder.subtotal,
        deliveryFee: createdOrder.delivery_fee,
        paymentMethod: createdOrder.payment_method,
        paymentFee: createdOrder.payment_fee,
        total: createdOrder.total_amount,
      })
    : ''

  const wavePayUrl = createdOrder?.payment_method === 'wave'
    ? buildWavePayUrl(createdOrder.total_amount)
    : ''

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
          <div className="flex items-center gap-2">
            {step === 'payment' && (
              <button
                type="button"
                onClick={() => { setStep('cart'); setError(null); setUnavailableMsg(null) }}
                aria-label="Retour au panier"
                className="rounded-full p-1.5 text-muted transition hover:bg-line/60 hover:text-ink"
              >
                <ArrowLeft className="h-4.5 w-4.5" />
              </button>
            )}
            <h2 id="cart-title" className="font-display text-xl font-bold">
              {step === 'cart' ? 'Votre panier' : step === 'payment' ? 'Mode de paiement' : 'Commande enregistrée'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le panier"
            className="rounded-full p-2 text-muted transition hover:bg-line/60"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* ÉTAPE 3 : Confirmation de commande */}
        {step === 'done' && createdOrder && (
          <div className="flex flex-1 flex-col overflow-y-auto px-5 py-6">
            <div className="rounded-2xl border border-leaf/20 bg-white p-5 text-center shadow-xs">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-leaf-soft text-leaf">
                <CheckCircle2 className="h-6 w-6" />
              </span>
              <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-muted">Référence</p>
              <p className="font-display text-2xl font-bold tracking-wide text-leaf">{createdOrder.reference}</p>
              <p className="mt-2 inline-flex rounded-full bg-sun-soft px-3 py-1 text-xs font-semibold text-ink">
                En attente de vérification
              </p>
              <p className="mt-3 text-sm text-muted">
                {createdOrder.payment_method === 'wave'
                  ? 'Cliquez ci-dessous pour effectuer votre paiement Wave. Dès réception, l’administrateur confirmera votre commande.'
                  : 'Votre commande est enregistrée. Vous réglerez le montant indiqué directement à la livraison.'}
              </p>
            </div>

            <dl className="mt-4 space-y-1.5 rounded-2xl border border-line bg-white p-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Sous-total</dt>
                <dd>{fcfa(createdOrder.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Livraison ({createdOrder.locality_name})</dt>
                <dd>{fcfa(createdOrder.delivery_fee)}</dd>
              </div>
              {createdOrder.payment_fee > 0 && (
                <div className="flex justify-between">
                  <dt className="text-muted">Frais Wave (1 %)</dt>
                  <dd>{fcfa(createdOrder.payment_fee)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-line pt-2 text-base font-bold">
                <dt>{createdOrder.payment_method === 'wave' ? 'Total à payer (Wave)' : 'Total à la livraison'}</dt>
                <dd className="text-leaf">{fcfa(createdOrder.total_amount)}</dd>
              </div>
            </dl>

            <div className="mt-5 space-y-2.5">
              {createdOrder.payment_method === 'wave' && wavePayUrl && (
                <a
                  href={wavePayUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-leaf py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-leaf/90"
                >
                  Ouvrir Wave · {fcfa(createdOrder.total_amount)}
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}

              {orderWhatsAppUrl && (
                <a
                  href={orderWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold transition ${
                    createdOrder.payment_method === 'wave'
                      ? 'border border-line bg-white text-leaf hover:border-leaf'
                      : 'bg-leaf text-white shadow-sm hover:bg-leaf/90'
                  }`}
                >
                  <MessageCircle className="h-4 w-4" />
                  Envoyer ma commande sur WhatsApp
                </a>
              )}

              <a
                href="#/commandes"
                onClick={onClose}
                className="flex w-full items-center justify-center rounded-xl border border-line bg-white py-2.5 text-sm font-medium text-ink transition hover:border-leaf"
              >
                Suivre mes commandes
              </a>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2 text-sm text-muted transition hover:text-ink"
              >
                Continuer mes achats
              </button>
            </div>
          </div>
        )}

        {/* ÉTAPE 2 : Choix du mode de paiement */}
        {step === 'payment' && (
          <div className="flex flex-1 flex-col overflow-y-auto px-5 py-5">
            <div className="rounded-2xl border border-line bg-white p-4 text-sm shadow-xs">
              <div className="flex justify-between"><span className="text-muted">Sous-total</span><span>{fcfa(cart.subtotal)}</span></div>
              <div className="mt-1 flex justify-between"><span className="text-muted">Livraison ({locality?.name})</span><span>{fcfa(deliveryFee)}</span></div>
              <div className="mt-2 flex justify-between border-t border-line pt-2 text-base font-bold">
                <span>Total commande</span>
                <span>{fcfa(total)}</span>
              </div>
            </div>

            {error && (
              <p role="alert" className="mt-4 rounded-xl border border-alert/20 bg-alert/10 px-3.5 py-2.5 text-sm text-alert">
                {error}
              </p>
            )}
            {unavailableMsg && (
              <p role="status" className="mt-4 rounded-xl border border-sun/40 bg-sun-soft px-3.5 py-2.5 text-sm text-ink">
                {unavailableMsg}
              </p>
            )}

            {/* Option 1 : Payer à la livraison */}
            <div className="mt-5">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Option 1 · À la réception</p>
              <button
                type="button"
                disabled={busyMethod !== null}
                onClick={() => placeOrder('cod')}
                className="flex w-full items-center gap-3.5 rounded-2xl border border-line bg-white p-4 text-left shadow-xs transition hover:border-leaf disabled:opacity-60"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-leaf-soft text-leaf">
                  <Truck className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-base font-bold text-ink">Payer à la livraison</span>
                  <span className="block text-xs text-muted">Réglez {fcfa(total)} à la réception (sans frais).</span>
                </span>
                <span className="shrink-0 text-sm font-semibold text-leaf">
                  {busyMethod === 'cod' ? 'En cours…' : 'Choisir'}
                </span>
              </button>
            </div>

            {/* Option 2 : Payer en ligne */}
            <div className="mt-5">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Option 2 · Payer en ligne</p>

              {/* Wave Business (+1 %) */}
              <div className="overflow-hidden rounded-2xl border-2 border-leaf/35 bg-white shadow-xs">
                <div className="flex items-start justify-between gap-3 p-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1DC0F1]/15 font-display text-lg font-bold text-[#007AA8]">
                      W
                    </span>
                    <div>
                      <p className="font-display text-base font-bold text-ink">Wave</p>
                      <p className="text-xs text-muted">Redirection directe vers Wave Business (+1 % de frais)</p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-leaf-soft px-2.5 py-0.5 text-[11px] font-semibold text-leaf">
                    Disponible
                  </span>
                </div>

                <div className="border-t border-line/70 bg-leaf-soft/35 px-4 py-3 text-xs">
                  <div className="flex justify-between text-muted">
                    <span>Montant commande</span>
                    <span>{fcfa(total)}</span>
                  </div>
                  <div className="mt-1 flex justify-between text-muted">
                    <span>Frais Wave (1 %)</span>
                    <span>+ {fcfa(waveFee)}</span>
                  </div>
                  <div className="mt-1.5 flex justify-between border-t border-line/70 pt-1.5 text-sm font-bold text-ink">
                    <span>Total à payer</span>
                    <span className="text-leaf">{fcfa(waveTotal)}</span>
                  </div>
                </div>

                <div className="p-3 pt-2.5">
                  <button
                    type="button"
                    disabled={busyMethod !== null}
                    onClick={() => placeOrder('wave')}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-leaf py-3 text-sm font-semibold text-white transition hover:bg-leaf/90 disabled:opacity-60"
                  >
                    {busyMethod === 'wave' ? 'Préparation du lien Wave…' : `Payer avec Wave · ${fcfa(waveTotal)}`}
                  </button>
                </div>
              </div>

              {/* Autres moyens (bientôt disponibles) */}
              <div className="mt-3 grid grid-cols-1 gap-2">
                {UNAVAILABLE_PROVIDERS.map(({ id, name, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() =>
                      setUnavailableMsg(
                        `Le paiement par ${name} n’est pas encore disponible. Choisissez Wave ou le paiement à la livraison.`,
                      )
                    }
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-line bg-white/85 px-3.5 py-3 text-left transition hover:border-line hover:bg-white"
                  >
                    <span className="flex items-center gap-2.5 text-sm font-medium text-ink">
                      <Icon className="h-4 w-4 text-muted" />
                      {name}
                    </span>
                    <span className="rounded-full bg-line/70 px-2.5 py-0.5 text-[11px] font-medium text-muted">
                      Bientôt
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ÉTAPE 1 : Contenu du panier */}
        {step === 'cart' && (
          cart.lines.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
              <p className="font-display text-lg font-semibold">Votre panier est vide</p>
              <p className="text-sm text-muted">Choisissez un article dans le catalogue pour commencer.</p>
              <button type="button" onClick={onClose} className="mt-2 rounded-xl bg-leaf px-5 py-2.5 text-sm font-semibold text-white">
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
                  <select value={localityId} onChange={(e) => setLocalityId(e.target.value)} className="w-full rounded-xl border border-line bg-white px-3 py-2.5">
                    <option value="">Choisir…</option>
                    {localities.map((l) => (
                      <option key={l.id} value={l.id}>{l.name} ({fcfa(Number(l.delivery_fee))})</option>
                    ))}
                  </select>
                </label>
                {user && !user.phone && (
                  <label className="block text-sm">
                    <span className="mb-1 block font-medium">Votre numéro WhatsApp</span>
                    <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07 01 02 03 04" autoComplete="tel" className="w-full rounded-xl border border-line bg-white px-3 py-2.5" />
                  </label>
                )}
                {user && (
                  <label className="block text-sm">
                    <span className="mb-1 block font-medium">Adresse précise</span>
                    <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Quartier, rue, repère" autoComplete="street-address" className="w-full rounded-xl border border-line bg-white px-3 py-2.5" />
                  </label>
                )}

                <dl className="space-y-1 text-sm">
                  <div className="flex justify-between"><dt className="text-muted">Sous-total</dt><dd>{fcfa(cart.subtotal)}</dd></div>
                  <div className="flex justify-between"><dt className="text-muted">Livraison</dt><dd>{locality ? fcfa(deliveryFee) : 'selon la localité'}</dd></div>
                  <div className="flex justify-between border-t border-line pt-2 text-base font-bold"><dt>Total</dt><dd>{fcfa(total)}</dd></div>
                </dl>

                {error && <p role="alert" className="rounded-xl bg-alert/10 px-3 py-2 text-sm text-alert">{error}</p>}

                <button
                  type="button"
                  onClick={proceedToPayment}
                  className="flex w-full items-center justify-center rounded-xl bg-leaf py-3 text-sm font-semibold text-white transition hover:bg-leaf/90"
                >
                  {user ? 'Commander' : 'Créer un compte / Se connecter pour commander'}
                </button>
                {chatUrl && (
                  <a
                    href={chatUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-white py-2.5 text-sm font-medium text-leaf transition hover:border-leaf"
                  >
                    <MessageCircle className="h-4 w-4" /> Discuter sur WhatsApp
                  </a>
                )}
              </div>
            </>
          )
        )}
      </aside>
    </div>
  )
}
