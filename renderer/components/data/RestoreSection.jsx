import React from 'react'
import { countsText } from '../../lib/counts.js'
import { useRestore } from '../../hooks/useRestore.js'
import RestoreConfirm from './RestoreConfirm.jsx'

function RestoreOutcome({ restoreResult, restoreError }) {
  return (
    <>
      {restoreResult && (
        <p className="notice" role="status">
          Wiederhergestellt: {countsText(restoreResult.counts)}.{restoreResult.documentsKept && ' Die Dokumente wurden nicht verändert.'}
          {restoreResult.previousDatabase && ` Der vorherige Stand liegt unter ${restoreResult.previousDatabase}.`}
        </p>
      )}
      {restoreError && (
        <p className="form-error" role="alert">
          {restoreError}
        </p>
      )}
    </>
  )
}

export default function RestoreSection({ toast, busy, setBusy, onCancel }) {
  const { restore, setRestore, restoreResult, restoreError, chooseRestore, confirmRestore } = useRestore({ toast, setBusy })

  return (
    <section className="panel" aria-labelledby="restore-title" style={{ marginBottom: 16 }}>
      <div className="panel-header">
        <h2 id="restore-title" className="panel-title">
          Sicherung wiederherstellen
        </h2>
        <p className="panel-subtitle">
          Ersetzt alle aktuellen Daten und Dokumente durch den Stand der Sicherung. Der bisherige Stand wird vorher aufgehoben. Auch eine apptracker.json (z. B.
          eine automatische .bak-Kopie) kann gewählt werden. Sie enthält nur die Daten, deine Dokumente bleiben dann erhalten.
        </p>
      </div>
      {!restore && (
        <div className="form-actions">
          <button type="button" className="btn" disabled={!!busy} onClick={chooseRestore}>
            {busy === 'choose-restore' ? 'Prüfe Datei…' : 'Sicherung auswählen…'}
          </button>
        </div>
      )}
      {restore && <RestoreConfirm restore={restore} busy={busy} onCancel={() => onCancel(() => setRestore(null))} onConfirm={confirmRestore} />}
      <RestoreOutcome restoreResult={restoreResult} restoreError={restoreError} />
    </section>
  )
}
