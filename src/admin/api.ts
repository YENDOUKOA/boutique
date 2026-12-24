import type { PostgrestError } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

export interface AdminVariant {
  id: string
  sku: string
  size_label: string | null
  color_label: string | null
  price_override: number | null
  stock_quantity: number
}
export interface AdminImage { id: string; storage_path: string; position: number }
export interface AdminProduct {
  id: string
  name: string
  description: string | null
  base_price: number
  is_published: boolean
  category_id: string | null
  product_variants: AdminVariant[]
  product_images: AdminImage[]
}
export interface Category { id: string; name: string }

export interface DraftVariant {
  key: string
  id?: string
  sku: string
  size_label: string
  color_label: string
  price_override: string // vide = prix du produit
  stock_quantity: string
}
export interface ProductFields {
  name: string
  description: string
  base_price: number
  is_published: boolean
  category_id: string | null
}

/** Transforme une erreur technique en message compréhensible. */
export function explain(err: unknown): string {
  const e = err as Partial<PostgrestError> & { message?: string; statusCode?: string }
  const msg = (e?.message ?? '').toLowerCase()
  if (e?.code === '23505') return 'Cette valeur existe déjà (le code SKU doit être unique).'
  if (e?.code === '23503') return 'Cet élément est déjà utilisé par des commandes : désactivez-le (stock à 0, ou « Masquer ») plutôt que de le supprimer.'
  if (e?.code === '42501' || msg.includes('row-level security') || msg.includes('permission denied') || e?.statusCode === '403') {
    return 'Droits insuffisants : exécutez admin_setup.sql dans Supabase et vérifiez que votre compte est administrateur.'
  }
  if (msg.includes('null value in column')) return `Une information obligatoire manque dans la base : ${e.message}`
  return e?.message ?? 'Erreur inconnue.'
}

function check<T>(res: { data: T; error: PostgrestError | null }): T {
  if (res.error) throw new Error(explain(res.error))
  return res.data
}

export async function listProducts(): Promise<AdminProduct[]> {
  const res = await supabase
    .from('products')
    .select('id,name,description,base_price,is_published,category_id,product_variants(id,sku,size_label,color_label,price_override,stock_quantity),product_images(id,storage_path,position)')
    .order('created_at', { ascending: false })
  return check(res) as unknown as AdminProduct[]
}

export async function listCategories(): Promise<Category[]> {
  return check(await supabase.from('categories').select('id,name').order('name')) as Category[]
}

/** Crée une catégorie (essaie avec un slug, puis sans, selon la structure de votre table). */
export async function createCategory(name: string): Promise<Category> {
  const slug = slugify(name)
  let res = await supabase.from('categories').insert({ name, slug }).select('id,name').single()
  if (res.error && res.error.message.toLowerCase().includes('slug')) {
    res = await supabase.from('categories').insert({ name }).select('id,name').single()
  }
  return check(res) as Category
}

export const slugify = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const toInt = (s: string, label: string, allowEmpty = false): number | null => {
  if (allowEmpty && s.trim() === '') return null
  const n = Number(s.replace(/\s/g, ''))
  if (!Number.isInteger(n) || n < 0) throw new Error(`${label} : entrez un nombre entier positif.`)
  return n
}

/** Enregistre le produit puis ses variantes. Retourne l'identifiant du produit. */
export async function saveProduct(input: {
  id?: string
  fields: ProductFields
  variants: DraftVariant[]
  removedVariantIds: string[]
}): Promise<string> {
  const { fields } = input
  if (!fields.name.trim()) throw new Error('Le nom du produit est obligatoire.')
  if (input.variants.length === 0) throw new Error('Ajoutez au moins une variante (même « Standard »).')

  // Validation complète AVANT d'écrire quoi que ce soit.
  const prepared = input.variants.map((v, i) => ({
    draft: v,
    row: {
      sku: v.sku.trim() || `${slugify(fields.name).toUpperCase().slice(0, 12)}-${i + 1}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      size_label: v.size_label.trim() || null,
      color_label: v.color_label.trim() || null,
      price_override: toInt(v.price_override, `Variante ${i + 1}, prix`, true),
      stock_quantity: toInt(v.stock_quantity === '' ? '0' : v.stock_quantity, `Variante ${i + 1}, stock`) as number,
    },
  }))

  const payload = {
    name: fields.name.trim(),
    description: fields.description.trim() || null,
    base_price: fields.base_price,
    is_published: fields.is_published,
    category_id: fields.category_id,
  }

  let productId = input.id
  if (productId) {
    check(await supabase.from('products').update(payload).eq('id', productId))
  } else {
    const created = check(await supabase.from('products').insert(payload).select('id').single()) as { id: string }
    productId = created.id
  }

  for (const { draft, row } of prepared) {
    if (draft.id) check(await supabase.from('product_variants').update(row).eq('id', draft.id))
    else check(await supabase.from('product_variants').insert({ ...row, product_id: productId }))
  }
  if (input.removedVariantIds.length > 0) {
    check(await supabase.from('product_variants').delete().in('id', input.removedVariantIds))
  }
  return productId
}

export async function setPublished(productId: string, is_published: boolean) {
  check(await supabase.from('products').update({ is_published }).eq('id', productId))
}

export async function deleteProduct(product: AdminProduct) {
  const imagePaths = product.product_images.map((i) => i.storage_path).filter(Boolean)
  // Supprime d'abord la ligne produit : si une contrainte (23503) bloque, aucune photo n'est perdue.
  check(await supabase.from('products').delete().eq('id', product.id))
  if (imagePaths.length > 0) {
    await supabase.storage.from('product-images').remove(imagePaths)
  }
}

export async function setStock(variantId: string, stock_quantity: number) {
  check(await supabase.from('product_variants').update({ stock_quantity }).eq('id', variantId))
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const IMAGE_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

export async function uploadImage(productId: string, file: File, position: number): Promise<AdminImage> {
  const ext = IMAGE_TYPES[file.type]
  if (!ext) throw new Error('Format non accepté : utilisez JPG, PNG ou WebP.')
  if (file.size > MAX_IMAGE_BYTES) throw new Error('Photo trop lourde (5 Mo maximum).')
  const path = `${productId}/${crypto.randomUUID()}.${ext}`
  const up = await supabase.storage.from('product-images').upload(path, file, { contentType: file.type })
  if (up.error) throw new Error(explain(up.error))
  const res = await supabase.from('product_images').insert({ product_id: productId, storage_path: path, position }).select('id,storage_path,position').single()
  if (res.error) {
    await supabase.storage.from('product-images').remove([path]) // pas de fichier orphelin
    throw new Error(explain(res.error))
  }
  return res.data as AdminImage
}

export async function deleteImage(img: AdminImage) {
  check(await supabase.from('product_images').delete().eq('id', img.id))
  await supabase.storage.from('product-images').remove([img.storage_path])
}

/** Met la photo choisie en première position. */
export async function makeCover(images: AdminImage[], coverId: string): Promise<AdminImage[]> {
  const ordered = [images.find((i) => i.id === coverId)!, ...images.filter((i) => i.id !== coverId)]
  const next = ordered.map((img, position) => ({ ...img, position }))
  for (const img of next) {
    check(await supabase.from('product_images').update({ position: img.position }).eq('id', img.id))
  }
  return next
}

// ---- Localités
export interface AdminLocality { id: string; name: string; delivery_fee: number; is_active: boolean }

export async function listLocalities(): Promise<AdminLocality[]> {
  return check(await supabase.from('localities').select('id,name,delivery_fee,is_active').order('name')) as AdminLocality[]
}
export async function saveLocality(l: { id?: string; name: string; delivery_fee: number; is_active: boolean }) {
  if (!l.name.trim()) throw new Error('Le nom de la localité est obligatoire.')
  if (!Number.isInteger(l.delivery_fee) || l.delivery_fee < 0) throw new Error('Les frais doivent être un nombre entier positif.')
  const row = { name: l.name.trim(), delivery_fee: l.delivery_fee, is_active: l.is_active }
  if (l.id) check(await supabase.from('localities').update(row).eq('id', l.id))
  else check(await supabase.from('localities').insert(row))
}
export async function deleteLocality(id: string) {
  check(await supabase.from('localities').delete().eq('id', id))
}
