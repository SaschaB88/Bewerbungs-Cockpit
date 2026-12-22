import React from 'react'
import { backupApi } from '../api/backup.js'
import { useAutoBackup } from '../hooks/useAutoBackup.js'
import SectionError from './SectionError.jsx'
import AutoBackupFields from './autobackup/AutoBackupFields.jsx'
import AutoBackupStatus from './autobackup/AutoBackupStatus.jsx'

// Automatische Sicherung in einen eigenen Ordner (F4). Der Ordner wird im
// Dialog des Main-Prozesses gewählt; hier werden nur Schalter und Zahlen gesetzt.
export default function AutoBackupSection({ toast = () => {} }) {
  const backup = useAutoBackup(toast)
  const { info, error, busy, run } = backup

  if (!info) return <SectionError error={error} />

  return (
    <section className="panel" aria-labelledby="auto-backup-title" style={{ marginBottom: 16 }}>
      <div className="panel-header">
        <h2 id="auto-backup-title" className="panel-title">
          Automatische Sicherung
        </h2>
        <p className="panel-subtitle">
          Legt regelmäßig eine vollständige Sicherung (mit Dokumenten) in einem Ordner deiner Wahl ab, z. B. in OneDrive, auf einem USB-Stick oder im Netzwerk.
          Die App prüft beim Start und danach stündlich, ob eine Sicherung fällig ist. Ältere Stände löscht sie nur, wenn sie zu dieser Funktion gehören
          (Dateiname <code>Bewerbungs-Cockpit-Auto_&lt;Datum&gt;.json</code>).
        </p>
      </div>
      <AutoBackupFields backup={backup} />
      <div className="form-actions">
        <button type="button" className="btn" disabled={busy || !info.folder} onClick={() => run(() => backupApi.runAutoBackup(), 'Sicherung gespeichert')}>
          {busy ? 'Bitte warten…' : 'Jetzt sichern'}
        </button>
      </div>
      <AutoBackupStatus info={info} error={error} />
    </section>
  )
}
