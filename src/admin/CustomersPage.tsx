import { useCallback, useEffect, useMemo, useState } from 'react'
import { Mail, MessageCircle, Phone, RefreshCw, Search, ShoppingBag } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { listAllOrders } from '../lib/orders'
import { fcfa } from '../lib/format'
import { btnGhost, errorBox, input, panel } from './ui'

interface AdminCustomer {
  id: string
  full_name: string
  phone: string | null
  email: string | null
  created_at: string
  orders_count: number
  total_spent: number
  last_order_at: string | null
}

const formatCiPhone = (phone: string) =>
  phone.replace(/^\+225(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/, '+225 $1 $2 $3 $4 $5')

const formatDate = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(new Date(iso))

const initialsOfName = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] ?? '')
    .join('')
    .toUpperCase() || 'C'

export function CustomersPage() {
  const [customers, setCustomers] = useState<AdminCustomer[]>([])
  const [source, setSource] = useState<'rpc' | 'orders'>('rpc')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { data, error: rpcError } = await supabase.rpc('list_admin_customers')
      if (!rpcError && Array.isArray(data)) {
        setCustomers(
          data.map((r: Record<string, unknown>) => ({
            id: String(r.id),
            full_name: String(r.full_name ?? 'Client'),
            phone: r.phone ? String(r.phone) : null,
            email: r.email ? String(r.email) : null,
            created_at: String(r.created_at),
            orders_count: Number(r.orders_count ?? 0),
            total_spent: Number(r.total_spent ?? 0),
            last_order_at: r.last_order_at ? String(r.last_order_at) : null,
          })),
        )
        setSource('rpc')
        return
      }

      // Repli si supabase/customers_setup.sql n'a pas encore été exécuté :
      // regroupe les clients à partir des commandes existantes.
      const orders = await listAllOrders()
      const map = new Map<string, AdminCustomer>()
      for (const o of orders) {
        const prev = map.get(o.user_id)
        const spent = o.payment_status !== 'rejected' ? o.total_amount : 0
        if (!prev) {
          map.set(o.user_id, {
            id: o.user_id,
            full_name: o.customer_name || 'Client',
            phone: o.customer_phone || null,
            email: null,
            created_at: o.created_at,
            orders_count: 1,
            total_spent: spent,
            last_order_at: o.created_at,
          })
        } else {
          prev.orders_count += 1
          prev.total_spent += spent
          if (o.created_at < prev.created_at) prev.created_at = o.created_at
          if (!prev.last_order_at || o.created_at > prev.last_order_at) prev.last_order_at = o.created_at
        }
      }
      setCustomers([...map.values()].sort((a, b) => (b.last_order_at ?? b.created_at).localeCompare(a.last_order_at ?? a.created_at)))
      setSource('orders')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur de chargement des clients.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (!term) return customers
    return customers.filter(
      (c) =>
        c.full_name.toLowerCase().includes(term) ||
        (c.phone ?? '').toLowerCase().includes(term) ||
        (c.email ?? '').toLowerCase().includes(term),
    )
  }, [customers, q])

  const stats = useMemo(() => {
    const withOrders = customers.filter((c) => c.orders_count > 0).length
    const totalOrders = customers.reduce((s, c) => s + c.orders_count, 0)
    const totalSpent = customers.reduce((s, c) => s + c.total_spent, 0)
    return { total: customers.length, withOrders, totalOrders, totalSpent }
  }, [customers])

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold">Clients</h1>
          <p className="text-sm text-muted">
            Consultez les clients inscrits, leurs coordonnées et leur historique de commandes.
          </p>
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Nom, téléphone, e-mail…"
              aria-label="Rechercher un client"
              className={`${input} pl-9`}
            />
          </div>
          <button type="button" onClick={load} className={`${btnGhost} inline-flex items-center gap-1.5 whitespace-nowrap`}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Actualiser</span>
          </button>
        </div>
      </div>

      {source === 'orders' && !loading && (
        <p className="mb-4 rounded-xl border border-sun/40 bg-sun-soft px-4 py-2.5 text-xs text-ink sm:text-sm">
          Affichage des clients ayant déjà commandé. Pour voir aussi tous les comptes inscrits (y compris sans commande), exécutez <code>supabase/customers_setup.sql</code> dans Supabase &gt; SQL Editor.
        </p>
      )}

      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className={`${panel} px-4 py-3`}>
          <p className="text-xs font-medium text-muted">Total clients</p>
          <p className="mt-0.5 font-display text-2xl font-bold text-ink">{stats.total}</p>
        </div>
        <div className={`${panel} px-4 py-3`}>
          <p className="text-xs font-medium text-muted">Avec commande</p>
          <p className="mt-0.5 font-display text-2xl font-bold text-leaf">{stats.withOrders}</p>
        </div>
        <div className={`${panel} px-4 py-3`}>
          <p className="text-xs font-medium text-muted">Commandes passées</p>
          <p className="mt-0.5 font-display text-2xl font-bold text-ink">{stats.totalOrders}</p>
        </div>
        <div className={`${panel} px-4 py-3`}>
          <p className="text-xs font-medium text-muted">Total cumulé</p>
          <p className="mt-0.5 font-display text-xl font-bold text-leaf">{fcfa(stats.totalSpent)}</p>
        </div>
      </div>

      {loading && <p className="text-muted">Chargement des clients…</p>}
      {error && <p role="alert" className={errorBox}>{error}</p>}
      {!loading && !error && shown.length === 0 && (
        <p className="rounded-2xl border border-dashed border-line bg-white/90 p-8 text-center text-muted">
          {customers.length === 0 ? 'Aucun client enregistré pour le moment.' : 'Aucun client ne correspond à cette recherche.'}
        </p>
      )}

      {!loading && !error && shown.length > 0 && (
        <ul className={`${panel} divide-y divide-line overflow-hidden`}>
          {shown.map((c) => {
            const digits = (c.phone ?? '').replace(/\D/g, '')
            const waUrl = digits ? `https://wa.me/${digits}` : ''
            return (
              <li key={c.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-leaf-soft font-display text-sm font-bold text-leaf">
                    {initialsOfName(c.full_name)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">{c.full_name}</p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted sm:text-sm">
                      {c.phone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5 text-leaf" />
                          {formatCiPhone(c.phone)}
                        </span>
                      )}
                      {c.email && (
                        <span className="inline-flex items-center gap-1 truncate">
                          <Mail className="h-3.5 w-3.5 text-muted" />
                          {c.email}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted">
                      Inscrit le {formatDate(c.created_at)}
                      {c.last_order_at ? ` · Dernière commande : ${formatDate(c.last_order_at)}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0 sm:justify-end">
                  <div className="rounded-xl bg-paper px-3 py-1.5 text-right">
                    <p className="inline-flex items-center gap-1 text-xs font-semibold text-ink">
                      <ShoppingBag className="h-3.5 w-3.5 text-leaf" />
                      {c.orders_count} commande{c.orders_count > 1 ? 's' : ''}
                    </p>
                    <p className="text-xs font-bold text-leaf">{fcfa(c.total_spent)}</p>
                  </div>
                  {waUrl && (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold text-leaf transition hover:border-leaf"
                    >
                      <MessageCircle className="h-4 w-4" /> WhatsApp
                    </a>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
