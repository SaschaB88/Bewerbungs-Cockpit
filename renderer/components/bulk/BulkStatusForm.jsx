import React, { useState } from 'react'
import { todayDayString } from '../../lib/format.js'
import { plural } from '../../lib/counts.js'
import { FINAL_STATUSES } from '../../../src/statusRules.mjs'

export default function BulkStatusForm({ selected, statusOptions, busy, run, allArchived, setStatusAndArchive }) {
  const [status, setStatus] = useState('')
  const [date, setDate] = useState(todayDayString())
  const [archive, setArchive] = useState(false)
  // Nur bei einem Endstand und wenn noch etwas zu archivieren ist (B2-10).
  const offerArchive = !allArchived && FINAL_STATUSES.includes(status)

  // Jeder neu gewählte Status beginnt ohne Häkchen.
  const chooseStatus = value => {
    setStatus(value)
    setArchive(false)
  }

  const applyStatus = e => {
    e.preventDefault()
    if (!status || !date) return
    const label = (statusOptions.find(o => o.value === status) || {}).label || status
    const change = { status, status_changed_at: date }
    const message = () => `Status von ${plural(selected.length, 'Bewerbung', 'Bewerbungen')} auf „${label}“ gesetzt`
    if (offerArchive && archive) setStatusAndArchive(change, selected, () => `${message()} und archiviert`)
    else
      run(
        change,
        selected.map(a => a.id),
        message,
      )
    chooseStatus('')
  }

  return (
    <form className="bulk-group" onSubmit={applyStatus}>
      <label htmlFor="bulk-status" className="sr-only">
        Neuer Status für die Auswahl
      </label>
      <select id="bulk-status" value={status} onChange={e => chooseStatus(e.target.value)} disabled={busy}>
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
      {offerArchive && (
        <label htmlFor="bulk-status-archive" className="bulk-archive">
          <input id="bulk-status-archive" type="checkbox" checked={archive} onChange={e => setArchive(e.target.checked)} disabled={busy} />
          Auch archivieren
        </label>
      )}
      <button type="submit" className="btn btn-small" disabled={busy || !status || !date}>
        Status setzen
      </button>
    </form>
  )
}
