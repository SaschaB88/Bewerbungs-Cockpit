import React, { useEffect, useRef } from 'react'
import { formatDateTime } from '../../../src/dateFormat.mjs'
import { countsText, plural } from '../../lib/counts.js'

// Was in der gewählten Datei steckt, vor dem Ersetzen.
function RestoreContents({ summary }) {
  return (
    <>
      {summary.droppedRows > 0 && (
        <p className="form-error">
          {plural(summary.droppedRows, 'Eintrag ist', 'Einträge sind')} unlesbar und {summary.droppedRows === 1 ? 'wird' : 'werden'} nicht übernommen.
        </p>
      )}
      <p>Enthält: {countsText(summary.counts)}.</p>
      {summary.kind !== 'database' && summary.documentsWithoutFile > 0 && (
        <p className="form-error">{plural(summary.documentsWithoutFile, 'Dokument ist', 'Dokumente sind')} nur als Eintrag enthalten, ohne Datei.</p>
      )}
      <p className="form-error">Alle aktuellen Daten werden durch diesen Stand ersetzt.</p>
      {summary.kind === 'database' && (
        <p>
          Diese Datei enthält keine Dokumentdateien. Deine vorhandenen Dokumente bleiben erhalten. Einträge, deren Datei inzwischen gelöscht wurde, zeigen
          „Datei fehlt“.
        </p>
      )}
    </>
  )
}

export default function RestoreConfirm({ restore, busy, onCancel, onConfirm }) {
  const restoreConfirmRef = useRef(null)
  // Nach dem Laden einer Auswahl den Fokus auf die Rückfrage setzen, damit
  // Tastatur- und Screenreader-Nutzer sie direkt erreichen.
  useEffect(() => {
    restoreConfirmRef.current?.focus()
  }, [restore])
  const summary = restore.summary

  return (
    <div className="confirm-box" role="group" aria-labelledby="restore-confirm-title" tabIndex={-1} ref={restoreConfirmRef}>
      <p id="restore-confirm-title">
        <strong>{restore.fileName}</strong>
        {summary.createdAt ? ` vom ${formatDateTime(summary.createdAt)}` : ''}
      </p>
      <RestoreContents summary={summary} />
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" disabled={busy === 'restore'} onClick={onCancel}>
          Abbrechen
        </button>
        <button type="button" className="btn btn-danger" disabled={busy === 'restore'} onClick={onConfirm}>
          {busy === 'restore' ? 'Stelle wieder her…' : 'Daten ersetzen'}
        </button>
      </div>
    </div>
  )
}
