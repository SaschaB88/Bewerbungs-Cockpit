import { useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { useDataActions } from '../DataStore.jsx'
import { useToast } from '../appContext.js'
import { applicationsApi } from '../api/applications.js'
import { trashApi } from '../api/trash.js'
import { UNDO_DURATION_MS } from '../lib/undo.js'

// Löschen mit Rückfrage (was geht mit?) und "Rückgängig" im Toast.
export function useDeleteApplication(onError, onDeleted) {
  const showToast = useToast()
  const { changed, removeItem } = useDataActions()
  const [item, setItem] = useState(null)
  // { id, loading, message } – what else gets deleted together with item
  const [impact, setImpact] = useState(null)

  const ask = async next => {
    setItem(next)
    setImpact({ id: next.id, loading: true, message: null })
    let message
    try {
      const res = await applicationsApi.getApplicationDeleteImpact(next.id)
      message = res ? res.message : null
    } catch {
      // Counts unavailable: still warn that dependent records go with it.
      message = 'Zugehörige Aktivitäten und Dokumente werden dabei ebenfalls gelöscht. Kontakte bleiben erhalten.'
    }
    setImpact(prev => (prev && prev.id === next.id ? { ...prev, loading: false, message } : prev))
  }

  // "Rückgängig" holt die Bewerbung aus dem Papierkorb.
  const undo = async deleted => {
    try {
      const res = await trashApi.restoreApplication(deleted.id)
      changed('application')
      showToast(
        res && res.changes ? `Bewerbung „${deleted.company}“ wiederhergestellt` : 'Die Bewerbung ist nicht mehr im Papierkorb.',
        res && res.changes ? 'success' : 'error',
      )
    } catch (e) {
      showToast(userMessage(e), 'error')
    }
  }

  const close = () => {
    setItem(null)
    setImpact(null)
  }

  const confirm = async () => {
    try {
      await applicationsApi.deleteApplication(item.id)
      close()
      removeItem('applications', item.id)
      changed('application')
      onDeleted?.()
      showToast(`Bewerbung „${item.company}“ gelöscht`, 'info', {
        duration: UNDO_DURATION_MS,
        action: { label: 'Rückgängig', onClick: () => undo(item) },
      })
    } catch (e) {
      onError(userMessage(e))
    }
  }

  return { item, impact, ask, close, confirm }
}
