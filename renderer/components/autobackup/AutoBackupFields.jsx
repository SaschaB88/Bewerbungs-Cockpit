import React from 'react'
import { backupApi } from '../../api/backup.js'

export const INTERVAL_LABELS = { daily: 'täglich', weekly: 'wöchentlich' }

function FolderField({ info, busy, run }) {
  return (
    <div className="form-row full">
      <span id="auto-backup-folder-label">Zielordner:</span>
      <p aria-labelledby="auto-backup-folder-label" style={{ margin: '4px 0 0' }}>
        {info.folder || <span className="muted">Noch kein Ordner gewählt</span>}
      </p>
      <div className="form-actions">
        <button type="button" className="btn" disabled={busy} onClick={() => run(() => backupApi.chooseAutoBackupFolder())}>
          {info.folder ? 'Ordner ändern…' : 'Ordner wählen…'}
        </button>
      </div>
    </div>
  )
}

export default function AutoBackupFields({ backup }) {
  const { info, busy, run, update, keepDraft, setKeepDraft, changeKeep } = backup
  return (
    <div className="form-grid">
      <FolderField info={info} busy={busy} run={run} />
      <div className="form-row">
        <label htmlFor="auto-backup-interval">Intervall:</label>
        <select id="auto-backup-interval" value={info.interval} disabled={busy} onChange={e => update({ interval: e.target.value })}>
          {Object.entries(INTERVAL_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="form-row">
        <label htmlFor="auto-backup-keep">Aufzubewahrende Stände:</label>
        <input
          id="auto-backup-keep"
          type="number"
          min="1"
          max="99"
          inputMode="numeric"
          value={keepDraft}
          disabled={busy}
          onChange={e => setKeepDraft(e.target.value)}
          onBlur={changeKeep}
        />
      </div>
      <div className="form-row full checkbox">
        <label htmlFor="auto-backup-enabled">
          <input
            id="auto-backup-enabled"
            type="checkbox"
            checked={info.enabled}
            disabled={busy || !info.folder}
            onChange={e => update({ enabled: e.target.checked })}
          />
          Automatische Sicherung einschalten ({INTERVAL_LABELS[info.interval]})
        </label>
      </div>
    </div>
  )
}
