import { useEffect, useState } from 'react'
import { FINAL_STATUSES, isSentStatus } from '../../src/statusRules.mjs'
import { userMessage } from '../../src/userMessage.mjs'
import { useDataActions } from '../DataStore.jsx'
import { useToast } from '../appContext.js'
import { todayDayString } from '../lib/format.js'
import { showArchivedToast } from '../lib/archivedToast.js'
import { applicationsApi } from '../api/applications.js'

export function useStatusChange(app) {
  const { changed } = useDataActions()
  const showToast = useToast()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  // Gewählter Status, bis die Tabelle neu geladen ist. Ohne das springt die
  // Auswahl während des Speicherns sichtbar auf den alten Wert zurück.
  const [pending, setPending] = useState(null)
  // Gewählter, noch nicht bestätigter Wechsel: { status, date, archive }.
  const [draft, setDraft] = useState(null)
  const shown = draft ? draft.status : pending || app.status
  // Bei einem Endstand lässt sich die Bewerbung gleich mit archivieren (B2-10).
  const offerArchive = Boolean(draft) && !app.archived && FINAL_STATUSES.includes(draft.status)

  useEffect(() => {
    setPending(null)
  }, [app.status])

  function choose(next) {
    if (!next || next === (pending || app.status)) return
    setError(null)
    setDraft({ status: next, date: todayDayString(), archive: false })
  }

  async function applyChange(e) {
    e.preventDefault()
    if (!draft || !draft.date) return
    const { status: next, date } = draft
    const archive = offerArchive && draft.archive
    setDraft(null)
    setPending(next)
    setSaving(true)
    setError(null)
    try {
      const payload = { id: app.id, status: next, status_changed_at: date }
      if (!isSentStatus(app.status) && isSentStatus(next) && !app.applied_at) payload.applied_at = date
      // In derselben Änderung: Status und Archiv-Flag werden zusammen gespeichert.
      if (archive) payload.archived = true
      await applicationsApi.updateApplication(payload)
      changed('application')
      if (archive) showArchivedToast({ ids: [app.id], message: '1 Bewerbung archiviert', showToast, changed })
    } catch (err) {
      setPending(null)
      setError(userMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return { saving, error, draft, setDraft, shown, offerArchive, choose, applyChange }
}
