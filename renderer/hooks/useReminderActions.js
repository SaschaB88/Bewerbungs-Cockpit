import React from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { useDataActions } from '../DataStore.jsx'
import { useToast } from '../appContext.js'
import { UNDO_DURATION_MS } from '../lib/undo.js'
import { activitiesApi } from '../api/activities.js'
import { dashboardApi } from '../api/dashboard.js'

// Kalenderexport, Abhaken/Verschieben der Nachfass-Erinnerungen und Vermerk zum
// Reisekosten-Antrag.
export function useReminderActions() {
  const showToast = useToast()
  const { changed } = useDataActions()
  const [busyKey, setBusyKey] = React.useState(null)

  async function exportIcs(item) {
    try {
      const res = await activitiesApi.exportActivityIcs(item.activity_id)
      if (res?.ok) showToast(`Kalenderdatei gespeichert: ${res.path}`)
    } catch (err) {
      showToast(userMessage(err), 'error')
    }
  }

  async function act(item, action) {
    setBusyKey(item.key)
    try {
      await dashboardApi.actOnReminder({ applicationId: item.application_id, action })
      changed('activity')
      changed('application')
      showToast(action === 'done' ? `Nachfassen bei ${item.company} erledigt` : `Nachfassen bei ${item.company} verschoben`)
    } catch (err) {
      showToast(userMessage(err), 'error')
    } finally {
      setBusyKey(null)
    }
  }

  // value: 'requested' | 'not_needed' | null (wieder offen)
  async function setCostRequest(item, value) {
    setBusyKey(item.key)
    try {
      await activitiesApi.updateActivity({ id: item.activity_id, cost_request: value })
      changed('activity')
      if (!value) return
      const text = value === 'requested' ? `Reisekosten für ${item.company} als beantragt vermerkt` : `Kein Reisekosten-Antrag für ${item.company} nötig`
      showToast(text, 'success', { duration: UNDO_DURATION_MS, action: { label: 'Rückgängig', onClick: () => setCostRequest(item, null) } })
    } catch (err) {
      showToast(userMessage(err), 'error')
    } finally {
      setBusyKey(null)
    }
  }

  return { busyKey, act, exportIcs, setCostRequest }
}
