import { supabase } from './supabase'

export type PaymentMethod = 'cod' | 'wave'
export type PaymentStatus = 'pending' | 'confirmed' | 'rejected'

export interface OrderItem {
  variantId: string
  productId: string
  name: string
  label: string
  quantity: number
  unitPrice: number
}

export interface ShopOrder {
  id: string
  reference: string
  user_id: string
  customer_name: string
  customer_phone: string
  locality_name: string
  address: string
  items: OrderItem[]
  subtotal: number
  delivery_fee: number
  payment_method: PaymentMethod
  payment_fee: number
  total_amount: number
  payment_status: PaymentStatus
  admin_note: string | null
  created_at: string
  reviewed_at: string | null
  reviewed_by: string | null
}

export interface CreateShopOrderInput {
  userId: string
  customerName: string
  customerPhone: string
  localityName: string
  address: string
  items: OrderItem[]
  subtotal: number
  deliveryFee: number
  paymentMethod: PaymentMethod
  paymentFee: number
  totalAmount: number
}

function makeReference(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = new Uint8Array(6)
  crypto.getRandomValues(bytes)
  const suffix = Array.from(bytes, (b) => chars[b % chars.length]).join('')
  return `ZOE-${suffix}`
}

function explainOrderError(err: { code?: string; message?: string } | null): string {
  const msg = (err?.message ?? '').toLowerCase()
  if (err?.code === '42P01' || msg.includes('shop_orders') && msg.includes('does not exist')) {
    return 'L’enregistrement des commandes n’est pas encore activé. Merci de contacter le vendeur.'
  }
  if (err?.code === '42501' || msg.includes('row-level security')) {
    return 'Vous devez être connecté pour enregistrer votre commande.'
  }
  return 'Impossible d’enregistrer la commande pour le moment. Réessayez.'
}

export async function createShopOrder(input: CreateShopOrderInput): Promise<ShopOrder> {
  const payload = {
    reference: makeReference(),
    user_id: input.userId,
    customer_name: input.customerName.trim() || 'Client',
    customer_phone: input.customerPhone.trim(),
    locality_name: input.localityName.trim(),
    address: input.address.trim(),
    items: input.items,
    subtotal: Math.round(input.subtotal),
    delivery_fee: Math.round(input.deliveryFee),
    payment_method: input.paymentMethod,
    payment_fee: Math.round(input.paymentFee),
    total_amount: Math.round(input.totalAmount),
    payment_status: 'pending' as const,
  }

  const { data, error } = await supabase
    .from('shop_orders')
    .insert(payload)
    .select('*')
    .single()

  if (error || !data) throw new Error(explainOrderError(error))
  return data as ShopOrder
}

export async function listMyOrders(): Promise<ShopOrder[]> {
  const { data, error } = await supabase
    .from('shop_orders')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    if (error.code === '42P01') return []
    throw new Error('Impossible de charger vos commandes pour le moment.')
  }
  return (data ?? []) as ShopOrder[]
}

export async function listAllOrders(): Promise<ShopOrder[]> {
  const { data, error } = await supabase
    .from('shop_orders')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    if (error.code === '42P01') {
      throw new Error('Table des commandes absente : exécutez supabase/orders_setup.sql dans Supabase.')
    }
    throw new Error(error.message || 'Erreur de chargement des paiements.')
  }
  return (data ?? []) as ShopOrder[]
}

export async function reviewOrderPayment(input: {
  orderId: string
  status: 'confirmed' | 'rejected'
  adminId: string
  adminNote?: string
}): Promise<ShopOrder> {
  const { data, error } = await supabase
    .from('shop_orders')
    .update({
      payment_status: input.status,
      admin_note: input.adminNote?.trim() || null,
      reviewed_at: new Date().toISOString(),
      reviewed_by: input.adminId,
    })
    .eq('id', input.orderId)
    .select('*')
    .single()

  if (error || !data) throw new Error(error?.message || 'Impossible de mettre à jour ce paiement.')
  return data as ShopOrder
}
