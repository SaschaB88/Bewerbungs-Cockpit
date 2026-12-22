import React from 'react'
import { formatTimelineDate } from '../../../src/applicationTimeline.mjs'
import { formatFileSize } from '../../lib/format.js'
import { documentsApi } from '../../api/documents.js'

function ItemActions({ doc, actions, confirming, setConfirmId }) {
  return (
    <div className="detail-document-actions">
      <button type="button" className="btn btn-small" disabled={doc.missing} onClick={() => actions.run(() => documentsApi.openDocument(doc.id))}>
        Öffnen
      </button>
      <button
        type="button"
        className="btn btn-ghost btn-small"
        disabled={doc.missing}
        onClick={() => actions.run(() => documentsApi.showDocumentInFolder(doc.id))}
      >
        Im Ordner zeigen
      </button>
      {confirming ? (
        <>
          <span className="panel-subtitle">Datei endgültig löschen?</span>
          <button
            type="button"
            className="btn btn-danger btn-small"
            onClick={() => {
              setConfirmId(null)
              actions.remove(doc)
            }}
          >
            Ja, löschen
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setConfirmId(null)}>
            Abbrechen
          </button>
        </>
      ) : (
        <button type="button" className="btn btn-ghost btn-small" onClick={() => setConfirmId(doc.id)} aria-label={`${doc.original_name} entfernen`}>
          Entfernen
        </button>
      )}
    </div>
  )
}

export default function DocumentItem({ doc, kinds, actions, confirming, setConfirmId }) {
  const kindLabel = value => (kinds.find(o => o.value === value) || {}).label || value
  return (
    <li className="detail-contact">
      <div className="detail-contact-head">
        <div className="detail-contact-name detail-document-name">
          {doc.original_name}
          {doc.missing && <span className="badge badge-warning">Datei fehlt</span>}
        </div>
        <select aria-label={`Art von ${doc.original_name}`} value={doc.kind} onChange={e => actions.changeKind(doc, e.target.value)}>
          {kinds.map(o => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <div className="panel-subtitle">
        {kindLabel(doc.kind)} · {formatFileSize(doc.size)} · hinzugefügt {formatTimelineDate(doc.created_at)}
      </div>
      <ItemActions doc={doc} actions={actions} confirming={confirming} setConfirmId={setConfirmId} />
    </li>
  )
}
