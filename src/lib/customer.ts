import { supabase } from './supabase'
import { toE164 } from './phone'

export interface CustomerRecord {
  id: string
  full_name: string
  phone_e164: string
  email: string | null
  address: string | null
}

const STORAGE_KEY = 'boutique_ci_customer'

export function getSavedCustomer(): CustomerRecord | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as CustomerRecord) : null
  } catch {
    return null
  }
}

export function clearSavedCustomer() {
  localStorage.removeItem(STORAGE_KEY)
}

export async function registerCustomer(input: {
  lastName: string
  firstName: string
  phone: string
  address?: string
  email?: string
}): Promise<CustomerRecord> {
  const normalizedPhone = toE164(input.phone, 'CI')
  if (!normalizedPhone) {
    throw new Error('Numéro de téléphone obligatoire et invalide (ex: 0700000000 ou +2250700000000).')
  }

  const fullName = `${input.firstName.trim()} ${input.lastName.trim()}`.trim()
  if (!fullName) {
    throw new Error('Nom et prénom obligatoires.')
  }

  const payload = {
    full_name: fullName,
    phone_e164: normalizedPhone,
    email: input.email?.trim() || null,
    address: input.address?.trim() || null,
  }

  const { data, error } = await supabase
    .from('customers')
    .upsert(payload, { onConflict: 'phone_e164' })
    .select('id, full_name, phone_e164, email, address')
    .single()

  if (error) throw error

  const record = data as CustomerRecord
  localStorage.setItem(STORAGE_KEY, JSON.stringify(record))
  return record
}