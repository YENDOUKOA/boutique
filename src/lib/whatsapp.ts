import { fcfa } from './format'

export function getSellerWhatsAppDigits(): string {
  const raw = ((import.meta.env.VITE_WHATSAPP_SELLER_PHONE as string | undefined) ?? '').trim()
  const digits = raw.replace(/\D/g, '')
  if (!digits) return ''
  // Numéro CI local sur 10 chiffres (ex. 0703632772) -> préfixe 225
  if (digits.length === 10 && digits.startsWith('0')) return `225${digits}`
  return digits
}

function buildUrl(message: string): string {
  const phone = getSellerWhatsAppDigits()
  if (!phone) return ''
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
}

export function buildChatWhatsAppUrl(
  message = 'Bonjour, j’ai une question concernant vos articles sur Boutique CI.',
): string {
  return buildUrl(message)
}

export function buildWhatsAppUrl(params: {
  orderId: string
  locality: string
  totalFcfa: number
}) {
  const message = [
    'Bonjour, je souhaite confirmer ma commande.',
    `Référence : ${params.orderId}`,
    `Localité : ${params.locality}`,
    `Total : ${fcfa(params.totalFcfa)}`,
  ].join('\n')

  return buildUrl(message)
}

export interface WhatsAppOrderInput {
  reference?: string
  customerName: string
  customerPhone: string
  locality: string
  address: string
  lines: { name: string; label: string; quantity: number; unitPrice: number }[]
  subtotal: number
  deliveryFee: number
  paymentMethod?: 'cod' | 'wave'
  paymentFee?: number
  total: number
}

/** Message de commande complet envoyé au vendeur (ne dépend d'aucune base de données). */
export function buildOrderWhatsAppUrl(o: WhatsAppOrderInput) {
  const paymentLabel =
    o.paymentMethod === 'wave'
      ? 'Wave (en ligne, en attente de vérification)'
      : o.paymentMethod === 'cod'
        ? 'Paiement à la livraison'
        : undefined
  const message = [
    o.reference ? `Bonjour, je confirme ma commande ${o.reference} :` : 'Bonjour, je souhaite passer commande :',
    '',
    ...o.lines.map(
      (l) => `- ${l.quantity} x ${l.name} (${l.label}) : ${fcfa(l.unitPrice * l.quantity)}`,
    ),
    '',
    `Sous-total : ${fcfa(o.subtotal)}`,
    `Livraison (${o.locality}) : ${fcfa(o.deliveryFee)}`,
    ...(o.paymentFee && o.paymentFee > 0 ? [`Frais Wave (1 %) : ${fcfa(o.paymentFee)}`] : []),
    `Total : ${fcfa(o.total)}`,
    ...(paymentLabel ? [`Paiement : ${paymentLabel}`] : []),
    '',
    `Nom : ${o.customerName}`,
    `Téléphone : ${o.customerPhone}`,
    `Adresse : ${o.address}`,
  ].join('\n')
  return buildUrl(message)
}
