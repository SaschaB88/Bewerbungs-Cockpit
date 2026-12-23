import React from 'react'
import { useStatusChange } from '../hooks/useStatusChange.js'
import StatusDateForm from './StatusDateForm.jsx'
import ErrorMessage from './ErrorMessage.jsx'

// Schnelländerung des Status direkt in der Tabelle (Review Punkt 8).
// Nach der Auswahl fragt eine Zeile das Datum des Wechsels ab (F2, Standard
// heute), damit z. B. eine Absage von vor fünf Tagen richtig in Zeitstrahl und
// "Ø Tage bis Antwort" landet. Verlässt eine Bewerbung "Geplant" ohne
// Bewerbungsdatum, wird dieses Datum auch als Bewerbungsdatum eingetragen.
// disabled: während die Bewerbung im Formular bearbeitet wird, damit Tabelle
// und Formular den Status nicht gegeneinander ändern.
export default function StatusQuickSelect({ app, options, disabled = false }) {
  const { saving, error, draft, setDraft, shown, offerArchive, choose, applyChange } = useStatusChange(app)
  const label = (options.find(o => o.value === shown) || {}).label || shown
  return (
    <div className="status-cell" onClick={e => e.stopPropagation()}>
      <select
        className={`badge status-select status-${shown}`}
        aria-label={`Status für ${app.company} ändern`}
        title={disabled ? 'Status im Formular unten ändern' : `Status: ${label}`}
        value={shown}
        disabled={saving || disabled}
        onChange={e => choose(e.target.value)}
      >
        {options.map(o => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {!draft && app.no_response_suggested && (
        <button
          type="button"
          className="btn btn-hint"
          disabled={saving}
          title="Seit mehreren Wochen keine Antwort und keine Aktivität"
          onClick={() => choose('no_response')}
        >
          Keine Rückmeldung?
        </button>
      )}
      {draft && <StatusDateForm app={app} draft={draft} setDraft={setDraft} offerArchive={offerArchive} onSubmit={applyChange} />}
      <ErrorMessage as="div">{error}</ErrorMessage>
    </div>
  )
}
