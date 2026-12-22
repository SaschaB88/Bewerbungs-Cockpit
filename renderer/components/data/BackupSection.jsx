import React, { useState } from 'react'
import { userMessage } from '../../../src/userMessage.mjs'
import { countsText } from '../../lib/counts.js'
import { backupApi } from '../../api/backup.js'

function BackupOutcome({ backupResult, backupError }) {
  return (
    <>
      {backupResult && (
        <p className="notice" role="status">
          Gesichert: {countsText(backupResult.counts)}. Gespeichert unter {backupResult.path}
        </p>
      )}
      {backupResult?.missingDocuments?.length > 0 && (
        <p className="form-error">Diese Dokumente fehlen im Dokumentordner und sind nicht in der Sicherung: {backupResult.missingDocuments.join(', ')}</p>
      )}
      {backupError && (
        <p className="form-error" role="alert">
          {backupError}
        </p>
      )}
    </>
  )
}

export default function BackupSection({ toast, busy, setBusy }) {
  const [backupResult, setBackupResult] = useState(null)
  const [backupError, setBackupError] = useState(null)

  async function runBackup() {
    setBackupError(null)
    setBackupResult(null)
    setBusy('backup')
    try {
      const res = await backupApi.exportBackup()
      if (res?.ok) {
        setBackupResult(res)
        toast('Sicherung gespeichert')
      }
    } catch (err) {
      setBackupError(userMessage(err))
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="panel" aria-labelledby="backup-title" style={{ marginBottom: 16 }}>
      <div className="panel-header">
        <h2 id="backup-title" className="panel-title">
          Sicherung erstellen
        </h2>
        <p className="panel-subtitle">
          Speichert Bewerbungen, Firmen, Kontakte, Aktivitäten, Einstellungen und alle angehängten Dokumente in einer Datei. Bewahre sie z. B. auf einem
          USB-Stick oder in deiner Cloud auf.
        </p>
      </div>
      <div className="form-actions">
        <button type="button" className="btn btn-primary" disabled={!!busy} onClick={runBackup}>
          {busy === 'backup' ? 'Sichere…' : 'Sicherung speichern…'}
        </button>
      </div>
      <BackupOutcome backupResult={backupResult} backupError={backupError} />
    </section>
  )
}
