import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAuth } from '../auth/AuthContext'

export interface CartLine {
  variantId: string
  productId: string
  name: string
  label: string
  unitPrice: number
  quantity: number
  stock: number
  image?: string
}

interface CartState {
  lines: CartLine[]
  count: number
  subtotal: number
  add: (line: Omit<CartLine, 'quantity'>, qty?: number) => void
  setQuantity: (variantId: string, qty: number) => void
  remove: (variantId: string) => void
  clear: () => void
}

const GUEST_UID = 'guest'
const key = (uid: string) => `boutique_ci_cart_${uid}`
function readCart(uid: string): CartLine[] {
  try {
    return JSON.parse(localStorage.getItem(key(uid)) ?? '[]') as CartLine[]
  } catch {
    return []
  }
}
function writeCart(uid: string, lines: CartLine[]) {
  try {
    localStorage.setItem(key(uid), JSON.stringify(lines))
  } catch {
    /* ignoré */
  }
}

const Ctx = createContext<CartState | null>(null)

/** Panier local par compte (et panier invité fusionné automatiquement à la connexion). */
export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const activeUid = user ? user.id : GUEST_UID
  // Source de vérité en mémoire (ref) : les mises à jour restent pures et ne s'appliquent jamais deux fois.
  const store = useRef<Record<string, CartLine[]>>({})
  const [version, setVersion] = useState(0)
  const get = (uid: string) => (store.current[uid] ??= readCart(uid))

  // À la connexion, fusionne le panier invité dans le panier du compte.
  useEffect(() => {
    if (!user) return
    const guestLines = get(GUEST_UID)
    if (guestLines.length === 0) return
    const merged = [...get(user.id)]
    for (const gl of guestLines) {
      const idx = merged.findIndex((l) => l.variantId === gl.variantId)
      if (idx === -1) merged.push({ ...gl, quantity: Math.min(gl.quantity, gl.stock) })
      else merged[idx] = { ...merged[idx], ...gl, quantity: Math.min(merged[idx].quantity + gl.quantity, gl.stock) }
    }
    store.current[user.id] = merged
    writeCart(user.id, merged)
    store.current[GUEST_UID] = []
    writeCart(GUEST_UID, [])
    setVersion((v) => v + 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  const lines = get(activeUid)

  const value = useMemo<CartState>(() => {
    const update = (fn: (l: CartLine[]) => CartLine[]) => {
      const next = fn(get(activeUid))
      store.current[activeUid] = next
      writeCart(activeUid, next)
      setVersion((v) => v + 1)
    }
    return {
      lines,
      count: lines.reduce((n, l) => n + l.quantity, 0),
      subtotal: lines.reduce((n, l) => n + l.unitPrice * l.quantity, 0),
      add: (line, qty = 1) =>
        update((cur) => {
          const existing = cur.find((l) => l.variantId === line.variantId)
          if (!existing) return [...cur, { ...line, quantity: Math.min(qty, line.stock) }]
          return cur.map((l) =>
            l.variantId === line.variantId
              ? { ...l, ...line, quantity: Math.min(l.quantity + qty, l.stock) }
              : l,
          )
        }),
      setQuantity: (variantId, qty) =>
        update((cur) =>
          cur.map((l) => (l.variantId === variantId ? { ...l, quantity: Math.max(1, Math.min(qty, l.stock)) } : l)),
        ),
      remove: (variantId) => update((cur) => cur.filter((l) => l.variantId !== variantId)),
      clear: () => update(() => []),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeUid, version])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useCart() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useCart doit être utilisé dans <CartProvider>')
  return v
}
