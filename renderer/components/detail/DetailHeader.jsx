import React from 'react'

export default function DetailHeader({ a, closeRef, onClose, onDuplicate }) {
  return (
    <div className="drawer-header">
      <div className="drawer-heading">
        <h2 id="detail-title">{a ? a.company : 'Bewerbung'}</h2>
        {a?.role && <p className="panel-subtitle">{a.role}</p>}
      </div>
      <div className="actions">
        {a && (
          <button type="button" className="btn" onClick={onDuplicate} title="Neue Bewerbung mit denselben Angaben anlegen">
            Duplizieren
          </button>
        )}
        <button ref={closeRef} type="button" className="btn btn-ghost" onClick={onClose} aria-label="Detailansicht schließen">
          Schließen
        </button>
      </div>
    </div>
  )
}
