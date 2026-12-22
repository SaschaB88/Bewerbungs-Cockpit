import { useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { useDataActions } from '../DataStore.jsx'
import { useToast } from '../appContext.js'
import { applicationsApi } from '../api/applications.js'
import { plural } from '../lib/counts.js'
import { UNDO_DURATION_MS } from '../lib/undo.js'

export function useBulkActions(selected, onClear) {
  const { changed } = useDataActions()
  const showToast = useToast()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const allArchived = selected.length > 0 && selected.every(a => a.archived === true)

  async function run(change, ids, successMessage, undo) {
    setBusy(true)
    setError(null)
    try {
      const res = await applicationsApi.bulkUpdateApplications({ ids, change })
      changed('application')
      onClear()
      const options = undo ? { duration: UNDO_DURATION_MS, action: { label: 'Rückgängig', onClick: undo } } : undefined
      showToast(successMessage(res), 'success', options)
    } catch (e) {
      // Nichts wurde geändert (alles oder nichts); die Auswahl bleibt stehen.
      setError(userMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const archive = () => {
    const target = !allArchived
    // Nur die, die sich wirklich ändern; so geht "Rückgängig" auch nur dorthin zurück.
    const ids = selected.filter(a => (a.archived === true) !== target).map(a => a.id)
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

  return { busy, error, allArchived, run, archive }
}
