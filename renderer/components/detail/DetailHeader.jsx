import React from 'react'

function ApplicationActions({ a, archiveBusy, onEdit, onDuplicate, onArchive, onDelete }) {
  return (
    <>
      <button type="button" className="btn" onClick={onEdit}>
        Bearbeiten
      </button>
      <button type="button" className="btn" onClick={onDuplicate} title="Neue Bewerbung mit denselben Angaben anlegen">
        Duplizieren
      </button>
      <button type="button" className="btn" onClick={onArchive} disabled={archiveBusy}>
        {a.archived ? 'Dearchivieren' : 'Archivieren'}
      </button>
      <button type="button" className="btn btn-danger" onClick={onDelete}>
        Löschen
      </button>
    </>
  )
}

export default function DetailHeader({ a, closeRef, onClose, ...actions }) {
  return (
    <div className="drawer-header">
      <div className="drawer-heading">
        <h2 id="detail-title">{a ? a.company : 'Bewerbung'}</h2>
        {a?.role && <p className="panel-subtitle">{a.role}</p>}
      </div>
      <div className="actions">
        {a && <ApplicationActions a={a} {...actions} />}
        <button ref={closeRef} type="button" className="btn btn-ghost" onClick={onClose} aria-label="Detailansicht schließen">
          Schließen
        </button>
      </div>
    </div>
  )
}
