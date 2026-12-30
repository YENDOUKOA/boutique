import { useCallback, useEffect, useMemo, useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { deleteProduct, listCategories, listProducts, setPublished, type AdminProduct, type Category } from './api'
import { ProductEditor } from './ProductEditor'
import { getPublicImageUrl } from '../lib/shop'
import { btnPrimary, errorBox, input, panel } from './ui'

const LOW_STOCK = 3

export function ProductsPage() {
  const [products, setProducts] = useState<AdminProduct[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [editing, setEditing] = useState<AdminProduct | 'new' | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [p, c] = await Promise.all([listProducts(), listCategories()])
      setProducts(p); setCategories(c); setState('ok'); setError(null)
    } catch (e) {
      setState('error'); setError(e instanceof Error ? e.message : 'Erreur de chargement.')
    }
  }, [])
  useEffect(() => { load() }, [load])

  const categoryNameById = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  )

  const shown = useMemo(
    () => products.filter((p) => {
      if (categoryFilter === '__none__' && p.category_id) return false
      if (categoryFilter && categoryFilter !== '__none__' && p.category_id !== categoryFilter) return false
      return p.name.toLowerCase().includes(q.trim().toLowerCase())
    }),
    [products, q, categoryFilter],
  )
  const publishedCount = useMemo(() => products.filter((p) => p.is_published).length, [products])
  const lowCount = useMemo(
    () => products.filter((p) => p.product_variants.some((v) => v.stock_quantity <= LOW_STOCK)).length,
    [products],
  )

  async function toggle(p: AdminProduct) {
    try { await setPublished(p.id, !p.is_published); await load() }
    catch (e) { setError(e instanceof Error ? e.message : 'Erreur.') }
  }

  async function remove(p: AdminProduct) {
    if (!window.confirm(`Supprimer définitivement « ${p.name} » ?\nCette action est irréversible.`)) return
    setDeletingId(p.id)
    setError(null)
    try {
      await deleteProduct(p)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Suppression impossible.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="font-display text-2xl font-bold">Produits</h1>
        <div className="flex flex-wrap gap-2.5 sm:flex-nowrap">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filtrer par catégorie"
            className={`${input} sm:w-48`}
          >
            <option value="">Toutes catégories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
            <option value="__none__">Sans catégorie</option>
          </select>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher…" aria-label="Rechercher un produit" className={`${input} sm:w-56`} />
          <button type="button" onClick={() => setEditing('new')} className={`${btnPrimary} flex items-center gap-1.5 whitespace-nowrap`}>
            <Plus className="h-4 w-4" /> Nouveau produit
          </button>
        </div>
      </div>

      {state === 'ok' && (
        <div className="mb-5 grid grid-cols-3 gap-3">
          <div className={`${panel} px-4 py-3`}>
            <p className="text-xs font-medium text-muted">Total produits</p>
            <p className="mt-0.5 font-display text-2xl font-bold text-ink">{products.length}</p>
          </div>
          <div className={`${panel} px-4 py-3`}>
            <p className="text-xs font-medium text-muted">Publiés</p>
            <p className="mt-0.5 font-display text-2xl font-bold text-leaf">{publishedCount}</p>
          </div>
          <div className={`${panel} px-4 py-3`}>
            <p className="text-xs font-medium text-muted">Stock faible</p>
            <p className={`mt-0.5 font-display text-2xl font-bold ${lowCount > 0 ? 'text-alert' : 'text-ink'}`}>{lowCount}</p>
          </div>
        </div>
      )}

      {state === 'loading' && <p className="text-muted">Chargement…</p>}
      {error && <p role="alert" className={errorBox}>{error}</p>}
      {state === 'ok' && shown.length === 0 && (
        <p className="rounded-2xl border border-dashed border-line bg-white/90 p-8 text-center text-muted">
          {products.length === 0 ? 'Aucun produit. Créez le premier avec « Nouveau produit ».' : 'Aucun produit ne correspond à cette recherche.'}
        </p>
      )}

      <ul className={`${panel} divide-y divide-line overflow-hidden`}>
        {shown.map((p) => {
          const cover = [...p.product_images].sort((a, b) => a.position - b.position)[0]
          const stock = p.product_variants.reduce((n, v) => n + v.stock_quantity, 0)
          const low = p.product_variants.some((v) => v.stock_quantity <= LOW_STOCK)
          return (
            <li key={p.id} className="flex items-center gap-3 p-3">
              <div className="h-14 w-12 shrink-0 overflow-hidden rounded-md bg-leaf-soft">
                {cover && <img src={getPublicImageUrl(cover.storage_path)} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate font-medium">{p.name}</p>
                  {p.category_id && categoryNameById.get(p.category_id) && (
                    <span className="rounded-full bg-cream px-2 py-0.5 text-[11px] font-medium text-muted border border-line">
                      {categoryNameById.get(p.category_id)}
                    </span>
                  )}
                </div>
                <p className="text-sm text-muted">
                  {p.product_variants.length} variante{p.product_variants.length > 1 ? 's' : ''} · stock {stock}
                  {low && <span className="ml-2 font-medium text-alert">à réapprovisionner</span>}
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggle(p)}
                aria-pressed={p.is_published}
                title={p.is_published ? 'Visible dans la boutique. Cliquer pour masquer.' : 'Masqué. Cliquer pour publier.'}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${p.is_published ? 'bg-leaf-soft text-leaf' : 'bg-line text-muted'}`}
              >
                {p.is_published ? 'Publié' : 'Masqué'}
              </button>
              <button type="button" onClick={() => setEditing(p)} aria-label={`Modifier ${p.name}`} title="Modifier" className="rounded-full p-2 hover:bg-line/60">
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={deletingId === p.id}
                onClick={() => remove(p)}
                aria-label={`Supprimer ${p.name}`}
                title="Supprimer"
                className="rounded-full p-2 text-alert transition hover:bg-alert/10 disabled:opacity-40"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          )
        })}
      </ul>

      {editing && (
        <ProductEditor
          product={editing === 'new' ? null : editing}
          categories={categories}
          onCategoryCreated={(c) => setCategories((cs) => [...cs, c].sort((a, b) => a.name.localeCompare(b.name)))}
          onClose={() => setEditing(null)}
          onSaved={async () => { await load() }}
        />
      )}
    </div>
  )
}
