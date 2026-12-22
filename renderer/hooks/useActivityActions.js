import { useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { useDataActions } from '../DataStore.jsx'
import { useToast } from '../appContext.js'
import { activitiesApi } from '../api/activities.js'

// Kalenderexport und Löschen nach Rückfrage.
export function useActivityActions(onError) {
  const showToast = useToast()
  const { changed, removeItem } = useDataActions()
  const [confirmItem, setConfirmItem] = useState(null)

  const exportIcs = async id => {
    try {
      const res = await activitiesApi.exportActivityIcs(id)
      if (res?.ok) showToast('Kalenderdatei gespeichert')
    } catch (e) {
      onError(userMessage(e))
    }
  }

  const confirmDelete = async () => {
    try {
      await activitiesApi.deleteActivity(confirmItem.id)
      setConfirmItem(null)
      removeItem('activities', confirmItem.id)
      changed('activity')
      showToast('Aktivität gelöscht')
    } catch (err) {
      onError(userMessage(err))
    }
  }

  return { confirmItem, setConfirmItem, exportIcs, confirmDelete }
}
