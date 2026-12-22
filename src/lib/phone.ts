import { parsePhoneNumberFromString } from 'libphonenumber-js'

export function toE164(raw: string, defaultCountry: 'CI' = 'CI'): string | null {
  const parsed = parsePhoneNumberFromString(raw.trim(), defaultCountry)
  if (!parsed || !parsed.isValid()) return null
  return parsed.number
}
