import { supabase } from './supabase'

export interface ProductVariant {
  id: string
  sku: string
  size_label: string | null
  color_label: string | null
  price_override: number | null
  stock_quantity: number
}

export interface ProductWithVariants {
  id: string
  name: string
  description: string | null
  base_price: number
  categories: { name: string } | null
  product_images: { storage_path: string; position: number }[]
  product_variants: ProductVariant[]
}

export interface Locality {
  id: string
  name: string
  delivery_fee: number
}

export function getPublicImageUrl(storagePath: string) {
  const { data } = supabase.storage.from('product-images').getPublicUrl(storagePath)
  return data.publicUrl
}

export async function fetchCatalog() {
  const { data, error } = await supabase
    .from('products')
    .select(`
      id, name, description, base_price,
      categories ( name ),
      product_images ( storage_path, position ),
      product_variants ( id, sku, size_label, color_label, price_override, stock_quantity )
    `)
    .eq('is_published', true)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as unknown as ProductWithVariants[]
}

export async function fetchLocalities() {
  const { data, error } = await supabase
    .from('localities')
    .select('id, name, delivery_fee')
    .eq('is_active', true)
    .order('name')

  if (error) throw error
  return (data ?? []) as Locality[]
}

export async function fetchCategories(): Promise<{ id: string; name: string }[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('id, name')
    .order('name')

  if (error) return []
  return (data ?? []) as { id: string; name: string }[]
}

export async function addToCart(userId: string, variantId: string, quantity = 1) {
  const { data: existingCart, error: cartErr } = await supabase
    .from('carts')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle()

  if (cartErr) throw cartErr

  let cartId = existingCart?.id
  if (!cartId) {
    const { data: created, error: createErr } = await supabase
      .from('carts')
      .insert({ user_id: userId })
      .select('id')
      .single()
    if (createErr) throw createErr
    cartId = created.id
  }

  const { data: existingItem } = await supabase
    .from('cart_items')
    .select('id, quantity')
    .eq('cart_id', cartId)
    .eq('variant_id', variantId)
    .maybeSingle()

  if (existingItem) {
    const { error } = await supabase
      .from('cart_items')
      .update({ quantity: existingItem.quantity + quantity })
      .eq('id', existingItem.id)
    if (error) throw error
  } else {
    const { error } = await supabase
      .from('cart_items')
      .insert({ cart_id: cartId, variant_id: variantId, quantity })
    if (error) throw error
  }
}

export async function createOrderRpc(localityId: string, channel: 'wave' | 'whatsapp') {
  const { data, error } = await supabase.rpc('create_order_from_cart', {
    p_locality_id: localityId,
    p_channel: channel,
    p_ttl_minutes: 20,
  })
  if (error) throw error
  return data as string
}