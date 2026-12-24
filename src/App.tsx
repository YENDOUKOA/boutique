import { useCallback, useEffect, useMemo, useState } from 'react'
import { MessageCircle, ShieldCheck, Truck } from 'lucide-react'
import { fetchCatalog, fetchLocalities, type Locality, type ProductVariant, type ProductWithVariants } from './lib/shop'
import { buildChatWhatsAppUrl } from './lib/whatsapp'
import { Header } from './components/Header'
import { ProductCard, labelOf } from './components/ProductCard'
import { AuthModal, type AuthMode } from './features/auth/AuthModal'
import { AuthPage } from './features/auth/AuthPage'
import { AccountPage } from './features/auth/AccountPage'
import { CartDrawer } from './features/cart/CartDrawer'
import { useAuth } from './features/auth/AuthContext'
import { useCart, type CartLine } from './features/cart/CartContext'
import { AdminApp } from './admin/AdminApp'

export default function App() {
  const { user } = useAuth()
  const cart = useCart()
  const [hash, setHash] = useState(() => window.location.hash || '#/')
  const [products, setProducts] = useState<ProductWithVariants[]>([])
  const [localities, setLocalities] = useState<Locality[]>([])
  const [loadState, setLoadState] = useState<'loading' | 'ok' | 'error'>('loading')
  const [category, setCategory] = useState('')
  const [authMode, setAuthMode] = useState<AuthMode | null>(null)
  const [cartOpen, setCartOpen] = useState(false)
  const [reopenCartAfterAuth, setReopenCartAfterAuth] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    const onHash = () => setHash(window.location.hash || '#/')
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const loadCatalog = useCallback(() => {
    setLoadState('loading')
    Promise.all([fetchCatalog(), fetchLocalities()])
      .then(([p, l]) => { setProducts(p); setLocalities(l); setLoadState('ok') })
      .catch((err) => {
        if (import.meta.env.DEV) console.error('Erreur chargement catalogue:', err)
        setLoadState('error')
      })
  }, [])

  useEffect(() => { loadCatalog() }, [loadCatalog])

  // Rafraîchit le stock catalogue lorsque le client revient sur l'onglet ou la boutique.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') {
        Promise.all([fetchCatalog(), fetchLocalities()])
          .then(([p, l]) => { setProducts(p); setLocalities(l); setLoadState('ok') })
          .catch(() => { /* garde l'affichage actuel si la reconnexion échoue */ })
      }
    }
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [])

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), 3000)
  }, [])

  function handleAdd(product: ProductWithVariants, variant: ProductVariant) {
    const line: Omit<CartLine, 'quantity'> = {
      variantId: variant.id,
      productId: product.id,
      name: product.name,
      label: labelOf(variant),
      unitPrice: Number(variant.price_override ?? product.base_price),
      stock: variant.stock_quantity,
      image: [...(product.product_images ?? [])].sort((a, b) => a.position - b.position)[0]?.storage_path,
    }
    cart.add(line)
    showToast(`${product.name} ajouté au panier.`)
  }

  const categories = useMemo(
    () => [...new Set(products.map((p) => p.categories?.name).filter((n): n is string => Boolean(n)))],
    [products],
  )
  const visible = category ? products.filter((p) => p.categories?.name === category) : products

  const toastEl = toast && (
    <div role="status" className="anim-fade-in fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-leaf-deep px-5 py-2.5 text-sm text-white shadow-lg">
      {toast}
    </div>
  )

  // Espace administrateur
  if (hash === '#/admin' || hash.startsWith('#/admin/')) {
    return (
      <>
        <AdminApp hash={hash} />
        {toastEl}
      </>
    )
  }

  // Pages de connexion / inscription dédiées
  if (hash === '#/connexion' || hash === '#/inscription') {
    return (
      <>
        <AuthPage
          initialMode={hash === '#/inscription' ? 'signup' : 'signin'}
          onSuccess={(a) => {
            window.location.hash = '#/'
            showToast(a.firstName ? `Bienvenue ${a.firstName} !` : 'Connexion réussie.')
          }}
        />
        {toastEl}
      </>
    )
  }

  // Page compte client et suivi des commandes
  if (hash === '#/compte' || hash === '#/commandes') {
    return (
      <>
        <AccountPage onOpenCart={() => setCartOpen(true)} />
        {cartOpen && user && (
          <CartDrawer
            localities={localities}
            onClose={() => setCartOpen(false)}
            onRequireAuth={() => { setCartOpen(false); setAuthMode('signin') }}
          />
        )}
        {toastEl}
      </>
    )
  }

  // Boutique client
  return (
    <div className="bg-client flex min-h-screen flex-col">
      <Header cartCount={cart.count} onOpenCart={() => setCartOpen(true)} onOpenAuth={setAuthMode} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
        <section className="bg-client-hero relative mb-8 overflow-hidden rounded-3xl p-6 text-white shadow-lg sm:p-9">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sun/40 bg-sun/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-sun">
              Côte d’Ivoire · Livraison rapide
            </span>
            <h1 className="mt-3 font-display text-3xl font-bold leading-tight sm:text-4xl">
              {user
                ? `Bonjour${user.firstName ? ` ${user.firstName}` : ''}, que cherchez-vous ?`
                : 'Vêtements et accessoires, livrés partout en Côte d’Ivoire'}
            </h1>
            <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-white/80 sm:text-base">
              {user
                ? 'Choisissez vos articles, puis commandez directement en quelques touches.'
                : 'Ajoutez vos articles librement au panier. Vous créerez votre compte (ou vous connecterez) uniquement au moment de commander.'}
            </p>
            {!user && (
              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setAuthMode('signup')}
                  className="rounded-xl bg-sun px-5 py-2.5 text-sm font-bold text-ink shadow-sm transition hover:bg-sun/90"
                >
                  Créer un compte
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode('signin')}
                  className="rounded-xl border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
                >
                  Se connecter
                </button>
              </div>
            )}
          </div>

          <div className="mt-6 grid gap-2.5 border-t border-white/15 pt-5 text-xs text-white/85 sm:grid-cols-3 sm:text-sm">
            <p className="flex items-center gap-2"><Truck className="h-4 w-4 shrink-0 text-sun" /> Tarif de livraison affiché avant validation</p>
            <a
              href={buildChatWhatsAppUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 transition hover:text-sun"
            >
              <MessageCircle className="h-4 w-4 shrink-0 text-sun" /> Discuter sur WhatsApp
            </a>
            <p className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-sun" /> Compte sécurisé et suivi de commande</p>
          </div>
        </section>

        {categories.length > 0 && (
          <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Catégories">
            {['', ...categories].map((c) => (
              <button
                key={c || 'all'}
                type="button"
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
                className={`rounded-full border px-4 py-1.5 text-sm font-medium transition ${
                  category === c
                    ? 'border-leaf bg-leaf text-white shadow-xs'
                    : 'border-line bg-white/90 text-ink hover:border-leaf'
                }`}
              >
                {c || 'Tout voir'}
              </button>
            ))}
          </div>
        )}

        {loadState === 'loading' && <p className="text-muted">Chargement du catalogue…</p>}
        {loadState === 'error' && (
          <div role="alert" className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-alert/20 bg-alert/10 px-5 py-4 text-alert sm:flex-row sm:items-center">
            <p className="text-sm font-medium">
              Impossible de charger le catalogue pour le moment. Vérifiez votre connexion et réessayez dans quelques instants.
            </p>
            <button
              type="button"
              onClick={loadCatalog}
              className="shrink-0 rounded-xl border border-alert/30 bg-white px-4 py-2 text-xs font-semibold text-alert transition hover:bg-alert/5"
            >
              Réessayer
            </button>
          </div>
        )}
        {loadState === 'ok' && visible.length === 0 && (
          <p className="rounded-2xl border border-dashed border-line bg-white/85 p-10 text-center text-muted">
            Aucun produit à afficher pour le moment.
          </p>
        )}

        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
          {visible.map((p) => (
            <ProductCard key={p.id} product={p} onAdd={handleAdd} />
          ))}
        </div>
      </main>

      <footer className="bg-footer mt-12 border-t border-leaf/40 text-white/80">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/zoe-logo.png"
              alt="ZOE — Tout pour vous"
              className="h-10 w-auto rounded-lg bg-[#faf5e8] px-2 py-1 object-contain"
            />
            <div>
              <p className="font-display text-lg font-bold text-white">ZOE</p>
              <p className="text-xs text-white/65">Tout pour vous · Livraison partout en Côte d’Ivoire.</p>
            </div>
          </div>
          <a
            href={buildChatWhatsAppUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 self-start rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/20 sm:self-center"
          >
            <MessageCircle className="h-4 w-4 text-sun" />
            WhatsApp
          </a>
        </div>
      </footer>

      {authMode && (
        <AuthModal
          initialMode={authMode}
          onClose={() => { setAuthMode(null); setReopenCartAfterAuth(false) }}
          onSuccess={(a) => {
            setAuthMode(null)
            showToast(a.firstName ? `Bienvenue ${a.firstName} !` : 'Connexion réussie.')
            if (reopenCartAfterAuth) {
              setReopenCartAfterAuth(false)
              setCartOpen(true)
            }
          }}
        />
      )}
      {cartOpen && (
        <CartDrawer
          localities={localities}
          onClose={() => setCartOpen(false)}
          onRequireAuth={() => {
            setCartOpen(false)
            setReopenCartAfterAuth(true)
            setAuthMode('signup')
          }}
        />
      )}
      {toastEl}
    </div>
  )
}
