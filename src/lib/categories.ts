import { Gem, Layers, Package, ShoppingBasket, Sparkles, Tag, type LucideIcon } from 'lucide-react'

export interface CategoryMeta {
  name: string
  slug: string
  tagline: string
  Icon: LucideIcon
  /** Classes Tailwind pour le badge d'icône dans la grille des catégories. */
  accent: string
}

export const DEFAULT_CATEGORIES: CategoryMeta[] = [
  {
    name: 'Denrées alimentaires',
    slug: 'denrees-alimentaires',
    tagline: 'Épicerie, produits frais & saveurs locales',
    Icon: ShoppingBasket,
    accent: 'bg-leaf-soft text-leaf',
  },
  {
    name: 'Produits cosmétiques',
    slug: 'produits-cosmetiques',
    tagline: 'Soins corps, visage, cheveux & beauté',
    Icon: Sparkles,
    accent: 'bg-sun-soft text-[#9a6b00]',
  },
  {
    name: 'Pagnes',
    slug: 'pagnes',
    tagline: 'Wax, tissus traditionnels & coupons',
    Icon: Layers,
    accent: 'bg-[#efe6df] text-[#7c3f1c]',
  },
  {
    name: 'Bijoux',
    slug: 'bijoux',
    tagline: 'Colliers, bracelets, boucles & parures',
    Icon: Gem,
    accent: 'bg-[#f4ecd8] text-[#8a6100]',
  },
  {
    name: 'Divers',
    slug: 'divers',
    tagline: 'Accessoires du quotidien & bonnes affaires',
    Icon: Package,
    accent: 'bg-[#e6ecea] text-[#2f4d44]',
  },
]

const FALLBACK_META: Omit<CategoryMeta, 'name' | 'slug'> = {
  tagline: 'Articles de la boutique',
  Icon: Tag,
  accent: 'bg-leaf-soft text-leaf',
}

export function normalizeCategoryKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

const BY_KEY = new Map(DEFAULT_CATEGORIES.map((c) => [normalizeCategoryKey(c.name), c]))

export function getCategoryMeta(name: string): CategoryMeta {
  const key = normalizeCategoryKey(name)
  const match = BY_KEY.get(key)
  if (match) return match
  return {
    name,
    slug: key.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    ...FALLBACK_META,
  }
}

/** Retourne la liste ordonnée des catégories : d'abord les 5 officielles, puis toute autre catégorie de la base. */
export function mergeShopCategories(dbNames: string[]): CategoryMeta[] {
  const seen = new Set<string>()
  const result: CategoryMeta[] = []

  // Garder le libellé exact de la base s'il correspond à une catégorie officielle
  const dbByKey = new Map<string, string>()
  for (const name of dbNames) {
    const k = normalizeCategoryKey(name)
    if (k && !dbByKey.has(k)) dbByKey.set(k, name)
  }

  for (const def of DEFAULT_CATEGORIES) {
    const k = normalizeCategoryKey(def.name)
    seen.add(k)
    const dbLabel = dbByKey.get(k)
    result.push(dbLabel ? { ...def, name: dbLabel } : def)
  }

  for (const name of dbNames) {
    const k = normalizeCategoryKey(name)
    if (!k || seen.has(k)) continue
    seen.add(k)
    result.push(getCategoryMeta(name))
  }

  return result
}
