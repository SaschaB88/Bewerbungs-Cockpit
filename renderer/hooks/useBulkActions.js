import { useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { useDataActions } from '../DataStore.jsx'
import { useToast } from '../appContext.js'
import { applicationsApi } from '../api/applications.js'
import { plural } from '../lib/counts.js'
import { UNDO_DURATION_MS } from '../lib/undo.js'
import { showArchivedToast } from '../lib/archivedToast.js'

export function useBulkActions(selected, onClear) {
  const { changed } = useDataActions()
  const showToast = useToast()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const allArchived = selected.length > 0 && selected.every(a => a.archived === true)

  async function run(change, ids, successMessage, undo, newlyArchived) {
    setBusy(true)
    setError(null)
    try {
      const res = await applicationsApi.bulkUpdateApplications({ ids, change })
      changed('application')
      onClear()
      const options = undo ? { duration: UNDO_DURATION_MS, action: { label: 'Rückgängig', onClick: undo } } : undefined
      if (newlyArchived) showArchivedToast({ ids: newlyArchived, message: successMessage(res), showToast, changed })
      else showToast(successMessage(res), 'success', options)
    } catch (e) {
      // Nichts wurde geändert (alles oder nichts); die Auswahl bleibt stehen.
      setError(userMessage(e))
    } finally {
      setBusy(false)
    }
  }

  // Statuswechsel auf einen Endstand, der zugleich archiviert (B2-10).
  // "Dearchivieren" im Toast nimmt nur das Archivieren zurück, nicht den Status.
  const setStatusAndArchive = (change, items, successMessage) => {
    const ids = items.map(a => a.id)
    const newlyArchived = items.filter(a => a.archived !== true).map(a => a.id)
    return run({ ...change, archive: true }, ids, successMessage, undefined, newlyArchived)
  }

  // Auch für die Zeilenaktion der Liste (B2-2), ohne Auswahl.
  const archiveItems = items => {
    const target = !items.every(a => a.archived === true)
    // Nur die, die sich wirklich ändern; so geht "Rückgängig" auch nur dorthin zurück.
    const ids = items.filter(a => (a.archived === true) !== target).map(a => a.id)
    return run(
      { archived: target },
      ids,
      () => `${plural(ids.length, 'Bewerbung', 'Bewerbungen')} ${target ? 'archiviert' : 'dearchiviert'}`,
      async () => {
        try {
          await applicationsApi.bulkUpdateApplications({ ids, change: { archived: !target } })
          changed('application')
          showToast(`${plural(ids.length, 'Bewerbung', 'Bewerbungen')} ${target ? 'wiederhergestellt' : 'erneut archiviert'}`)
        } catch (e) {
          showToast(userMessage(e), 'error')
        }
      },
    )
  }

  const archive = () => archiveItems(selected)

  return { busy, error, allArchived, run, archive, archiveItems, setStatusAndArchive }
}
