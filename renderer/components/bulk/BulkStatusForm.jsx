import React, { useState } from 'react'
import { todayDayString } from '../../lib/format.js'
import { plural } from '../../lib/counts.js'

export default function BulkStatusForm({ selected, statusOptions, busy, run }) {
  const [status, setStatus] = useState('')
  const [date, setDate] = useState(todayDayString())

  const applyStatus = e => {
    e.preventDefault()
    if (!status || !date) return
    const label = (statusOptions.find(o => o.value === status) || {}).label || status
    run(
      { status, status_changed_at: date },
      selected.map(a => a.id),
      () => `Status von ${plural(selected.length, 'Bewerbung', 'Bewerbungen')} auf „${label}“ gesetzt`,
    )
    setStatus('')
  }

  return (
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
  )
}
