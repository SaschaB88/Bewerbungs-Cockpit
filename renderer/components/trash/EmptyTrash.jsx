import React from 'react'
import { plural } from '../../lib/counts.js'

export default function EmptyTrash({ count, trash }) {
  const { busy, confirm, setConfirm, emptyAll } = trash
  return (
    <div className="form-actions">
      {confirm === 'all' ? (
        <>
          <span>Alle {plural(count, 'Bewerbung', 'Bewerbungen')} endgültig löschen?</span>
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
  )
}
