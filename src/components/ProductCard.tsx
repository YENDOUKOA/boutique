import { useMemo, useState } from 'react'
import { fcfa } from '../lib/format'
import { getPublicImageUrl, type ProductVariant, type ProductWithVariants } from '../lib/shop'

const labelOf = (v: ProductVariant) => [v.size_label, v.color_label].filter(Boolean).join(' / ') || 'Standard'

interface Props {
  product: ProductWithVariants
  onAdd: (product: ProductWithVariants, variant: ProductVariant) => void
}

export function ProductCard({ product, onAdd }: Props) {
  // Évite d'afficher des boutons en double si deux variantes ont le même libellé et prix.
  const variants = useMemo(() => {
    const byKey = new Map<string, ProductVariant>()
    for (const v of product.product_variants) {
      const price = Number(v.price_override ?? product.base_price)
      const key = `${labelOf(v).trim().toLowerCase()}|${price}`
      const existing = byKey.get(key)
      if (!existing || v.stock_quantity > existing.stock_quantity) {
        byKey.set(key, v)
      }
    }
    return [...byKey.values()]
  }, [product.product_variants, product.base_price])

  const firstAvailable = variants.find((v) => v.stock_quantity > 0)
  const [variantId, setVariantId] = useState(firstAvailable?.id ?? variants[0]?.id)
  const variant = variants.find((v) => v.id === variantId) ?? firstAvailable ?? variants[0]
  const price = variant?.price_override ?? product.base_price
  const img = [...(product.product_images ?? [])].sort((a, b) => a.position - b.position)[0]
  const soldOut = !firstAvailable
  const stock = variant?.stock_quantity ?? 0

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-line/90 bg-white/95 shadow-xs transition hover:-translate-y-0.5 hover:border-leaf/35 hover:shadow-md">
      <div className="aspect-[4/5] bg-leaf-soft">
        {img && (
          <img src={getPublicImageUrl(img.storage_path)} alt={product.name} loading="lazy" className="h-full w-full object-cover" />
        )}
      </div>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <h3 className="font-display text-base font-semibold leading-tight sm:text-lg">{product.name}</h3>
        <p className="mt-1 font-semibold text-leaf">{fcfa(Number(price))}</p>
        {product.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{product.description}</p>}

        {variants.length > 0 && (
          <fieldset className="mt-3">
            <legend className="sr-only">Choisir une variante</legend>
            <div className="flex flex-wrap gap-2">
              {variants.map((v) => {
                const out = v.stock_quantity <= 0
                const selected = v.id === variant?.id
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={out}
                    aria-pressed={selected}
                    onClick={() => setVariantId(v.id)}
                    className={`rounded-full border px-2.5 py-1 text-xs sm:text-sm ${
                      selected ? 'border-leaf bg-leaf text-white' : 'border-line bg-white hover:border-leaf'
                    } ${out ? 'cursor-not-allowed text-muted/50 line-through hover:border-line' : ''}`}
                  >
                    {labelOf(v)}
                  </button>
                )
              })}
            </div>
          </fieldset>
        )}

        <div className="mt-auto pt-4">
          {variant && (
            <p
              className={`mb-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                stock <= 0
                  ? 'bg-alert/10 text-alert'
                  : stock <= 3
                    ? 'bg-alert/10 text-alert'
                    : 'bg-leaf-soft text-leaf'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${stock <= 3 ? 'bg-alert' : 'bg-leaf'}`}
                aria-hidden="true"
              />
              {stock <= 0
                ? 'Rupture de stock'
                : stock <= 3
                  ? `Plus que ${stock} en stock`
                  : `${stock} en stock`}
            </p>
          )}
          <button
            type="button"
            disabled={soldOut || !variant || stock <= 0}
            onClick={() => variant && onAdd(product, variant)}
            className="w-full rounded-lg bg-leaf py-2.5 text-sm font-semibold text-white hover:bg-leaf/90 disabled:cursor-not-allowed disabled:bg-line disabled:text-muted"
          >
            {soldOut ? 'Épuisé' : 'Ajouter au panier'}
          </button>
        </div>
      </div>
    </article>
  )
}

export { labelOf }
