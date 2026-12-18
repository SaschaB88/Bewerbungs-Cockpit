import React, { useEffect, useRef, useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { formatDay, formatDateTime } from '../../src/dateFormat.mjs'
import { useDataActions } from '../DataStore.jsx'
import { useStatusOptions } from '../hooks/options.js'

// Datensicherung (Review: Backup, Import und Export).
// Sicherung als JSON mit allen Dokumenten, Wiederherstellen daraus und
// CSV-Import aus einer Excel-Liste. Dateien wählt der Main-Prozess im Dialog;
// die Seite bestätigt eine geprüfte Auswahl nur über ein Token.

// Höchstens so viele Zeilen zeigt die Vorschau an; importiert wird alles.
const PREVIEW_ROWS = 200

function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`
}

function countsText(c) {
  if (!c) return ''
  return [
    plural(c.applications, 'Bewerbung', 'Bewerbungen'),
    plural(c.companies, 'Firma', 'Firmen'),
    plural(c.contacts, 'Kontakt', 'Kontakte'),
    plural(c.activities, 'Aktivität', 'Aktivitäten'),
    plural(c.documents, 'Dokument', 'Dokumente'),
  ].join(', ')
}

const INTERVAL_LABELS = { daily: 'täglich', weekly: 'wöchentlich' }

// Automatische Sicherung in einen eigenen Ordner (F4). Der Ordner wird im
// Dialog des Main-Prozesses gewählt; hier werden nur Schalter und Zahlen gesetzt.
function AutoBackupSection({ toast }) {
  const [info, setInfo] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [keepDraft, setKeepDraft] = useState('')

  useEffect(() => {
    let alive = true
    window.api?.getAutoBackup?.()
      .then(res => { if (alive && res) { setInfo(res); setKeepDraft(String(res.keep)) } })
      .catch(err => { if (alive) setError(userMessage(err)) })
    return () => { alive = false }
  }, [])

  async function run(action, okMessage) {
    setError(null)
    setBusy(true)
    try {
      const res = await action()
      if (res && res.ok !== false && res.reason !== 'canceled') {
        setInfo(prev => ({ ...prev, ...res }))
        setKeepDraft(String(res.keep))
        if (okMessage) toast(okMessage)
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
    return error ? <section className="panel" style={{ marginBottom: 16 }}><p className="form-error" role="alert">{error}</p></section> : null
  }

  const update = (patch) => run(() => window.api.updateAutoBackup(patch))
  const changeKeep = () => {
    if (keepDraft.trim() === String(info.keep)) return
    update({ keep: keepDraft.trim() })
  }

  return (
    <section className="panel" aria-labelledby="auto-backup-title" style={{ marginBottom: 16 }}>
      <div className="panel-header">
        <h2 id="auto-backup-title" className="panel-title">Automatische Sicherung</h2>
        <p className="panel-subtitle">
          Legt regelmäßig eine vollständige Sicherung (mit Dokumenten) in einem Ordner deiner Wahl ab, z. B. in OneDrive, auf einem USB-Stick oder im Netzwerk.
          Die App prüft beim Start und danach stündlich, ob eine Sicherung fällig ist. Ältere Stände löscht sie nur, wenn sie
          zu dieser Funktion gehören (Dateiname <code>Bewerbungs-Cockpit-Auto_&lt;Datum&gt;.json</code>).
        </p>
      </div>
      <div className="form-grid">
        <div className="form-row full">
          <span id="auto-backup-folder-label">Zielordner:</span>
          <p aria-labelledby="auto-backup-folder-label" style={{ margin: '4px 0 0' }}>{info.folder || <span className="muted">Noch kein Ordner gewählt</span>}</p>
          <div className="form-actions">
            <button type="button" className="btn" disabled={busy} onClick={() => run(() => window.api.chooseAutoBackupFolder())}>
              {info.folder ? 'Ordner ändern…' : 'Ordner wählen…'}
            </button>
          </div>
        </div>
        <div className="form-row">
          <label htmlFor="auto-backup-interval">Intervall:</label>
          <select id="auto-backup-interval" value={info.interval} disabled={busy} onChange={e => update({ interval: e.target.value })}>
            {Object.entries(INTERVAL_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div className="form-row">
          <label htmlFor="auto-backup-keep">Aufzubewahrende Stände:</label>
          <input
            id="auto-backup-keep"
            type="number" min="1" max="99" inputMode="numeric"
            value={keepDraft} disabled={busy}
            onChange={e => setKeepDraft(e.target.value)}
            onBlur={changeKeep}
          />
        </div>
        <div className="form-row full checkbox">
          <label htmlFor="auto-backup-enabled">
            <input
              id="auto-backup-enabled" type="checkbox" checked={info.enabled} disabled={busy || !info.folder}
              onChange={e => update({ enabled: e.target.checked })}
            />
            Automatische Sicherung einschalten ({INTERVAL_LABELS[info.interval]})
          </label>
        </div>
      </div>
      <div className="form-actions">
        <button
          type="button" className="btn" disabled={busy || !info.folder}
          onClick={() => run(() => window.api.runAutoBackup(), 'Sicherung gespeichert')}
        >
          {busy ? 'Bitte warten…' : 'Jetzt sichern'}
        </button>
      </div>
      <p className="notice" role="status">
        {info.lastSuccessAt
          ? <>Letzte erfolgreiche Sicherung: {formatDateTime(info.lastSuccessAt)}. Im Ordner liegen {plural(info.existing, 'Stand', 'Stände')}.</>
          : 'Noch keine automatische Sicherung erstellt.'}
      </p>
      {info.lastError && (
        <p className="form-error" role="alert">
          Die letzte Sicherung ist fehlgeschlagen{info.lastAttemptAt ? ` (${formatDateTime(info.lastAttemptAt)})` : ''}: {userMessage(info.lastError)}
          {' '}Die App versucht es stündlich erneut, solange die Funktion eingeschaltet ist.
        </p>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
    </section>
  )
}

export default function DataPage({ toast = () => {} }) {
  const { changed } = useDataActions()
  const [busy, setBusy] = useState(null) // 'backup' | 'choose-restore' | 'restore' | 'choose-csv' | 'import' | null
  const [backupResult, setBackupResult] = useState(null)
  const [backupError, setBackupError] = useState(null)
  const [restore, setRestore] = useState(null) // { token, fileName, summary }
  const [restoreResult, setRestoreResult] = useState(null)
  const [restoreError, setRestoreError] = useState(null)
  const [csv, setCsv] = useState(null) // Vorschau aus dem Main-Prozess
  const [csvError, setCsvError] = useState(null)
  const statusOptions = useStatusOptions()
  const restoreConfirmRef = useRef(null)
  const csvPreviewRef = useRef(null)

  // Eine offene Auswahl verfällt beim Verlassen der Seite.
  useEffect(() => () => { window.api?.cancelPendingImport?.() }, [])

  // Nach dem Laden einer Auswahl den Fokus auf die Rückfrage setzen, damit
  // Tastatur- und Screenreader-Nutzer sie direkt erreichen.
  useEffect(() => { if (restore) restoreConfirmRef.current?.focus() }, [restore])
  useEffect(() => { if (csv) csvPreviewRef.current?.focus() }, [csv])

  const statusLabel = (key) => (statusOptions.find(o => o.value === key) || {}).label || key

  async function runBackup() {
    setBackupError(null)
    setBackupResult(null)
    setBusy('backup')
    try {
      const res = await window.api.exportBackup()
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

  async function chooseRestore() {
    setRestoreError(null)
    setRestoreResult(null)
    setRestore(null)
    setBusy('choose-restore')
    try {
      const res = await window.api.chooseRestoreFile()
      if (res?.ok) setRestore(res)
    } catch (err) {
      setRestoreError(userMessage(err))
    } finally {
      setBusy(null)
    }
  }

  async function confirmRestore() {
    if (!restore) return
    setRestoreError(null)
    setBusy('restore')
    try {
      const res = await window.api.restoreBackup(restore.token)
      setRestore(null)
      setRestoreResult(res)
      changed('restore')
      toast('Sicherung wiederhergestellt')
    } catch (err) {
      setRestore(null)
      setRestoreError(userMessage(err))
    } finally {
      setBusy(null)
    }
  }

  async function chooseCsv() {
    setCsvError(null)
    setCsv(null)
    setBusy('choose-csv')
    try {
      const res = await window.api.chooseImportCsv()
      if (res?.ok) setCsv(res)
    } catch (err) {
      setCsvError(userMessage(err))
    } finally {
      setBusy(null)
    }
  }

  async function confirmCsv() {
    if (!csv) return
    setCsvError(null)
    setBusy('import')
    try {
      const res = await window.api.importCsv(csv.token)
      setCsv(null)
      changed('application')
      toast(`${plural(res.imported, 'Bewerbung', 'Bewerbungen')} importiert`)
    } catch (err) {
      setCsv(null)
      setCsvError(userMessage(err))
    } finally {
      setBusy(null)
    }
  }

  function cancelPending(kind) {
    window.api?.cancelPendingImport?.()
    if (kind === 'restore') setRestore(null)
    else setCsv(null)
  }

  const summary = restore?.summary
  const mapped = csv ? csv.columns.filter(c => c.field && c.field !== '_ignore') : []
  const unmapped = csv ? csv.columns.filter(c => !c.field) : []

  return (
    <div>
      <header>
        <h1>Datensicherung</h1>
        <p>Alle Daten sichern, eine Sicherung zurückspielen oder Bewerbungen aus einer Excel-Liste übernehmen.</p>
      </header>

      <section className="panel" aria-labelledby="backup-title" style={{ marginBottom: 16 }}>
        <div className="panel-header">
          <h2 id="backup-title" className="panel-title">Sicherung erstellen</h2>
          <p className="panel-subtitle">
            Speichert Bewerbungen, Firmen, Kontakte, Aktivitäten, Einstellungen und alle angehängten Dokumente in einer Datei.
            Bewahre sie z. B. auf einem USB-Stick oder in deiner Cloud auf.
          </p>
        </div>
        <div className="form-actions">
          <button type="button" className="btn btn-primary" disabled={!!busy} onClick={runBackup}>
            {busy === 'backup' ? 'Sichere…' : 'Sicherung speichern…'}
          </button>
        </div>
        {backupResult && (
          <p className="notice" role="status">
            Gesichert: {countsText(backupResult.counts)}. Gespeichert unter {backupResult.path}
          </p>
        )}
        {backupResult?.missingDocuments?.length > 0 && (
          <p className="form-error">
            Diese Dokumente fehlen im Dokumentordner und sind nicht in der Sicherung: {backupResult.missingDocuments.join(', ')}
          </p>
        )}
        {backupError && <p className="form-error" role="alert">{backupError}</p>}
      </section>

      <AutoBackupSection toast={toast} />

      <section className="panel" aria-labelledby="restore-title" style={{ marginBottom: 16 }}>
        <div className="panel-header">
          <h2 id="restore-title" className="panel-title">Sicherung wiederherstellen</h2>
          <p className="panel-subtitle">
            Ersetzt alle aktuellen Daten und Dokumente durch den Stand der Sicherung. Der bisherige Stand wird vorher aufgehoben.
            Auch eine apptracker.json (z. B. eine automatische .bak-Kopie) kann gewählt werden, dann ohne Dokumente.
          </p>
        </div>
        {!restore && (
          <div className="form-actions">
            <button type="button" className="btn" disabled={!!busy} onClick={chooseRestore}>
              {busy === 'choose-restore' ? 'Prüfe Datei…' : 'Sicherung auswählen…'}
            </button>
          </div>
        )}
        {restore && (
          <div className="confirm-box" role="group" aria-labelledby="restore-confirm-title" tabIndex={-1} ref={restoreConfirmRef}>
            <p id="restore-confirm-title"><strong>{restore.fileName}</strong>
              {summary.createdAt ? ` vom ${formatDateTime(summary.createdAt)}` : ''}
            </p>
            <p>Enthält: {countsText(summary.counts)}.</p>
            {summary.documentsWithoutFile > 0 && (
              <p className="form-error">
                {plural(summary.documentsWithoutFile, 'Dokument ist', 'Dokumente sind')} nur als Eintrag enthalten, ohne Datei.
              </p>
            )}
            <p className="form-error">Alle aktuellen Daten werden durch diesen Stand ersetzt.</p>
            <div className="form-actions">
              <button type="button" className="btn btn-ghost" disabled={busy === 'restore'} onClick={() => cancelPending('restore')}>Abbrechen</button>
              <button type="button" className="btn btn-danger" disabled={busy === 'restore'} onClick={confirmRestore}>
                {busy === 'restore' ? 'Stelle wieder her…' : 'Daten ersetzen'}
              </button>
            </div>
          </div>
        )}
        {restoreResult && (
          <p className="notice" role="status">
            Wiederhergestellt: {countsText(restoreResult.counts)}.
            {restoreResult.previousDatabase && ` Der vorherige Stand liegt unter ${restoreResult.previousDatabase}.`}
          </p>
        )}
        {restoreError && <p className="form-error" role="alert">{restoreError}</p>}
      </section>

      <section className="panel" aria-labelledby="csv-title">
        <div className="panel-header">
          <h2 id="csv-title" className="panel-title">Bewerbungen aus CSV importieren</h2>
          <p className="panel-subtitle">
            Für eine bestehende Excel-Liste: in Excel „Speichern unter“ → „CSV (Trennzeichen-getrennt)“ oder „CSV UTF-8“.
            Die erste Zeile braucht Überschriften wie Firma, Stelle, Datum, Status, Art der Bewerbung, Fundstelle, Link oder Notizen.
            Andere Spalten landen in den Notizen. Bereits vorhandene Bewerbungen (gleiche Firma, Stelle und Datum) werden übersprungen.
          </p>
        </div>
        {!csv && (
          <div className="form-actions">
            <button type="button" className="btn" disabled={!!busy} onClick={chooseCsv}>
              {busy === 'choose-csv' ? 'Lese Datei…' : 'CSV-Datei auswählen…'}
            </button>
          </div>
        )}
        {csvError && <p className="form-error" role="alert">{csvError}</p>}
        {csv && (
          <div className="confirm-box" role="group" aria-labelledby="csv-preview-title" tabIndex={-1} ref={csvPreviewRef}>
            <p id="csv-preview-title">
              <strong>{csv.fileName}</strong>: {plural(csv.counts.total, 'Zeile', 'Zeilen')},
              davon {plural(csv.counts.importable, 'Bewerbung', 'Bewerbungen')} zum Import
              {csv.counts.duplicates > 0 && `, ${csv.counts.duplicates} schon vorhanden`}
              {csv.counts.errors > 0 && `, ${plural(csv.counts.errors, 'Zeile', 'Zeilen')} mit Fehlern`}.
            </p>
            <p>
              Erkannte Spalten: {mapped.map(c => `${c.header} → ${c.label}`).join(', ') || 'keine'}
              {unmapped.length > 0 && <><br />In die Notizen: {unmapped.map(c => c.header).join(', ')}</>}
            </p>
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
                    <tr key={r.line} className={r.errors.length || r.duplicate ? 'row-skipped' : undefined}>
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
                  ))}
                </tbody>
              </table>
            </div>
            {csv.rows.length > PREVIEW_ROWS && <p className="muted">Angezeigt sind die ersten {PREVIEW_ROWS} Zeilen.</p>}
            <div className="form-actions">
              <button type="button" className="btn btn-ghost" disabled={busy === 'import'} onClick={() => cancelPending('csv')}>Abbrechen</button>
              <button type="button" className="btn btn-primary" disabled={busy === 'import' || csv.counts.importable === 0} onClick={confirmCsv}>
                {busy === 'import' ? 'Importiere…' : `${plural(csv.counts.importable, 'Bewerbung', 'Bewerbungen')} importieren`}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
