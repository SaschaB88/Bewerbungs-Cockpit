import React, { useCallback, useEffect, useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { formatDay } from '../../src/dateFormat.mjs'
import { useDataActions } from '../DataStore.jsx'
import { useStatusOptions } from '../hooks/options.js'
import { trashApi } from '../api/trash.js'

// Papierkorb (Review 2, F8): gelöschte Bewerbungen bleiben 30 Tage mit
// Aktivitäten, Dokumenten und Verknüpfungen wiederherstellbar.

function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`
}

function daysLeftText(days) {
  if (days <= 0) return 'wird beim nächsten Start entfernt'
  return days === 1 ? 'noch 1 Tag' : `noch ${days} Tage`
}

function itemLabel(item) {
  return item.role ? `${item.company} (${item.role})` : item.company
}

export default function TrashSection({ toast = () => {} }) {
  const { changed } = useDataActions()
  const statusOptions = useStatusOptions()
  const [items, setItems] = useState(null)
  const [retentionDays, setRetentionDays] = useState(30)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  // 'all' oder die ID einer Bewerbung, für die die Rückfrage offen ist
  const [confirm, setConfirm] = useState(null)

  const load = useCallback(async () => {
    try {
      const res = await trashApi.listTrash?.()
      setItems(Array.isArray(res?.items) ? res.items : [])
      if (res?.retentionDays) setRetentionDays(res.retentionDays)
      setError(null)
    } catch (e) {
      setError(userMessage(e))
      setItems(prev => prev || [])
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const statusLabel = key => (statusOptions.find(o => o.value === key) || {}).label || key

  async function run(fn, successMessage) {
    setBusy(true)
    setError(null)
    try {
      await fn()
      setConfirm(null)
      await load()
      if (successMessage) toast(successMessage)
    } catch (e) {
      setError(userMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const restore = item =>
    run(async () => {
      const res = await trashApi.restoreApplication(item.id)
      if (!res || !res.changes) throw new Error('Die Bewerbung ist nicht mehr im Papierkorb.')
      changed('application')
    }, `Bewerbung „${item.company}“ wiederhergestellt`)

  const removeForever = item => run(() => trashApi.deleteTrashEntry(item.id), `Bewerbung „${item.company}“ endgültig gelöscht`)

  const emptyAll = () => run(() => trashApi.emptyTrash(), 'Papierkorb geleert')

  const list = items || []

  return (
    <section className="panel" aria-labelledby="trash-title" style={{ marginBottom: 16 }}>
      <div className="panel-header">
        <h2 id="trash-title" className="panel-title">
          Papierkorb
        </h2>
        <p className="panel-subtitle">
          Gelöschte Bewerbungen bleiben {retentionDays} Tage mit ihren Aktivitäten und Dokumenten erhalten und lassen sich wiederherstellen. Danach werden sie
          endgültig entfernt. Der Papierkorb ist Teil der Sicherung.
        </p>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {items === null && <p className="muted">Lade Papierkorb…</p>}
      {items !== null && list.length === 0 && <p className="muted">Der Papierkorb ist leer.</p>}
      {list.length > 0 && (
        <>
          <div>
            <div className="table-wrap">
              <table className="table">
                <caption className="sr-only">Gelöschte Bewerbungen</caption>
                <thead>
                  <tr>
                    <th scope="col">Bewerbung</th>
                    <th scope="col">Status</th>
                    <th scope="col">Gelöscht am</th>
                    <th scope="col">Aufbewahrung</th>
                    <th scope="col">Aktionen</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map(item => (
                    <tr key={item.id}>
                      <td>
                        <strong>{itemLabel(item)}</strong>
                        <div className="muted">
                          {[
                            item.activities > 0 && plural(item.activities, 'Aktivität', 'Aktivitäten'),
                            item.documents > 0 && plural(item.documents, 'Dokument', 'Dokumente'),
                          ]
                            .filter(Boolean)
                            .join(', ') || 'Keine Aktivitäten oder Dokumente'}
                        </div>
                      </td>
                      <td>{statusLabel(item.status)}</td>
                      <td>{formatDay(item.deleted_at.slice(0, 10))}</td>
                      <td>{daysLeftText(item.days_left)}</td>
                      <td>
                        {confirm === item.id ? (
                          <span className="detail-document-actions">
                            <span>Endgültig löschen? Das lässt sich nicht rückgängig machen.</span>
                            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setConfirm(null)}>
                              Abbrechen
                            </button>
                            <button type="button" className="btn btn-danger" disabled={busy} onClick={() => removeForever(item)}>
                              {`Bewerbung ${item.company} endgültig löschen`}
                            </button>
                          </span>
                        ) : (
                          <span className="detail-document-actions">
                            <button
                              type="button"
                              className="btn"
                              disabled={busy}
                              onClick={() => restore(item)}
                              aria-label={`${itemLabel(item)} wiederherstellen`}
                            >
                              Wiederherstellen
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost"
                              disabled={busy}
                              onClick={() => setConfirm(item.id)}
                              aria-label={`${itemLabel(item)} endgültig löschen`}
                            >
                              Endgültig löschen
                            </button>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="form-actions">
            {confirm === 'all' ? (
              <>
                <span>Alle {plural(list.length, 'Bewerbung', 'Bewerbungen')} endgültig löschen?</span>
                <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setConfirm(null)}>
                  Abbrechen
                </button>
                <button type="button" className="btn btn-danger" disabled={busy} onClick={emptyAll}>
                  Ja, Papierkorb leeren
                </button>
              </>
            ) : (
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setConfirm('all')}>
                Papierkorb leeren…
              </button>
            )}
          </div>
        </>
      )}
    </section>
  )
}
