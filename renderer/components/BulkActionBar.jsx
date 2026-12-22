import React, { useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { useDataActions } from '../DataStore.jsx'
import { useToast } from '../appContext.js'
import { todayDayString } from '../lib/format.js'
import { applicationsApi } from '../api/applications.js'

// Sammelaktionen für die in der Liste angehakten Bewerbungen (Review 2, F9):
// Archivieren/Dearchivieren, Status setzen (mit Datum des Wechsels) und Tag
// hinzufügen. Jede Aktion läuft im Hauptprozess als eine Transaktion: Gelingt
// sie nicht für alle, ändert sich nichts.
const UNDO_DURATION_MS = 10000

function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`
}

export default function BulkActionBar({ selected, statusOptions, tagOptions = [], onClear }) {
  const { changed } = useDataActions()
  const showToast = useToast()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [status, setStatus] = useState('')
  const [date, setDate] = useState(todayDayString())
  const [tag, setTag] = useState('')
  const count = selected.length
  const allArchived = count > 0 && selected.every(a => a.archived === true)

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

  const applyStatus = e => {
    e.preventDefault()
    if (!status || !date) return
    const label = (statusOptions.find(o => o.value === status) || {}).label || status
    run(
      { status, status_changed_at: date },
      selected.map(a => a.id),
      () => `Status von ${plural(count, 'Bewerbung', 'Bewerbungen')} auf „${label}“ gesetzt`,
    )
    setStatus('')
  }

  const applyTag = e => {
    e.preventDefault()
    const name = tag.trim()
    if (!name) return
    run(
      { add_tag: name },
      selected.map(a => a.id),
      () => `Tag „${name}“ zu ${plural(count, 'Bewerbung', 'Bewerbungen')} hinzugefügt`,
    )
    setTag('')
  }

  return (
    <div className="bulk-bar" role="region" aria-label="Sammelaktionen">
      <strong aria-live="polite">{plural(count, 'Bewerbung', 'Bewerbungen')} ausgewählt</strong>
      <button type="button" className="btn btn-small" disabled={busy} onClick={archive}>
        {allArchived ? 'Dearchivieren' : 'Archivieren'}
      </button>
      <form className="bulk-group" onSubmit={applyStatus}>
        <label htmlFor="bulk-status" className="sr-only">
          Neuer Status für die Auswahl
        </label>
        <select id="bulk-status" value={status} onChange={e => setStatus(e.target.value)} disabled={busy}>
          <option value="">Status wählen …</option>
          {statusOptions.map(o => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <label htmlFor="bulk-status-date" className="sr-only">
          Datum des Statuswechsels
        </label>
        <input id="bulk-status-date" type="date" value={date} max={todayDayString()} required onChange={e => setDate(e.target.value)} disabled={busy} />
        <button type="submit" className="btn btn-small" disabled={busy || !status || !date}>
          Status setzen
        </button>
      </form>
      <form className="bulk-group" onSubmit={applyTag}>
        <label htmlFor="bulk-tag" className="sr-only">
          Tag für die Auswahl
        </label>
        <input id="bulk-tag" list="bulk-tag-options" value={tag} maxLength={40} placeholder="Tag …" onChange={e => setTag(e.target.value)} disabled={busy} />
        <datalist id="bulk-tag-options">
          {tagOptions.map(t => (
            <option key={t.id} value={t.name} />
          ))}
        </datalist>
        <button type="submit" className="btn btn-small" disabled={busy || !tag.trim()}>
          Tag hinzufügen
        </button>
      </form>
      <button type="button" className="btn btn-ghost btn-small" disabled={busy} onClick={onClear}>
        Auswahl aufheben
      </button>
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
    </div>
  )
}
