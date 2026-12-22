import { useCallback, useEffect, useMemo, useState } from 'react'
import { listProducts, setStock, type AdminProduct } from './api'
import { errorBox, input, inputBase, panel } from './ui'

interface Row { variantId: string; product: string; label: string; sku: string; stock: number }

export function StockPage() {
  const [products, setProducts] = useState<AdminProduct[]>([])
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState<Record<string, boolean>>({})
  const [q, setQ] = useState('')
  const [onlyLow, setOnlyLow] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try { setProducts(await listProducts()); setError(null) }
    catch (e) { setError(e instanceof Error ? e.message : 'Erreur de chargement.') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  const rows: Row[] = useMemo(
    () => products.flatMap((p) => p.product_variants.map((v) => ({
      variantId: v.id, product: p.name, sku: v.sku, stock: v.stock_quantity,
      label: [v.size_label, v.color_label].filter(Boolean).join(' / ') || 'Standard',
    }))),
    [products],
  )
  const shown = rows.filter((r) =>
    (r.product + ' ' + r.label + ' ' + r.sku).toLowerCase().includes(q.trim().toLowerCase()) && (!onlyLow || r.stock <= 3))

  async function commit(r: Row) {
    const raw = drafts[r.variantId]
    if (raw === undefined || raw === String(r.stock)) return
    const n = Number(raw)
    if (raw.trim() === '' || !Number.isInteger(n) || n < 0) {
      setError('Le stock doit être un nombre entier positif ou nul.')
      setDrafts((d) => { const { [r.variantId]: _, ...rest } = d; return rest })
      return
    }
    try {
      await setStock(r.variantId, n)
      setProducts((ps) => ps.map((p) => ({ ...p, product_variants: p.product_variants.map((v) => (v.id === r.variantId ? { ...v, stock_quantity: n } : v)) })))
      setDrafts((d) => { const { [r.variantId]: _, ...rest } = d; return rest })
      setSaved((s) => ({ ...s, [r.variantId]: true }))
      window.setTimeout(() => setSaved((s) => ({ ...s, [r.variantId]: false })), 1800)
      setError(null)
    } catch (e) { setError(e instanceof Error ? e.message : 'Erreur.') }
  }

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="font-display text-2xl font-bold">Stock</h1>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
          <label className="flex shrink-0 items-center gap-2 text-sm">
            <input type="checkbox" checked={onlyLow} onChange={(e) => setOnlyLow(e.target.checked)} className="h-4 w-4 accent-leaf" />
            Stock faible (3 ou moins)
          </label>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher…" aria-label="Rechercher" className={`${input} sm:w-56`} />
        </div>
      </div>
      <p className="mb-3 text-sm text-muted">Modifiez un nombre puis appuyez sur Entrée ou quittez la case : l’enregistrement est immédiat.</p>
      {error && <p role="alert" className={`${errorBox} mb-3`}>{error}</p>}
      {loading && <p className="text-muted">Chargement…</p>}
      {!loading && shown.length === 0 && <p className="rounded-2xl border border-dashed border-line bg-white/90 p-8 text-center text-muted">Aucune variante à afficher.</p>}

      <ul className={`${panel} divide-y divide-line overflow-hidden`}>
        {shown.map((r) => (
          <li key={r.variantId} className="flex items-center justify-between gap-3 p-3 sm:p-4">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-ink">{r.product}</p>
              <p className="truncate text-xs text-muted sm:text-sm">
                {r.label} · <span className="font-mono text-xs">{r.sku}</span>
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {saved[r.variantId] && <span className="text-xs font-semibold text-leaf sm:text-sm">OK</span>}
              <input
                inputMode="numeric"
                aria-label={`Stock de ${r.product}, ${r.label}`}
                value={drafts[r.variantId] ?? String(r.stock)}
                onChange={(e) => setDrafts((d) => ({ ...d, [r.variantId]: e.target.value }))}
                onBlur={() => commit(r)}
                onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                className={`${inputBase} w-20 shrink-0 text-center font-semibold ${r.stock <= 0 ? 'border-alert text-alert' : r.stock <= 3 ? 'border-sun' : ''}`}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
