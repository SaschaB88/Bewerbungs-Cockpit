import React from 'react'

export default function AutoBackupHint({ onOpenSettings }) {
  return (
    <section className="panel" aria-labelledby="auto-backup-hint-title" style={{ marginBottom: 16 }}>
      <div className="panel-header">
        <h2 id="auto-backup-hint-title" className="panel-title">
          Automatische Sicherung
        </h2>
        <p className="panel-subtitle">Zielordner, Intervall und Zahl der Stände stellst du in den Einstellungen ein.</p>
      </div>
      {onOpenSettings && (
        <div className="form-actions">
          <button type="button" className="btn" onClick={onOpenSettings}>
            Zu den Einstellungen
          </button>
        </div>
      )}
    </section>
  )
}
