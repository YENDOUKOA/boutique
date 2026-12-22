import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, MessageCircle, Package, RefreshCw, Truck, X } from 'lucide-react'
import { useAuth } from '../features/auth/AuthContext'
import {
  confirmOrderPayment,
  DELIVERY_STEPS,
  listAllOrders,
  rejectOrderPayment,
  updateDeliveryStatus,
  type DeliveryStatus,
  type ShopOrder,
} from '../lib/orders'
import { fcfa } from '../lib/format'
import { btnGhost, errorBox, input, panel } from './ui'

type Filter = 'all' | 'pending' | 'wave' | 'cod' | 'confirmed' | 'rejected'

const STATUS_BADGE = {
  pending: { label: 'En attente', className: 'bg-sun-soft text-ink' },
  confirmed: { label: 'Confirmé', className: 'bg-leaf-soft text-leaf' },
  rejected: { label: 'Rejeté', className: 'bg-alert/10 text-alert' },
} as const

const formatDate = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso))

export function OrdersPage() {
  const { user } = useAuth()
  const [orders, setOrders] = useState<ShopOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setOrders(await listAllOrders())
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur de chargement des paiements.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const stats = useMemo(() => {
    const pending = orders.filter((o) => o.payment_status === 'pending').length
    const confirmed = orders.filter((o) => o.payment_status === 'confirmed')
    const rejected = orders.filter((o) => o.payment_status === 'rejected').length
    const revenue = confirmed.reduce((sum, o) => sum + o.total_amount, 0)
    return { pending, confirmed: confirmed.length, rejected, revenue }
  }, [orders])

  const shown = useMemo(() => {
    return orders.filter((o) => {
      if (filter === 'pending' || filter === 'confirmed' || filter === 'rejected') return o.payment_status === filter
      if (filter === 'wave' || filter === 'cod') return o.payment_method === filter
      return true
    })
  }, [orders, filter])

  async function handleConfirm(order: ShopOrder) {
    if (!window.confirm(
      `Confirmer le paiement de la commande ${order.reference} (${fcfa(order.total_amount)}) ?\nLe stock des articles sera automatiquement déduit.`,
    )) return
    setBusyId(order.id)
    setError(null)
    setNotice(null)
    try {
      const updated = await confirmOrderPayment({
        orderId: order.id,
        adminNote: notes[order.id] ?? order.admin_note ?? undefined,
      })
      setOrders((cur) => cur.map((o) => (o.id === updated.id ? updated : o)))
      setNotice(`Paiement confirmé pour ${order.reference} : stock déduit et livraison passée en « Préparation ».`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible de confirmer ce paiement.')
    } finally {
      setBusyId(null)
    }
  }

  async function handleReject(order: ShopOrder) {
    if (!user) return
    if (!window.confirm(`Rejeter le paiement pour la commande ${order.reference} (${fcfa(order.total_amount)}) ?`)) {
      return
    }
    setBusyId(order.id)
    setError(null)
    setNotice(null)
    try {
      const updated = await rejectOrderPayment({
        orderId: order.id,
        adminId: user.id,
        adminNote: notes[order.id] ?? order.admin_note ?? undefined,
      })
      setOrders((cur) => cur.map((o) => (o.id === updated.id ? updated : o)))
      setNotice(`Paiement rejeté pour ${order.reference}.`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Mise à jour impossible.')
    } finally {
      setBusyId(null)
    }
  }

  async function handleDelivery(order: ShopOrder, status: Exclude<DeliveryStatus, 'none'>) {
    setBusyId(order.id)
    setError(null)
    setNotice(null)
    try {
      const updated = await updateDeliveryStatus({ orderId: order.id, deliveryStatus: status })
      setOrders((cur) => cur.map((o) => (o.id === updated.id ? updated : o)))
      const stepLabel = DELIVERY_STEPS.find((s) => s.id === status)?.label ?? status
      setNotice(`Commande ${order.reference} : « ${stepLabel} ».`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible de changer le statut de livraison.')
    } finally {
      setBusyId(null)
    }
  }

  const FILTERS: { id: Filter; label: string }[] = [
    { id: 'all', label: `Tout (${orders.length})` },
    { id: 'pending', label: `En attente (${stats.pending})` },
    { id: 'wave', label: 'Wave' },
    { id: 'cod', label: 'Livraison' },
    { id: 'confirmed', label: 'Confirmés' },
    { id: 'rejected', label: 'Rejetés' },
  ]

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Paiements & Commandes</h1>
          <p className="text-sm text-muted">
            Vérifiez le montant reçu dans Wave Business avant de confirmer : le stock est alors déduit automatiquement.
          </p>
        </div>
        <button type="button" onClick={load} className={`${btnGhost} inline-flex items-center gap-2`}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Actualiser
        </button>
      </div>

      {/* Indicateurs */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className={`${panel} px-4 py-3`}>
          <p className="text-xs font-medium text-muted">En attente</p>
          <p className={`mt-0.5 font-display text-2xl font-bold ${stats.pending > 0 ? 'text-sun' : 'text-ink'}`}>
            {stats.pending}
          </p>
        </div>
        <div className={`${panel} px-4 py-3`}>
          <p className="text-xs font-medium text-muted">Confirmés</p>
          <p className="mt-0.5 font-display text-2xl font-bold text-leaf">{stats.confirmed}</p>
        </div>
        <div className={`${panel} px-4 py-3`}>
          <p className="text-xs font-medium text-muted">Rejetés</p>
          <p className={`mt-0.5 font-display text-2xl font-bold ${stats.rejected > 0 ? 'text-alert' : 'text-ink'}`}>
            {stats.rejected}
          </p>
        </div>
        <div className={`${panel} px-4 py-3`}>
          <p className="text-xs font-medium text-muted">Total confirmé</p>
          <p className="mt-0.5 font-display text-xl font-bold text-leaf">{fcfa(stats.revenue)}</p>
        </div>
      </div>

      {/* Filtres */}
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filtrer les commandes">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
              filter === f.id
                ? 'border-leaf bg-leaf text-white'
                : 'border-line bg-white text-ink hover:border-leaf'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {notice && (
        <p role="status" className="mb-4 rounded-xl border border-leaf/25 bg-leaf-soft px-3.5 py-2.5 text-sm font-medium text-leaf">
          {notice}
        </p>
      )}
      {error && <p role="alert" className={`${errorBox} mb-4`}>{error}</p>}
      {loading && <p className="text-muted">Chargement des paiements…</p>}
      {!loading && !error && shown.length === 0 && (
        <p className="rounded-2xl border border-dashed border-line bg-white/90 p-8 text-center text-muted">
          Aucune commande à afficher pour ce filtre.
        </p>
      )}

      <div className="space-y-4">
        {shown.map((o) => {
          const badge = STATUS_BADGE[o.payment_status]
          const cleanPhone = o.customer_phone.replace(/\D/g, '')
          const contactUrl = cleanPhone ? `https://wa.me/${cleanPhone}` : ''
          const currentDelivery: DeliveryStatus = o.delivery_status ?? 'none'
          return (
            <article key={o.id} className={`${panel} overflow-hidden`}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 bg-leaf-soft/30 px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-base font-bold text-ink">{o.reference}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}>
                    {badge.label}
                  </span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    o.payment_method === 'wave'
                      ? 'bg-[#1DC0F1]/15 text-[#007AA8]'
                      : 'bg-line/80 text-ink'
                  }`}>
                    {o.payment_method === 'wave' ? 'Wave (+1 %)' : 'À la livraison'}
                  </span>
                  {o.stock_deducted && (
                    <span className="rounded-full border border-leaf/25 bg-white px-2 py-0.5 text-[11px] font-medium text-leaf">
                      Stock déduit
                    </span>
                  )}
                </div>
                <span className="text-xs text-muted">{formatDate(o.created_at)}</span>
              </div>

              <div className="grid gap-4 p-4 lg:grid-cols-[1.2fr_1fr]">
                <div className="space-y-2.5 text-sm">
                  <div>
                    <p className="font-semibold text-ink">{o.customer_name}</p>
                    <p className="text-muted">
                      {o.customer_phone}
                      {contactUrl && (
                        <>
                          {' · '}
                          <a
                            href={contactUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-leaf underline underline-offset-2"
                          >
                            <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                          </a>
                        </>
                      )}
                    </p>
                    <p className="text-muted">{o.locality_name} — {o.address}</p>
                  </div>

                  <ul className="space-y-1 rounded-xl bg-paper/80 p-3 text-xs sm:text-sm">
                    {o.items.map((item, idx) => (
                      <li key={`${item.variantId}-${idx}`} className="flex justify-between gap-2">
                        <span>{item.quantity} × {item.name} <span className="text-muted">({item.label})</span></span>
                        <span className="shrink-0 font-medium">{fcfa(item.unitPrice * item.quantity)}</span>
                      </li>
                    ))}
                  </ul>

                  {/* Suivi de livraison géré par l'administrateur */}
                  {o.payment_status === 'confirmed' && (
                    <div className="rounded-xl border border-line/90 bg-white p-3">
                      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
                        <Truck className="h-3.5 w-3.5 text-leaf" />
                        État de la livraison
                      </p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {DELIVERY_STEPS.map((step) => {
                          const active = currentDelivery === step.id
                          return (
                            <button
                              key={step.id}
                              type="button"
                              disabled={busyId === o.id}
                              aria-pressed={active}
                              onClick={() => handleDelivery(o, step.id)}
                              className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                                active
                                  ? 'border-leaf bg-leaf text-white shadow-xs'
                                  : 'border-line bg-white text-ink hover:border-leaf'
                              }`}
                            >
                              {step.id === 'preparing' && <Package className="h-3.5 w-3.5 shrink-0" />}
                              {step.id === 'in_transit' && <Truck className="h-3.5 w-3.5 shrink-0" />}
                              {step.id === 'delivered' && <Check className="h-3.5 w-3.5 shrink-0" />}
                              <span className="truncate">{step.short}</span>
                            </button>
                          )
                        })}
                      </div>
                      {o.delivery_updated_at && (
                        <p className="mt-2 text-right text-[11px] text-muted">
                          Livraison mise à jour le {formatDate(o.delivery_updated_at)}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-col justify-between gap-3">
                  <dl className="space-y-1 rounded-xl border border-line/80 bg-white p-3 text-sm">
                    <div className="flex justify-between"><dt className="text-muted">Sous-total</dt><dd>{fcfa(o.subtotal)}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted">Livraison</dt><dd>{fcfa(o.delivery_fee)}</dd></div>
                    {o.payment_fee > 0 && (
                      <div className="flex justify-between"><dt className="text-muted">Frais Wave (1 %)</dt><dd>{fcfa(o.payment_fee)}</dd></div>
                    )}
                    <div className="flex justify-between border-t border-line pt-1.5 font-bold">
                      <dt>Total</dt>
                      <dd className="text-leaf">{fcfa(o.total_amount)}</dd>
                    </div>
                  </dl>

                  <div className="space-y-2">
                    <input
                      value={notes[o.id] ?? o.admin_note ?? ''}
                      onChange={(e) => setNotes((n) => ({ ...n, [o.id]: e.target.value }))}
                      placeholder="Note interne (ex. ID transaction Wave, motif de rejet…)"
                      aria-label={`Note pour la commande ${o.reference}`}
                      className={input}
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busyId === o.id || o.payment_status === 'confirmed'}
                        onClick={() => handleConfirm(o)}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-leaf px-3 py-2 text-sm font-semibold text-white transition hover:bg-leaf/90 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <Check className="h-4 w-4" /> Confirmer
                      </button>
                      <button
                        type="button"
                        disabled={busyId === o.id || o.payment_status === 'rejected' || o.stock_deducted}
                        onClick={() => handleReject(o)}
                        title={o.stock_deducted ? 'Le stock a déjà été déduit pour cette commande.' : undefined}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-alert/35 bg-white px-3 py-2 text-sm font-semibold text-alert transition hover:bg-alert/10 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <X className="h-4 w-4" /> Rejeter
                      </button>
                    </div>
                    {o.reviewed_at && (
                      <p className="text-right text-[11px] text-muted">
                        Paiement mis à jour le {formatDate(o.reviewed_at)}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
