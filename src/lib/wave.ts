const DEFAULT_WAVE_PAY_URL = 'https://pay.wave.com/m/M_ci_BizVDNffoqYk/c/ci/'

export const WAVE_FEE_RATE = 0.01 // 1 % de frais Wave

export function computeWaveFee(amountFcfa: number): number {
  return Math.round(Math.max(0, amountFcfa) * WAVE_FEE_RATE)
}

export function computeWaveTotal(amountFcfa: number): number {
  const base = Math.round(Math.max(0, amountFcfa))
  return base + computeWaveFee(base)
}

export function buildWavePayUrl(amountFcfa?: number): string {
  const rawBase = ((import.meta.env.VITE_WAVE_PAY_URL as string | undefined) ?? '').trim() || DEFAULT_WAVE_PAY_URL
  try {
    const url = new URL(rawBase)
    if (amountFcfa !== undefined && amountFcfa > 0) {
      url.searchParams.set('amount', String(Math.round(amountFcfa)))
    }
    return url.toString()
  } catch {
    if (amountFcfa !== undefined && amountFcfa > 0) {
      const sep = rawBase.includes('?') ? '&' : '?'
      return `${rawBase}${sep}amount=${Math.round(amountFcfa)}`
    }
    return rawBase
  }
}
