import { useEffect, useRef, useState } from 'react'
import { LogOut, Package, Shield, ShoppingBag, User } from 'lucide-react'
import { initialsOf, useAuth } from '../features/auth/AuthContext'
import type { AuthMode } from '../features/auth/AuthModal'
import { useIsAdmin } from '../admin/useIsAdmin'

interface Props {
  cartCount: number
  onOpenCart: () => void
  onOpenAuth: (mode: AuthMode) => void
}

/** Une fois connecté, le bouton de connexion disparaît : il est remplacé par les initiales du client. */
export function Header({ cartCount, onOpenCart, onOpenAuth }: Props) {
  const { user, signOut } = useAuth()
  const { isAdmin } = useIsAdmin()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent) return e.key === 'Escape' && setMenuOpen(false)
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [menuOpen])

  return (
    <header className="sticky top-0 z-30 border-b border-line/80 bg-cream/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <a href="#/" className="inline-flex items-center gap-2 font-display text-xl font-bold tracking-tight text-leaf">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-leaf text-white shadow-xs">
            <ShoppingBag className="h-4 w-4" />
          </span>
          Boutique CI
        </a>

        <div className="flex items-center gap-2">
          {user && (
            <a
              href="#/commandes"
              aria-label="Mes commandes"
              title="Mes commandes"
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/90 px-3 py-2 text-xs font-semibold text-ink transition hover:border-leaf hover:text-leaf sm:text-sm"
            >
              <Package className="h-4 w-4 text-leaf" />
              <span className="hidden sm:inline">Mes commandes</span>
            </a>
          )}
          {user && (
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Panier, ${cartCount} article${cartCount > 1 ? 's' : ''}`}
              className="relative rounded-full p-2.5 hover:bg-line/60"
            >
              <ShoppingBag className="h-5 w-5" />
              {cartCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-sun px-1 text-xs font-bold text-ink">
                  {cartCount}
                </span>
              )}
            </button>
          )}

          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label={`Compte de ${user.firstName} ${user.lastName}`}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-leaf text-sm font-bold text-white hover:bg-leaf/90"
              >
                {initialsOf(user)}
              </button>
              {menuOpen && (
                <div role="menu" className="anim-fade-in absolute right-0 mt-2 w-60 rounded-xl border border-line bg-white p-2 shadow-lg">
                  <div className="px-3 py-2">
                    <p className="font-semibold">{user.firstName} {user.lastName}</p>
                    <p className="truncate text-sm text-muted">
                      {user.phone
                        ? user.phone.replace(/^\+225(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/, '+225 $1 $2 $3 $4 $5')
                        : user.email}
                    </p>
                  </div>
                  <a href="#/commandes" role="menuitem" onClick={() => setMenuOpen(false)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-line/60">
                    <Package className="h-4 w-4 text-muted" /> Mes commandes
                  </a>
                  <a href="#/compte" role="menuitem" onClick={() => setMenuOpen(false)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-line/60">
                    <User className="h-4 w-4 text-muted" /> Mon compte
                  </a>
                  {isAdmin && (
                    <a href="#/admin/produits" role="menuitem" onClick={() => setMenuOpen(false)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-leaf hover:bg-leaf-soft/70">
                      <Shield className="h-4 w-4" /> Administration
                    </a>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setMenuOpen(false); signOut() }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-line/60"
                  >
                    <LogOut className="h-4 w-4" /> Se déconnecter
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <button type="button" onClick={() => onOpenAuth('signin')} className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-line/60">
                Connexion
              </button>
              <button type="button" onClick={() => onOpenAuth('signup')} className="rounded-lg bg-leaf px-4 py-2 text-sm font-semibold text-white hover:bg-leaf/90">
                Inscription
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
