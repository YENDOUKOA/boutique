import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import {
  createCategory, deleteImage, makeCover, saveProduct, uploadImage,
  type AdminImage, type AdminProduct, type Category, type DraftVariant,
} from './api'
import { DEFAULT_CATEGORIES, normalizeCategoryKey } from '../lib/categories'
import { getPublicImageUrl } from '../lib/shop'
import { btnGhost, btnPrimary, errorBox, input } from './ui'

interface Props {
  product: AdminProduct | null
  categories: Category[]
  onCategoryCreated: (c: Category) => void
  onClose: () => void
  onSaved: () => Promise<void> | void
}

const blankVariant = (): DraftVariant => ({
  key: crypto.randomUUID(), sku: '', size_label: '', color_label: '', price_override: '', stock_quantity: '0',
})

const toDraft = (p: AdminProduct | null): DraftVariant[] =>
  p && p.product_variants.length > 0
    ? p.product_variants.map((v) => ({
        key: v.id, id: v.id, sku: v.sku, size_label: v.size_label ?? '', color_label: v.color_label ?? '',
        price_override: v.price_override == null ? '' : String(v.price_override), stock_quantity: String(v.stock_quantity),
      }))
    : [blankVariant()]

export function ProductEditor({ product, categories, onCategoryCreated, onClose, onSaved }: Props) {
  const [productId, setProductId] = useState<string | undefined>(product?.id)
  const [name, setName] = useState(product?.name ?? '')
  const [description, setDescription] = useState(product?.description ?? '')
  const [price, setPrice] = useState(product ? String(product.base_price) : '')
  const [categoryId, setCategoryId] = useState(product?.category_id ?? '')
  const [published, setPublished] = useState(product?.is_published ?? false)
  const [variants, setVariants] = useState<DraftVariant[]>(() => toDraft(product))
  const [removed, setRemoved] = useState<string[]>([])
  const [images, setImages] = useState<AdminImage[]>(() => [...(product?.product_images ?? [])].sort((a, b) => a.position - b.position))
  const [newCategory, setNewCategory] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const patchVariant = (key: string, patch: Partial<DraftVariant>) =>
    setVariants((vs) => vs.map((v) => (v.key === key ? { ...v, ...patch } : v)))

  function removeVariant(v: DraftVariant) {
    if (v.id) setRemoved((r) => [...r, v.id!])
    setVariants((vs) => vs.filter((x) => x.key !== v.key))
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null); setNotice(null)
    const rawPrice = price.replace(/\s/g, '')
    const base = rawPrice === '' ? 0 : Number(rawPrice)
    if (!Number.isInteger(base) || base < 0) { setError('Prix : entrez un nombre entier positif ou laissez vide.'); return }
    setBusy(true)
    try {
      const id = await saveProduct({
        id: productId,
        fields: { name, description, base_price: base, is_published: published, category_id: categoryId || null },
        variants,
        removedVariantIds: removed,
      })
      await onSaved()
      if (!productId) {
        // Nouveau produit : on reste ouvert pour permettre l'ajout des photos.
        setProductId(id)
        setNotice('Produit créé. Vous pouvez maintenant ajouter des photos.')
      } else {
        onClose()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enregistrement impossible.')
    } finally {
      setBusy(false)
    }
  }

  async function onFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (!productId || files.length === 0) return
    setError(null); setBusy(true)
    try {
      let pos = images.length
      for (const f of files) {
        const img = await uploadImage(productId, f, pos++)
        setImages((cur) => [...cur, img])
      }
      await onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Envoi de la photo impossible.')
    } finally { setBusy(false) }
  }

  async function removeImage(img: AdminImage) {
    setError(null); setBusy(true)
    try { await deleteImage(img); setImages((cur) => cur.filter((i) => i.id !== img.id)); await onSaved() }
    catch (err) { setError(err instanceof Error ? err.message : 'Suppression impossible.') }
    finally { setBusy(false) }
  }

  async function cover(img: AdminImage) {
    setError(null); setBusy(true)
    try { setImages(await makeCover(images, img.id)); await onSaved() }
    catch (err) { setError(err instanceof Error ? err.message : 'Action impossible.') }
    finally { setBusy(false) }
  }

  async function addCategory(nameOverride?: string) {
    const target = (nameOverride ?? newCategory).trim()
    if (!target) return
    setError(null)
    try {
      const c = await createCategory(target)
      onCategoryCreated(c); setCategoryId(c.id)
      if (!nameOverride) setNewCategory('')
    } catch (err) { setError(err instanceof Error ? err.message : 'Catégorie non créée.') }
  }

  const missingDefaults = DEFAULT_CATEGORIES.filter(
    (def) => !categories.some((c) => normalizeCategoryKey(c.name) === normalizeCategoryKey(def.name)),
  )

  return (
    <div className="anim-fade-in fixed inset-0 z-40 bg-leaf-deep/55 backdrop-blur-[2px]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside role="dialog" aria-modal="true" aria-labelledby="editor-title" className="anim-slide-in bg-drawer absolute right-0 top-0 flex h-full w-full max-w-2xl flex-col shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 id="editor-title" className="font-display text-xl font-bold">{product ? 'Modifier le produit' : productId ? 'Photos du produit' : 'Nouveau produit'}</h2>
          <button type="button" onClick={onClose} aria-label="Fermer" className="rounded-full p-2 text-muted hover:bg-line/60"><X className="h-5 w-5" /></button>
        </div>

        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
            <section className="space-y-3">
              <label className="block text-sm"><span className="mb-1 block font-medium">Nom</span>
                <input required value={name} onChange={(e) => setName(e.target.value)} className={input} /></label>
              <label className="block text-sm"><span className="mb-1 block font-medium">Description</span>
                <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className={input} /></label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm"><span className="mb-1 block font-medium">Prix interne (facultatif)</span>
                  <input inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Non affiché" className={input} /></label>
                <label className="block text-sm"><span className="mb-1 block font-medium">Catégorie</span>
                  <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={input}>
                    <option value="">Aucune</option>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select></label>
              </div>
              <div className="flex gap-2">
                <input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="Nouvelle catégorie…" aria-label="Nouvelle catégorie" className={input} />
                <button type="button" onClick={() => addCategory()} disabled={!newCategory.trim()} className={btnGhost}>Ajouter</button>
              </div>
              {missingDefaults.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-muted">Ajout rapide :</span>
                  {missingDefaults.map((def) => (
                    <button
                      key={def.slug}
                      type="button"
                      onClick={() => addCategory(def.name)}
                      className="rounded-full border border-line bg-cream px-2.5 py-1 font-medium text-ink transition hover:border-leaf hover:text-leaf"
                    >
                      + {def.name}
                    </button>
                  ))}
                </div>
              )}
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} className="h-4 w-4 accent-leaf" />
                <span>Visible dans la boutique</span>
              </label>
            </section>

            <section>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold">Variantes et stock</h3>
                <button type="button" onClick={() => setVariants((vs) => [...vs, blankVariant()])} className={`${btnGhost} flex items-center gap-1`}><Plus className="h-4 w-4" /> Ajouter</button>
              </div>
              <p className="mb-3 text-sm text-muted">Une ligne par taille/couleur. Laissez le prix vide pour utiliser celui du produit. Le code SKU se remplit tout seul si vous le laissez vide.</p>
              <div className="space-y-3">
                {variants.map((v, i) => (
                  <div key={v.key} className="rounded-lg border border-line bg-white p-3">
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <label className="text-xs"><span className="mb-1 block text-muted">Taille</span><input value={v.size_label} onChange={(e) => patchVariant(v.key, { size_label: e.target.value })} placeholder="M" className={input} /></label>
                      <label className="text-xs"><span className="mb-1 block text-muted">Couleur</span><input value={v.color_label} onChange={(e) => patchVariant(v.key, { color_label: e.target.value })} placeholder="Bleu" className={input} /></label>
                      <label className="text-xs"><span className="mb-1 block text-muted">Prix spécifique</span><input inputMode="numeric" value={v.price_override} onChange={(e) => patchVariant(v.key, { price_override: e.target.value })} placeholder="—" className={input} /></label>
                      <label className="text-xs"><span className="mb-1 block text-muted">Stock</span><input inputMode="numeric" value={v.stock_quantity} onChange={(e) => patchVariant(v.key, { stock_quantity: e.target.value })} className={input} /></label>
                    </div>
                    <div className="mt-2 flex items-end gap-2">
                      <label className="flex-1 text-xs"><span className="mb-1 block text-muted">Code SKU</span><input value={v.sku} onChange={(e) => patchVariant(v.key, { sku: e.target.value })} placeholder="automatique" className={input} /></label>
                      <button type="button" onClick={() => removeVariant(v)} disabled={variants.length === 1} aria-label={`Supprimer la variante ${i + 1}`} className="rounded-lg p-2.5 text-muted hover:bg-line/60 disabled:opacity-30"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <h3 className="mb-2 font-display text-lg font-semibold">Photos</h3>
              {!productId ? (
                <p className="rounded-lg border border-dashed border-line bg-white p-4 text-sm text-muted">Enregistrez d’abord le produit, puis ajoutez ses photos.</p>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                    {images.map((img, i) => (
                      <figure key={img.id} className="overflow-hidden rounded-lg border border-line bg-white">
                        <img src={getPublicImageUrl(img.storage_path)} alt="" className="aspect-[4/5] w-full object-cover" />
                        <figcaption className="flex items-center justify-between gap-1 p-1.5 text-xs">
                          {i === 0 ? <span className="font-semibold text-leaf">Principale</span> : <button type="button" disabled={busy} onClick={() => cover(img)} className="underline">Principale</button>}
                          <button type="button" disabled={busy} onClick={() => removeImage(img)} aria-label="Supprimer la photo" className="p-1 text-alert"><Trash2 className="h-3.5 w-3.5" /></button>
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                  <label className={`${btnGhost} mt-3 inline-block cursor-pointer ${busy ? 'pointer-events-none opacity-50' : ''}`}>
                    Ajouter des photos
                    <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={onFiles} className="sr-only" />
                  </label>
                  <p className="mt-1 text-xs text-muted">JPG, PNG ou WebP, 5 Mo maximum par photo.</p>
                </>
              )}
            </section>
          </div>

          <div className="space-y-2 border-t border-line bg-white px-5 py-4">
            {error && <p role="alert" className={errorBox}>{error}</p>}
            {notice && <p role="status" className="rounded-lg bg-leaf-soft px-3 py-2 text-sm text-leaf">{notice}</p>}
            <div className="flex justify-end gap-3">
              <button type="button" onClick={onClose} className={btnGhost}>{productId && !product ? 'Terminer' : 'Annuler'}</button>
              <button type="submit" disabled={busy} className={btnPrimary}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
            </div>
          </div>
        </form>
      </aside>
    </div>
  )
}
