import { useEffect, useState } from 'react'
import { Boxes, CreditCard, ExternalLink, LogOut, Package, ShieldAlert, Truck, Users } from 'lucide-react'
import { initialsOf, useAuth } from '../features/auth/AuthContext'
import { AuthPage } from '../features/auth/AuthPage'
import { useIsAdmin } from './useIsAdmin'
import { ProductsPage } from './ProductsPage'
import { StockPage } from './StockPage'
import { LocalitiesPage } from './LocalitiesPage'
import { OrdersPage } from './OrdersPage'
import { CustomersPage } from './CustomersPage'

const TABS = [
  { id: 'produits', label: 'Produits', Icon: Package },
  { id: 'stock', label: 'Stock', Icon: Boxes },
  { id: 'localites', label: 'Livraison', Icon: Truck },
  { id: 'commandes', label: 'Paiements', Icon: CreditCard },
  { id: 'clients', label: 'Clients', Icon: Users },
] as const

export function AdminApp({ hash }: { hash: string }) {
  const { user, loading: authLoading, signOut } = useAuth()
  const { isAdmin, loading } = useIsAdmin()
  const tab = TABS.find((t) => hash.startsWith(`#/admin/${t.id}`))?.id ?? 'produits'
  const [, bump] = useState(0)

  useEffect(() => {
    document.title = 'Administration · ZOE'
    return () => { document.title = 'ZOE — Tout pour vous' }
  }, [])

  if (authLoading || loading) {
    return (
      <div className="bg-admin flex min-h-screen items-center justify-center p-6">
        <div className="rounded-2xl border border-line bg-white px-8 py-6 text-center shadow-sm">
          <p className="font-display text-lg font-bold text-leaf">Administration</p>
          <p className="mt-1 text-sm text-muted">Vérification de votre accès…</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <AuthPage
        variant="admin"
        initialMode="signin"
        onSuccess={() => { window.location.hash = `#/admin/${tab}` }}
      />
    )
  }

  if (!isAdmin) {
    return (
      <div className="bg-auth flex min-h-screen items-center justify-center p-4">
        <div className="anim-pop-in w-full max-w-md overflow-hidden rounded-3xl border border-white/15 bg-white shadow-2xl">
          <div className="bg-account-hero px-6 py-6 text-center text-white">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sun text-ink shadow-sm">
              <ShieldAlert className="h-6 w-6" />
            </span>
            <h1 className="mt-3 font-display text-2xl font-bold">Espace réservé</h1>
            <p className="mt-1 text-sm text-white/80">
              Ce compte n’a pas les droits d’administration.
            </p>
          </div>
          <div className="p-6 text-center">
            <p className="rounded-xl bg-leaf-soft/60 px-3.5 py-2.5 text-sm text-ink">
              Connecté en tant que <strong>{user.firstName || user.email || user.phone}</strong>
              {user.firstName && user.email ? ` (${user.email})` : ''}
            </p>
            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={signOut}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-semibold transition hover:border-leaf"
              >
                <LogOut className="h-4 w-4" /> Changer de compte
              </button>
              <a
                href="#/"
                className="flex flex-1 items-center justify-center rounded-xl bg-leaf px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-leaf/90"
              >
                Retour à la boutique
              </a>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-admin min-h-screen">
      <header className="sticky top-0 z-30 shadow-xs">
        <div className="bg-admin-bar text-white">
          <div className="mx-auto flex h-15 max-w-6xl items-center justify-between gap-3 px-4">
            <div className="flex items-center gap-2.5">
              <img
                src="/zoe-logo.png"
                alt="ZOE — Tout pour vous"
                className="h-9 w-auto rounded-lg bg-[#faf5e8] px-2 py-0.5 object-contain"
              />
              <span className="rounded-full border border-sun/40 bg-sun/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-sun">
                Admin
              </span>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <a
                href="#/"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20 sm:text-sm"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Voir la boutique</span>
                <span className="sm:hidden">Boutique</span>
              </a>
              <div className="flex items-center gap-2">
                <span
                  title={`${user.firstName} ${user.lastName}`.trim() || user.email || user.phone}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-xs font-bold text-white"
                >
                  {initialsOf(user)}
                </span>
                <button
                  type="button"
                  onClick={signOut}
                  aria-label="Se déconnecter"
                  title="Se déconnecter"
                  className="rounded-lg p-2 text-white/80 transition hover:bg-white/15 hover:text-white"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <nav className="border-b border-line bg-white/95 backdrop-blur" aria-label="Sections">
          <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4">
            {TABS.map(({ id, label, Icon }) => {
              const active = tab === id
              return (
                <a
                  key={id}
                  href={`#/admin/${id}`}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => bump((n) => n + 1)}
                  className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition ${
                    active
                      ? 'border-leaf text-leaf'
                      : 'border-transparent text-muted hover:border-line hover:text-ink'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </a>
              )
            })}
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        {tab === 'produits' && <ProductsPage />}
        {tab === 'stock' && <StockPage />}
        {tab === 'localites' && <LocalitiesPage />}
        {tab === 'commandes' && <OrdersPage />}
        {tab === 'clients' && <CustomersPage />}
      </main>
    </div>
  )
}
