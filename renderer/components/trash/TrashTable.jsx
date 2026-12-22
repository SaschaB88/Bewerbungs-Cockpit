import React from 'react'
import { formatDay } from '../../../src/dateFormat.mjs'
import { plural } from '../../lib/counts.js'

function daysLeftText(days) {
  if (days <= 0) return 'wird beim nächsten Start entfernt'
  return days === 1 ? 'noch 1 Tag' : `noch ${days} Tage`
}

function itemLabel(item) {
  return item.role ? `${item.company} (${item.role})` : item.company
}

function RowActions({ item, trash }) {
  const { busy, setConfirm, restore, removeForever } = trash
  const confirming = trash.confirm === item.id
  return confirming ? (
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
      <button type="button" className="btn" disabled={busy} onClick={() => restore(item)} aria-label={`${itemLabel(item)} wiederherstellen`}>
        Wiederherstellen
      </button>
      <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setConfirm(item.id)} aria-label={`${itemLabel(item)} endgültig löschen`}>
        Endgültig löschen
      </button>
    </span>
  )
}

function TrashRow({ item, statusLabel, trash }) {
  return (
    <tr>
      <td>
        <strong>{itemLabel(item)}</strong>
        <div className="muted">
          {[item.activities > 0 && plural(item.activities, 'Aktivität', 'Aktivitäten'), item.documents > 0 && plural(item.documents, 'Dokument', 'Dokumente')]
            .filter(Boolean)
            .join(', ') || 'Keine Aktivitäten oder Dokumente'}
        </div>
      </td>
      <td>{statusLabel}</td>
      <td>{formatDay(item.deleted_at.slice(0, 10))}</td>
      <td>{daysLeftText(item.days_left)}</td>
      <td>
        <RowActions item={item} trash={trash} />
      </td>
    </tr>
  )
}

export default function TrashTable({ list, statusOptions, trash }) {
  const statusLabel = key => (statusOptions.find(o => o.value === key) || {}).label || key
  return (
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
              <TrashRow key={item.id} item={item} statusLabel={statusLabel(item.status)} trash={trash} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
