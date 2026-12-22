import { useState } from 'react'

// Auswahl für Sammelaktionen (F9). Es zählen nur Zeilen, die gerade sichtbar
// sind: Wer den Filter ändert, soll nichts Verstecktes mitändern.
export function useSelection(visible) {
  const [selectedIds, setSelectedIds] = useState(() => new Set())
  const selected = visible.filter(a => selectedIds.has(a.id))
  const allSelected = visible.length > 0 && selected.length === visible.length
  const toggle = id =>
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const toggleAll = () => setSelectedIds(allSelected ? new Set() : new Set(visible.map(a => a.id)))
  const clear = () => setSelectedIds(new Set())
  return { selectedIds, selected, allSelected, toggle, toggleAll, clear }
}
