import React, { useEffect, useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { formatDateTime } from '../../src/dateFormat.mjs'
import { backupApi } from '../api/backup.js'

function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`
}

const INTERVAL_LABELS = { daily: 'täglich', weekly: 'wöchentlich' }

// Automatische Sicherung in einen eigenen Ordner (F4). Der Ordner wird im
// Dialog des Main-Prozesses gewählt; hier werden nur Schalter und Zahlen gesetzt.
export default function AutoBackupSection({ toast = () => {} }) {
  const [info, setInfo] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [keepDraft, setKeepDraft] = useState('')

  useEffect(() => {
    let alive = true
    backupApi
      .getAutoBackup?.()
      .then(res => {
        if (alive && res) {
          setInfo(res)
          setKeepDraft(String(res.keep))
        }
      })
      .catch(err => {
        if (alive) setError(userMessage(err))
      })
    return () => {
      alive = false
    }
  }, [])

  async function run(action, okMessage) {
    setError(null)
    setBusy(true)
    try {
      const res = await action()
      if (res && res.ok !== false && res.reason !== 'canceled') {
        setInfo(prev => ({ ...prev, ...res }))
        setKeepDraft(String(res.keep))
        if (okMessage) toast(res.lastWarning ? `${okMessage}, aber unvollständig` : okMessage)
      } else if (res && res.ok === false && res.error) {
        setInfo(prev => ({ ...prev, ...res }))
      }
    } catch (err) {
      setError(userMessage(err))
      setKeepDraft(prev => (info ? String(info.keep) : prev))
    } finally {
      setBusy(false)
    }
  }

  if (!info) {
    return error ? (
      <section className="panel" style={{ marginBottom: 16 }}>
        <p className="form-error" role="alert">
          {error}
        </p>
      </section>
    ) : null
  }

  const update = patch => run(() => backupApi.updateAutoBackup(patch))
  const changeKeep = () => {
    if (keepDraft.trim() === String(info.keep)) return
    update({ keep: keepDraft.trim() })
  }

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
      <div className="form-grid">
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
      <div className="form-actions">
        <button type="button" className="btn" disabled={busy || !info.folder} onClick={() => run(() => backupApi.runAutoBackup(), 'Sicherung gespeichert')}>
          {busy ? 'Bitte warten…' : 'Jetzt sichern'}
        </button>
      </div>
      <p className="notice" role="status">
        {info.lastSuccessAt ? (
          <>
            Letzte erfolgreiche Sicherung: {formatDateTime(info.lastSuccessAt)}. Im Ordner liegen {plural(info.existing, 'Stand', 'Stände')}.
          </>
        ) : (
          'Noch keine automatische Sicherung erstellt.'
        )}
      </p>
      {info.lastWarning && !info.lastError && (
        <p className="form-error" role="alert">
          {info.lastWarning}
        </p>
      )}
      {info.lastError && (
        <p className="form-error" role="alert">
          Die letzte Sicherung ist fehlgeschlagen{info.lastAttemptAt ? ` (${formatDateTime(info.lastAttemptAt)})` : ''}: {userMessage(info.lastError)} Die App
          versucht es stündlich erneut, solange die Funktion eingeschaltet ist.
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
