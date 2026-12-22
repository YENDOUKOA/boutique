import { useCallback, useEffect, useState } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  LogOut,
  Mail,
  Package,
  Phone,
  RefreshCw,
  Shield,
  ShoppingBag,
  Store,
  Truck,
} from 'lucide-react'
import { initialsOf, useAuth } from './AuthContext'
import { AuthPage } from './AuthPage'
import { useCart } from '../cart/CartContext'
import { useIsAdmin } from '../../admin/useIsAdmin'
import { fcfa } from '../../lib/format'
import { DELIVERY_STEPS, deliveryLabelOf, listMyOrders, type DeliveryStatus, type ShopOrder } from '../../lib/orders'
import { buildWavePayUrl } from '../../lib/wave'

interface Props {
  onOpenCart: () => void
}

const formatCiPhone = (phone: string) =>
  phone.replace(/^\+225(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/, '+225 $1 $2 $3 $4 $5')

const stepIndexOf = (status: DeliveryStatus | undefined) => {
  if (!status || status === 'none') return -1
  return DELIVERY_STEPS.findIndex((s) => s.id === status)
}

export function AccountPage({ onOpenCart }: Props) {
  const { user, loading, signOut } = useAuth()
  const { isAdmin } = useIsAdmin()
  const cart = useCart()
  const [orders, setOrders] = useState<ShopOrder[]>([])
  const [ordersLoading, setOrdersLoading] = useState(false)

  useEffect(() => {
    document.title = 'Mon compte · Boutique CI'
    return () => { document.title = 'Boutique CI' }
  }, [])

  const loadOrders = useCallback(() => {
    if (!user) return
    setOrdersLoading(true)
    listMyOrders()
      .then(setOrders)
      .catch(() => setOrders([]))
      .finally(() => setOrdersLoading(false))
  }, [user])

  useEffect(() => { loadOrders() }, [loadOrders])

  // Rafraîchit automatiquement l'état des commandes quand le client revient sur l'onglet.
  useEffect(() => {
    if (!user) return
    const onFocus = () => loadOrders()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [user, loadOrders])

  if (loading) {
    return (
      <div className="bg-client flex min-h-screen items-center justify-center p-6">
        <p className="text-muted">Chargement de votre compte…</p>
      </div>
    )
  }

  if (!user) {
    return (
      <AuthPage
        initialMode="signin"
        onSuccess={() => { window.location.hash = '#/compte' }}
      />
    )
  }

  const displayName = `${user.firstName} ${user.lastName}`.trim() || 'Client'

  return (
    <div className="bg-client min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line/80 bg-cream/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4">
          <a href="#/" className="inline-flex items-center gap-2 font-display text-lg font-bold text-leaf">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-leaf text-white">
              <ShoppingBag className="h-4 w-4" />
            </span>
            Boutique CI
          </a>
          <a href="#/" className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3.5 py-2 text-sm font-medium transition hover:border-leaf">
            <ArrowLeft className="h-4 w-4" /> Boutique
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:py-10">
        {/* Bandeau de profil client */}
        <section className="bg-account-hero overflow-hidden rounded-3xl p-6 text-white shadow-lg sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-sun font-display text-2xl font-bold text-ink shadow-sm">
                {initialsOf(user)}
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-sun">Espace client</p>
                <h1 className="font-display text-2xl font-bold sm:text-3xl">{displayName}</h1>
                <p className="mt-0.5 text-sm text-white/80">
                  {user.phone ? formatCiPhone(user.phone) : user.email}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={async () => { await signOut(); window.location.hash = '#/' }}
              className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20 sm:self-center"
            >
              <LogOut className="h-4 w-4" /> Se déconnecter
            </button>
          </div>
        </section>

        {/* Historique et suivi détaillé des commandes (en premier pour une visibilité immédiate) */}
        <section className="mt-6 rounded-2xl border border-line/80 bg-white/95 p-5 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold">Mes commandes</h2>
              <p className="mt-0.5 text-sm text-muted">
                Suivez la validation de votre paiement et l’avancement de votre livraison.
              </p>
            </div>
            <button
              type="button"
              onClick={loadOrders}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-leaf"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${ordersLoading ? 'animate-spin' : ''}`} />
              Actualiser
            </button>
          </div>

          {ordersLoading && orders.length === 0 && <p className="mt-4 text-sm text-muted">Chargement…</p>}
          {!ordersLoading && orders.length === 0 && (
            <div className="mt-4 rounded-xl border border-dashed border-line bg-paper/70 p-6 text-center">
              <p className="text-sm text-muted">Vous n’avez pas encore passé de commande.</p>
              <a
                href="#/"
                className="mt-3 inline-flex items-center gap-2 rounded-xl bg-leaf px-4 py-2 text-xs font-semibold text-white"
              >
                <Store className="h-4 w-4" /> Découvrir la boutique
              </a>
            </div>
          )}

          {orders.length > 0 && (
            <ul className="mt-4 space-y-4">
              {orders.map((o) => {
                const badge =
                  o.payment_status === 'confirmed'
                    ? { label: 'Paiement confirmé', cls: 'bg-leaf-soft text-leaf' }
                    : o.payment_status === 'rejected'
                      ? { label: 'Paiement rejeté', cls: 'bg-alert/10 text-alert' }
                      : { label: 'Paiement en attente', cls: 'bg-sun-soft text-ink' }
                const activeStep = stepIndexOf(o.delivery_status)

                return (
                  <li key={o.id} className="overflow-hidden rounded-2xl border border-line/90 bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 bg-paper/70 px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display font-bold text-ink">{o.reference}</span>
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}>
                          {badge.label}
                        </span>
                        <span className="text-xs text-muted">
                          {o.payment_method === 'wave' ? 'Wave (+1 %)' : 'À la livraison'}
                        </span>
                      </div>
                      <span className="font-display font-bold text-leaf">{fcfa(o.total_amount)}</span>
                    </div>

                    <div className="space-y-3 p-4 text-sm">
                      <p className="text-xs text-muted">
                        {new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(o.created_at))}
                        {' · '}
                        {o.locality_name} — {o.address}
                      </p>

                      {/* Articles commandés */}
                      <ul className="space-y-1 rounded-xl bg-paper/70 px-3 py-2 text-xs">
                        {o.items.map((item, idx) => (
                          <li key={`${item.variantId}-${idx}`} className="flex justify-between gap-2">
                            <span>{item.quantity} × {item.name} <span className="text-muted">({item.label})</span></span>
                            <span className="shrink-0 font-medium">{fcfa(item.unitPrice * item.quantity)}</span>
                          </li>
                        ))}
                      </ul>

                      {/* Suivi visuel de livraison (3 étapes) */}
                      {o.payment_status === 'confirmed' && (
                        <div className="pt-1">
                          <p className="mb-2 text-xs font-semibold text-leaf">
                            État : {deliveryLabelOf(o.delivery_status ?? 'preparing')}
                          </p>
                          <ol className="grid grid-cols-3 gap-2">
                            {DELIVERY_STEPS.map((step, i) => {
                              const done = activeStep >= i
                              const current = activeStep === i
                              return (
                                <li
                                  key={step.id}
                                  className={`flex flex-col items-center rounded-xl border px-2 py-2.5 text-center text-[11px] font-semibold transition ${
                                    current
                                      ? 'border-leaf bg-leaf text-white shadow-xs'
                                      : done
                                        ? 'border-leaf/30 bg-leaf-soft text-leaf'
                                        : 'border-line bg-paper/60 text-muted'
                                  }`}
                                >
                                  {step.id === 'preparing' && <Package className="mb-1 h-4 w-4" />}
                                  {step.id === 'in_transit' && <Truck className="mb-1 h-4 w-4" />}
                                  {step.id === 'delivered' && <CheckCircle2 className="mb-1 h-4 w-4" />}
                                  <span className="leading-tight">{step.short}</span>
                                </li>
                              )
                            })}
                          </ol>
                        </div>
                      )}

                      {o.payment_method === 'wave' && o.payment_status === 'pending' && (
                        <a
                          href={buildWavePayUrl(o.total_amount)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-leaf px-4 py-2 text-xs font-semibold text-white transition hover:bg-leaf/90"
                        >
                          Ouvrir Wave pour payer ({fcfa(o.total_amount)}) <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          {/* Coordonnées */}
          <section className="rounded-2xl border border-line/80 bg-white/95 p-6 shadow-xs">
            <h2 className="font-display text-lg font-bold">Mes coordonnées</h2>
            <p className="mt-1 text-sm text-muted">Informations liées à votre connexion sécurisée par code unique.</p>
            <dl className="mt-4 space-y-3 text-sm">
              {user.phone && (
                <div className="flex items-center gap-3 rounded-xl bg-leaf-soft/50 px-3.5 py-2.5">
                  <Phone className="h-4 w-4 text-leaf" />
                  <div>
                    <dt className="text-xs text-muted">Téléphone</dt>
                    <dd className="font-medium">{formatCiPhone(user.phone)}</dd>
                  </div>
                </div>
              )}
              {user.email && (
                <div className="flex items-center gap-3 rounded-xl bg-leaf-soft/50 px-3.5 py-2.5">
                  <Mail className="h-4 w-4 text-leaf" />
                  <div className="min-w-0">
                    <dt className="text-xs text-muted">E-mail</dt>
                    <dd className="truncate font-medium">{user.email}</dd>
                  </div>
                </div>
              )}
            </dl>
          </section>

          {/* Panier actuel */}
          <section className="flex flex-col rounded-2xl border border-line/80 bg-white/95 p-6 shadow-xs">
            <h2 className="font-display text-lg font-bold">Mon panier</h2>
            <p className="mt-1 text-sm text-muted">
              {cart.count > 0
                ? `${cart.count} article${cart.count > 1 ? 's' : ''} prêt${cart.count > 1 ? 's' : ''} à être commandé${cart.count > 1 ? 's' : ''}.`
                : 'Votre panier est vide pour le moment.'}
            </p>
            <p className="mt-4 font-display text-2xl font-bold text-leaf">
              {fcfa(cart.subtotal)}
            </p>
            <div className="mt-auto flex flex-wrap gap-2.5 pt-5">
              <button
                type="button"
                onClick={onOpenCart}
                className="inline-flex items-center gap-2 rounded-xl bg-leaf px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-leaf/90"
              >
                <ShoppingBag className="h-4 w-4" /> Ouvrir le panier
              </button>
              <a
                href="#/"
                className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-medium transition hover:border-leaf"
              >
                <Store className="h-4 w-4" /> Continuer mes achats
              </a>
            </div>
          </section>
        </div>

        {isAdmin && (
          <section className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-leaf/25 bg-leaf-soft/75 p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-leaf text-white">
                <Shield className="h-5 w-5" />
              </span>
              <div>
                <p className="font-display font-bold text-leaf">Accès administrateur actif</p>
                <p className="text-sm text-muted">Gérez le catalogue, le stock, les paiements et les livraisons.</p>
              </div>
            </div>
            <a href="#/admin/produits" className="rounded-xl bg-leaf px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-leaf/90">
              Ouvrir l’administration
            </a>
          </section>
        )}
      </main>
    </div>
  )
}
