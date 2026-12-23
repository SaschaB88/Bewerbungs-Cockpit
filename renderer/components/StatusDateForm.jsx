import React, { useId } from 'react'
import { todayDayString } from '../lib/format.js'

export default function StatusDateForm({ app, draft, setDraft, offerArchive, onSubmit }) {
  // Die Komponente steht mehrfach in der Tabelle, daher eine eigene ID je Zeile.
  const archiveId = useId()
  return (
    <form className="status-date-form" onSubmit={onSubmit}>
      <div className="status-date-field">
        <span>Wechsel am</span>
        <input
          type="date"
          value={draft.date}
          max={todayDayString()}
          required
          aria-label={`Datum des Statuswechsels für ${app.company}`}
          onChange={e => setDraft(d => ({ ...d, date: e.target.value }))}
        />
      </div>
      {offerArchive && (
        <label htmlFor={archiveId} className="status-date-archive">
          <input id={archiveId} type="checkbox" checked={draft.archive} onChange={e => setDraft(d => ({ ...d, archive: e.target.checked }))} />
          Archivieren
        </label>
      )}
      <span className="status-date-actions">
        <button type="submit" className="btn btn-primary btn-small">
          Übernehmen
        </button>
        <button type="button" className="btn btn-ghost btn-small" onClick={() => setDraft(null)}>
          Abbrechen
        </button>
      </span>
    </form>
  )
}
