import { useMemo, useState } from 'react'
import { BookmarkPlus, MessageCircle, ShoppingBag } from 'lucide-react'
import { getCategoryMeta } from '../lib/categories'
import { buildProductWhatsAppUrl } from '../lib/whatsapp'
import { getPublicImageUrl, type ProductVariant, type ProductWithVariants } from '../lib/shop'

const labelOf = (v: ProductVariant) => [v.size_label, v.color_label].filter(Boolean).join(' / ') || 'Standard'

interface Props {
  product: ProductWithVariants
  onAdd: (product: ProductWithVariants, variant: ProductVariant) => void
}

export function ProductCard({ product, onAdd }: Props) {
  // Évite d'afficher des boutons en double si deux variantes ont le même libellé.
  const variants = useMemo(() => {
    const byKey = new Map<string, ProductVariant>()
    for (const v of product.product_variants) {
      const key = labelOf(v).trim().toLowerCase()
      const existing = byKey.get(key)
      if (!existing || v.stock_quantity > existing.stock_quantity) {
        byKey.set(key, v)
      }
    }
    return [...byKey.values()]
  }, [product.product_variants])

  const firstAvailable = variants.find((v) => v.stock_quantity > 0)
  const [variantId, setVariantId] = useState(firstAvailable?.id ?? variants[0]?.id)
  const variant = variants.find((v) => v.id === variantId) ?? firstAvailable ?? variants[0]
  const img = [...(product.product_images ?? [])].sort((a, b) => a.position - b.position)[0]
  const categoryName = product.categories?.name
  const CategoryIcon = categoryName ? getCategoryMeta(categoryName).Icon : ShoppingBag
  const variantLabel = variant ? labelOf(variant) : 'Standard'
  const showVariantChips = variants.length > 1 || (variants.length === 1 && variantLabel !== 'Standard')
  const whatsappUrl = buildProductWhatsAppUrl({
    name: product.name,
    category: categoryName,
    variantLabel: showVariantChips ? variantLabel : null,
  })

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-line/90 bg-white shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-leaf/40 hover:shadow-md">
      <div className="relative aspect-[4/5] overflow-hidden bg-leaf-soft">
        {img ? (
          <img
            src={getPublicImageUrl(img.storage_path)}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-leaf/35">
            <CategoryIcon className="h-12 w-12" />
          </div>
        )}

        {categoryName && (
          <span className="absolute left-2.5 top-2.5 max-w-[85%] truncate rounded-full border border-white/60 bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-leaf shadow-xs backdrop-blur-sm">
            {categoryName}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <h3 className="font-display text-base font-bold leading-snug text-ink sm:text-lg">
          {product.name}
        </h3>

        {product.description ? (
          <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-muted sm:text-sm">
            {product.description}
          </p>
        ) : (
          <p className="mt-1.5 text-xs italic text-muted/75 sm:text-sm">
            Contactez-nous sur WhatsApp pour plus de détails.
          </p>
        )}

        {showVariantChips && (
          <fieldset className="mt-3">
            <legend className="sr-only">Choisir une variante</legend>
            <div className="flex flex-wrap gap-1.5">
              {variants.map((v) => {
                const selected = v.id === variant?.id
                return (
                  <button
                    key={v.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setVariantId(v.id)}
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                      selected
                        ? 'border-leaf bg-leaf text-white shadow-xs'
                        : 'border-line bg-cream text-ink hover:border-leaf'
                    }`}
                  >
                    {labelOf(v)}
                  </button>
                )
              })}
            </div>
          </fieldset>
        )}

        <div className="mt-auto flex items-center gap-2 pt-4">
          <a
            href={whatsappUrl || '#'}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-leaf px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-leaf-deep sm:gap-2 sm:text-sm"
          >
            <MessageCircle className="h-4 w-4 shrink-0" />
            <span>WhatsApp</span>
          </a>

          {variant && (
            <button
              type="button"
              onClick={() => onAdd(product, variant)}
              title="Ajouter à ma sélection pour envoyer plusieurs articles sur WhatsApp"
              aria-label={`Ajouter ${product.name} à ma sélection`}
              className="inline-flex shrink-0 items-center justify-center rounded-xl border border-line bg-cream p-2.5 text-leaf transition hover:border-leaf hover:bg-leaf-soft"
            >
              <BookmarkPlus className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </article>
  )
}

export { labelOf }
