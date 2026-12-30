import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { LayoutGrid, MessageCircle, Search, ShieldCheck, Truck, X } from 'lucide-react'
import {
  fetchCatalog,
  fetchCategories,
  fetchLocalities,
  type Locality,
  type ProductVariant,
  type ProductWithVariants,
} from './lib/shop'
import { mergeShopCategories, normalizeCategoryKey } from './lib/categories'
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
  const catalogRef = useRef<HTMLElement>(null)
  const [hash, setHash] = useState(() => window.location.hash || '#/')
  const [products, setProducts] = useState<ProductWithVariants[]>([])
  const [dbCategories, setDbCategories] = useState<{ id: string; name: string }[]>([])
  const [localities, setLocalities] = useState<Locality[]>([])
  const [loadState, setLoadState] = useState<'loading' | 'ok' | 'error'>('loading')
  const [category, setCategory] = useState('')
  const [search, setSearch] = useState('')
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
    Promise.all([fetchCatalog(), fetchLocalities(), fetchCategories()])
      .then(([p, l, c]) => {
        setProducts(p)
        setLocalities(l)
        setDbCategories(c)
        setLoadState('ok')
      })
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
        Promise.all([fetchCatalog(), fetchLocalities(), fetchCategories()])
          .then(([p, l, c]) => {
            setProducts(p)
            setLocalities(l)
            setDbCategories(c)
            setLoadState('ok')
          })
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
      unitPrice: 0,
      stock: variant.stock_quantity,
      image: [...(product.product_images ?? [])].sort((a, b) => a.position - b.position)[0]?.storage_path,
    }
    cart.add(line)
    showToast(`${product.name} ajouté à votre sélection.`)
  }

  // Fusionne les 5 catégories officielles avec celles présentes en base (y compris si elles sont vides).
  const shopCategories = useMemo(() => {
    const names = [
      ...dbCategories.map((c) => c.name),
      ...products.map((p) => p.categories?.name).filter((n): n is string => Boolean(n)),
    ]
    return mergeShopCategories(names)
  }, [dbCategories, products])

  const countByCategory = useMemo(() => {
    const map = new Map<string, number>()
    for (const p of products) {
      const k = p.categories?.name ? normalizeCategoryKey(p.categories.name) : ''
      if (k) map.set(k, (map.get(k) ?? 0) + 1)
    }
    return map
  }, [products])

  const activeCategoryMeta = useMemo(
    () => (category ? shopCategories.find((c) => normalizeCategoryKey(c.name) === normalizeCategoryKey(category)) : undefined),
    [category, shopCategories],
  )

  const visible = useMemo(() => {
    const q = normalizeCategoryKey(search)
    return products.filter((p) => {
      if (category) {
        const pk = p.categories?.name ? normalizeCategoryKey(p.categories.name) : ''
        if (pk !== normalizeCategoryKey(category)) return false
      }
      if (q) {
        const haystack = normalizeCategoryKey(`${p.name} ${p.description ?? ''} ${p.categories?.name ?? ''}`)
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [products, category, search])

  function selectCategory(name: string, scroll = false) {
    setCategory(name)
    if (scroll) {
      window.requestAnimationFrame(() => {
        catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    }
  }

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
        {/* Bannière d'accueil */}
        <section className="bg-client-hero relative mb-8 overflow-hidden rounded-3xl p-6 text-white shadow-lg sm:p-9">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sun/40 bg-sun/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-sun">
              Côte d’Ivoire · Commande directe sur WhatsApp
            </span>
            <h1 className="mt-3 font-display text-3xl font-bold leading-tight sm:text-4xl">
              {user
                ? `Bonjour${user.firstName ? ` ${user.firstName}` : ''}, découvrez nos articles`
                : 'Tout pour votre quotidien, disponible sur WhatsApp'}
            </h1>
            <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
              Parcourez nos denrées alimentaires, produits cosmétiques, pagnes, bijoux et divers. Aucun paiement en ligne : contactez-nous directement sur WhatsApp pour les prix et disponibilités.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <a
                href={buildChatWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-sun px-5 py-2.5 text-sm font-bold text-ink shadow-sm transition hover:bg-sun/90"
              >
                <MessageCircle className="h-4 w-4" />
                Contacter sur WhatsApp
              </a>
              <button
                type="button"
                onClick={() => catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                className="rounded-xl border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                Voir le catalogue
              </button>
            </div>
          </div>

          <div className="mt-6 grid gap-2.5 border-t border-white/15 pt-5 text-xs text-white/85 sm:grid-cols-3 sm:text-sm">
            <p className="flex items-center gap-2"><MessageCircle className="h-4 w-4 shrink-0 text-sun" /> Prix et disponibilité sur WhatsApp</p>
            <p className="flex items-center gap-2"><Truck className="h-4 w-4 shrink-0 text-sun" /> Livraison partout en Côte d’Ivoire</p>
            <p className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-sun" /> Aucun paiement en ligne requis</p>
          </div>
        </section>

        {/* Grille des catégories */}
        <section aria-labelledby="categories-heading" className="mb-9">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 id="categories-heading" className="font-display text-xl font-bold text-ink sm:text-2xl">
                Nos catégories
              </h2>
              <p className="text-sm text-muted">Choisissez un rayon pour découvrir nos articles.</p>
            </div>
            {category && (
              <button
                type="button"
                onClick={() => setCategory('')}
                className="shrink-0 text-xs font-semibold text-leaf underline-offset-4 hover:underline sm:text-sm"
              >
                Tout afficher
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {shopCategories.map((cat) => {
              const Icon = cat.Icon
              const count = countByCategory.get(normalizeCategoryKey(cat.name)) ?? 0
              const active = Boolean(category) && normalizeCategoryKey(category) === normalizeCategoryKey(cat.name)
              return (
                <button
                  key={cat.slug}
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectCategory(active ? '' : cat.name, true)}
                  className={`group flex h-full flex-col items-start rounded-2xl border p-4 text-left transition ${
                    active
                      ? 'border-leaf bg-leaf text-white shadow-md'
                      : 'border-line/90 bg-white/95 text-ink shadow-xs hover:-translate-y-0.5 hover:border-leaf/40 hover:shadow-md'
                  }`}
                >
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-xl transition ${
                      active ? 'bg-white/15 text-sun' : `${cat.accent} group-hover:scale-105`
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="mt-3 font-display text-sm font-bold leading-snug sm:text-base">
                    {cat.name}
                  </span>
                  <span className={`mt-1 line-clamp-2 text-xs leading-relaxed ${active ? 'text-white/80' : 'text-muted'}`}>
                    {cat.tagline}
                  </span>
                  <span
                    className={`mt-auto pt-3 text-[11px] font-semibold ${
                      active ? 'text-sun' : 'text-leaf'
                    }`}
                  >
                    {loadState === 'ok'
                      ? count === 0
                        ? 'Bientôt disponible'
                        : `${count} article${count > 1 ? 's' : ''}`
                      : '\u00A0'}
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        {/* Catalogue & filtres */}
        <section ref={catalogRef} id="catalogue" className="scroll-mt-20">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-ink sm:text-2xl">
                {activeCategoryMeta ? activeCategoryMeta.name : 'Tous nos articles'}
              </h2>
              {loadState === 'ok' && (
                <p className="text-sm text-muted">
                  {visible.length} article{visible.length > 1 ? 's' : ''}
                  {search.trim() ? ` pour « ${search.trim()} »` : ''}
                </p>
              )}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher un article…"
                aria-label="Rechercher un article"
                className="w-full rounded-xl border border-line bg-white/95 py-2.5 pl-9 pr-9 text-sm text-ink placeholder:text-muted/80 focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/20"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Effacer la recherche"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted hover:bg-line/60 hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Barre de filtres rapides */}
          <div
            className="no-scrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
            role="group"
            aria-label="Filtrer par catégorie"
          >
            <button
              type="button"
              aria-pressed={category === ''}
              onClick={() => setCategory('')}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-medium transition ${
                category === ''
                  ? 'border-leaf bg-leaf text-white shadow-xs'
                  : 'border-line bg-white/90 text-ink hover:border-leaf'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Tout voir
              {loadState === 'ok' && (
                <span className={`ml-0.5 text-xs ${category === '' ? 'text-white/80' : 'text-muted'}`}>
                  ({products.length})
                </span>
              )}
            </button>

            {shopCategories.map((cat) => {
              const Icon = cat.Icon
              const count = countByCategory.get(normalizeCategoryKey(cat.name)) ?? 0
              const active = Boolean(category) && normalizeCategoryKey(category) === normalizeCategoryKey(cat.name)
              return (
                <button
                  key={cat.slug}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(cat.name)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-medium transition ${
                    active
                      ? 'border-leaf bg-leaf text-white shadow-xs'
                      : 'border-line bg-white/90 text-ink hover:border-leaf'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {cat.name}
                  {loadState === 'ok' && count > 0 && (
                    <span className={`ml-0.5 text-xs ${active ? 'text-white/80' : 'text-muted'}`}>
                      ({count})
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {loadState === 'loading' && (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3" aria-label="Chargement du catalogue">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="overflow-hidden rounded-2xl border border-line/80 bg-white">
                  <div className="skeleton aspect-[4/5] w-full" />
                  <div className="space-y-2.5 p-4">
                    <div className="skeleton h-4 w-3/4 rounded-md" />
                    <div className="skeleton h-4 w-1/3 rounded-md" />
                    <div className="skeleton mt-4 h-9 w-full rounded-xl" />
                  </div>
                </div>
              ))}
            </div>
          )}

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
            <div className="rounded-2xl border border-dashed border-line bg-white/90 px-6 py-12 text-center">
              <p className="font-display text-lg font-semibold text-ink">
                {search.trim()
                  ? `Aucun article trouvé pour « ${search.trim()} »`
                  : activeCategoryMeta
                    ? `Aucun article dans « ${activeCategoryMeta.name} » pour le moment`
                    : 'Aucun produit à afficher pour le moment.'}
              </p>
              <p className="mt-1 text-sm text-muted">
                {(category || search)
                  ? 'Essayez une autre catégorie ou réinitialisez les filtres.'
                  : 'Revenez bientôt pour découvrir nos nouveautés.'}
              </p>
              {(category || search) && (
                <button
                  type="button"
                  onClick={() => { setCategory(''); setSearch('') }}
                  className="mt-4 inline-flex items-center rounded-xl bg-leaf px-4 py-2 text-sm font-semibold text-white transition hover:bg-leaf-deep"
                >
                  Voir tous les articles
                </button>
              )}
            </div>
          )}

          {loadState === 'ok' && visible.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
              {visible.map((p) => (
                <ProductCard key={p.id} product={p} onAdd={handleAdd} />
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="bg-footer mt-14 border-t border-leaf/40 text-white/80">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <div className="flex items-center gap-3">
              <img
                src="/zoe-logo.png"
                alt="ZOE — Tout pour vous"
                className="h-10 w-auto rounded-lg bg-[#faf5e8] px-2 py-1 object-contain"
              />
              <div>
                <p className="font-display text-lg font-bold text-white">ZOE</p>
                <p className="text-xs text-white/65">Tout pour vous</p>
              </div>
            </div>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/70">
              Votre boutique de confiance en Côte d’Ivoire : denrées alimentaires, produits cosmétiques, pagnes, bijoux et divers.
            </p>
          </div>

          <div>
            <p className="font-display text-sm font-bold uppercase tracking-wider text-sun">Nos catégories</p>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              {shopCategories.map((cat) => (
                <li key={cat.slug}>
                  <button
                    type="button"
                    onClick={() => selectCategory(cat.name, true)}
                    className="text-left text-white/75 transition hover:text-sun"
                  >
                    {cat.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col items-start justify-between gap-4 sm:items-end lg:items-end">
            <div className="sm:text-right">
              <p className="font-display text-sm font-bold uppercase tracking-wider text-sun">Contact rapide</p>
              <p className="mt-2 text-sm text-white/70">Une question ou une commande spéciale ?</p>
            </div>
            <a
              href={buildChatWhatsAppUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/20"
            >
              <MessageCircle className="h-4 w-4 text-sun" />
              Discuter sur WhatsApp
            </a>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-white/55">
          © {new Date().getFullYear()} ZOE — Livraison partout en Côte d’Ivoire.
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

      {/* Bouton WhatsApp flottant */}
      <a
        href={buildChatWhatsAppUrl()}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Contacter la boutique sur WhatsApp"
        title="Contacter sur WhatsApp"
        className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 rounded-full bg-leaf px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-leaf-deep"
      >
        <MessageCircle className="h-5 w-5 text-sun" />
        <span className="hidden sm:inline">WhatsApp</span>
      </a>
    </div>
  )
}
