import React, { useEffect, useRef } from 'react'
import { userMessage } from '../../../src/userMessage.mjs'
import { formatDay } from '../../../src/dateFormat.mjs'
import { plural } from '../../lib/counts.js'
import { useStatusOptions } from '../../hooks/options.js'

// Höchstens so viele Zeilen zeigt die Vorschau an; importiert wird alles.
const PREVIEW_ROWS = 200

function PreviewSummary({ csv }) {
  const mapped = csv.columns.filter(c => c.field && c.field !== '_ignore')
  const unmapped = csv.columns.filter(c => !c.field)
  return (
    <>
      <p id="csv-preview-title">
        <strong>{csv.fileName}</strong>: {plural(csv.counts.total, 'Zeile', 'Zeilen')}, davon {plural(csv.counts.importable, 'Bewerbung', 'Bewerbungen')} zum
        Import
        {csv.counts.duplicates > 0 && `, ${csv.counts.duplicates} schon vorhanden`}
        {csv.counts.errors > 0 && `, ${plural(csv.counts.errors, 'Zeile', 'Zeilen')} mit Fehlern`}.
      </p>
      <p>
        Erkannte Spalten: {mapped.map(c => `${c.header} → ${c.label}`).join(', ') || 'keine'}
        {unmapped.length > 0 && (
          <>
            <br />
            In die Notizen: {unmapped.map(c => c.header).join(', ')}
          </>
        )}
      </p>
    </>
  )
}

function PreviewRow({ r, statusLabel }) {
  return (
    <tr className={r.errors.length || r.duplicate ? 'row-skipped' : undefined}>
      <td>{r.line}</td>
      <td>{r.company}</td>
      <td>{r.role}</td>
      <td>{r.applied_at ? formatDay(r.applied_at) : ''}</td>
      <td>{statusLabel(r.status)}</td>
      <td>
        {r.errors.length > 0 && <span className="form-error">Wird übersprungen: {r.errors.map(e => userMessage(e)).join('; ')}</span>}
        {!r.errors.length && r.duplicate && <span className="muted">Schon vorhanden, wird übersprungen</span>}
        {!r.errors.length && !r.duplicate && r.warnings.length > 0 && <span className="muted">{r.warnings.join('; ')}</span>}
      </td>
    </tr>
  )
}

function PreviewTable({ csv }) {
  const statusOptions = useStatusOptions()
  const statusLabel = key => (statusOptions.find(o => o.value === key) || {}).label || key
  return (
    <div className="table-scroll">
      <table className="table">
        <caption className="sr-only">Vorschau der CSV-Zeilen</caption>
        <thead>
          <tr>
            <th scope="col">Zeile</th>
            <th scope="col">Unternehmen</th>
            <th scope="col">Stelle</th>
            <th scope="col">Beworben am</th>
            <th scope="col">Status</th>
            <th scope="col">Hinweis</th>
          </tr>
        </thead>
        <tbody>
          {csv.rows.slice(0, PREVIEW_ROWS).map(r => (
            <PreviewRow key={r.line} r={r} statusLabel={statusLabel} />
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function CsvPreview({ csv, busy, onCancel, onConfirm }) {
  const csvPreviewRef = useRef(null)
  useEffect(() => {
    csvPreviewRef.current?.focus()
  }, [csv])

  return (
    <div className="confirm-box" role="group" aria-labelledby="csv-preview-title" tabIndex={-1} ref={csvPreviewRef}>
      <PreviewSummary csv={csv} />
      <PreviewTable csv={csv} />
      {csv.rows.length > PREVIEW_ROWS && <p className="muted">Angezeigt sind die ersten {PREVIEW_ROWS} Zeilen.</p>}
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" disabled={busy === 'import'} onClick={onCancel}>
          Abbrechen
        </button>
        <button type="button" className="btn btn-primary" disabled={busy === 'import' || csv.counts.importable === 0} onClick={onConfirm}>
          {busy === 'import' ? 'Importiere…' : `${plural(csv.counts.importable, 'Bewerbung', 'Bewerbungen')} importieren`}
        </button>
      </div>
    </div>
  )
}
