import { useEffect, useState } from 'react'
import { isSentStatus } from '../../src/statusRules.mjs'
import { userMessage } from '../../src/userMessage.mjs'
import { useDataActions } from '../DataStore.jsx'
import { todayDayString } from '../lib/format.js'
import { applicationsApi } from '../api/applications.js'

export function useStatusChange(app) {
  const { changed } = useDataActions()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  // Gewählter Status, bis die Tabelle neu geladen ist. Ohne das springt die
  // Auswahl während des Speicherns sichtbar auf den alten Wert zurück.
  const [pending, setPending] = useState(null)
  // Gewählter, noch nicht bestätigter Wechsel: { status, date }.
  const [draft, setDraft] = useState(null)
  const shown = draft ? draft.status : pending || app.status

  useEffect(() => {
    setPending(null)
  }, [app.status])

  function choose(next) {
    if (!next || next === (pending || app.status)) return
    setError(null)
    setDraft({ status: next, date: todayDayString() })
  }

  async function applyChange(e) {
    e.preventDefault()
    if (!draft || !draft.date) return
    const { status: next, date } = draft
    setDraft(null)
    setPending(next)
    setSaving(true)
    setError(null)
    try {
      const payload = { id: app.id, status: next, status_changed_at: date }
      if (!isSentStatus(app.status) && isSentStatus(next) && !app.applied_at) payload.applied_at = date
      await applicationsApi.updateApplication(payload)
      changed('application')
    } catch (err) {
      setPending(null)
      setError(userMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return { saving, error, draft, setDraft, shown, choose, applyChange }
}
