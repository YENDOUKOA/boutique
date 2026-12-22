import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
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

/** Panier local par compte (provisoire). Il sera relié aux tables carts/cart_items avec l'authentification réelle. */
export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  // Source de vérité en mémoire (ref) : les mises à jour restent pures et ne s'appliquent jamais deux fois.
  const store = useRef<Record<string, CartLine[]>>({})
  const [version, setVersion] = useState(0)
  const get = (uid: string) => (store.current[uid] ??= readCart(uid))
  const lines = user ? get(user.id) : []

  const value = useMemo<CartState>(() => {
    const update = (fn: (l: CartLine[]) => CartLine[]) => {
      if (!user) return
      const next = fn(get(user.id))
      store.current[user.id] = next
      writeCart(user.id, next)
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
              ? { ...l, ...line, quantity: Math.min(l.quantity + qty, line.stock) }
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
  }, [user, version])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useCart() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useCart doit être utilisé dans <CartProvider>')
  return v
}
