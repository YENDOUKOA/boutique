import { useCallback, useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { deleteLocality, listLocalities, saveLocality, type AdminLocality } from './api'
import { btnGhost, btnPrimary, errorBox, input, inputBase, panel } from './ui'

interface Draft { id?: string; name: string; fee: string; is_active: boolean }

export function LocalitiesPage() {
  const [rows, setRows] = useState<AdminLocality[]>([])
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [adding, setAdding] = useState<Draft>({ name: '', fee: '', is_active: true })
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try { setRows(await listLocalities()); setDrafts({}); setError(null) }
    catch (e) { setError(e instanceof Error ? e.message : 'Erreur de chargement.') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  const draftOf = (l: AdminLocality): Draft => drafts[l.id] ?? { id: l.id, name: l.name, fee: String(l.delivery_fee), is_active: l.is_active }
  const dirty = (l: AdminLocality) => {
    const d = drafts[l.id]
    return Boolean(d) && (d.name !== l.name || d.fee !== String(l.delivery_fee) || d.is_active !== l.is_active)
  }

  async function save(d: Draft, reset?: () => void) {
    setError(null)
    try {
      await saveLocality({ id: d.id, name: d.name, delivery_fee: Number(d.fee.replace(/\s/g, '')), is_active: d.is_active })
      reset?.()
      await load()
    } catch (e) { setError(e instanceof Error ? e.message : 'Enregistrement impossible.') }
  }

  async function remove(l: AdminLocality) {
    if (!window.confirm(`Supprimer « ${l.name} » ? Si des commandes l’utilisent déjà, désactivez-la plutôt.`)) return
    setError(null)
    try { await deleteLocality(l.id); await load() }
    catch (e) { setError(e instanceof Error ? e.message : 'Suppression impossible.') }
  }

  return (
    <div>
      <h1 className="mb-1 font-display text-2xl font-bold">Livraison</h1>
      <p className="mb-5 text-sm text-muted">Les localités proposées aux clients et leurs frais. Les commandes déjà passées gardent le tarif d’origine.</p>
      {error && <p role="alert" className={`${errorBox} mb-3`}>{error}</p>}
      {loading && <p className="text-muted">Chargement…</p>}

      <ul className={`${panel} divide-y divide-line overflow-hidden`}>
        {rows.map((l) => {
          const d = draftOf(l)
          return (
            <li key={l.id} className="flex flex-wrap items-center gap-3 p-3">
              <input value={d.name} onChange={(e) => setDrafts((s) => ({ ...s, [l.id]: { ...d, name: e.target.value } }))} aria-label="Nom de la localité" className={`${inputBase} min-w-44 flex-1`} />
              <div className="flex shrink-0 items-center gap-1">
                <input inputMode="numeric" value={d.fee} onChange={(e) => setDrafts((s) => ({ ...s, [l.id]: { ...d, fee: e.target.value } }))} aria-label={`Frais de livraison ${l.name}`} className={`${inputBase} w-24 shrink-0 text-right`} />
                <span className="text-sm text-muted">FCFA</span>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={d.is_active} onChange={(e) => setDrafts((s) => ({ ...s, [l.id]: { ...d, is_active: e.target.checked } }))} className="h-4 w-4 accent-leaf" /> Active
              </label>
              <button type="button" disabled={!dirty(l)} onClick={() => save(d)} className={btnPrimary}>Enregistrer</button>
              <button type="button" onClick={() => remove(l)} aria-label={`Supprimer ${l.name}`} className="rounded-full p-2 text-muted hover:bg-line/60"><Trash2 className="h-4 w-4" /></button>
            </li>
          )
        })}
        {!loading && rows.length === 0 && <li className="p-6 text-center text-muted">Aucune localité. Ajoutez la première ci-dessous.</li>}
      </ul>

      <form
        onSubmit={(e) => { e.preventDefault(); save(adding, () => setAdding({ name: '', fee: '', is_active: true })) }}
        className={`${panel} mt-5 flex flex-wrap items-end gap-3 p-4`}
      >
        <label className="min-w-48 flex-1 text-sm"><span className="mb-1 block font-medium">Nouvelle localité</span>
          <input required value={adding.name} onChange={(e) => setAdding({ ...adding, name: e.target.value })} placeholder="Abidjan - Marcory" className={input} /></label>
        <label className="text-sm"><span className="mb-1 block font-medium">Frais (FCFA)</span>
          <input required inputMode="numeric" value={adding.fee} onChange={(e) => setAdding({ ...adding, fee: e.target.value })} placeholder="1500" className={`${inputBase} w-28`} /></label>
        <button type="submit" className={btnGhost}>Ajouter</button>
      </form>
    </div>
  )
}
