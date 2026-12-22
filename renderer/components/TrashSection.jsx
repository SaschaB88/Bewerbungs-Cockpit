import React from 'react'
import { useStatusOptions } from '../hooks/options.js'
import { useTrash } from '../hooks/useTrash.js'
import TrashTable from './trash/TrashTable.jsx'
import EmptyTrash from './trash/EmptyTrash.jsx'

// Papierkorb (Review 2, F8): gelöschte Bewerbungen bleiben 30 Tage mit
// Aktivitäten, Dokumenten und Verknüpfungen wiederherstellbar.

export default function TrashSection({ toast = () => {} }) {
  const statusOptions = useStatusOptions()
  const trash = useTrash(toast)
  const { items, retentionDays, error } = trash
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
          <TrashTable list={list} statusOptions={statusOptions} trash={trash} />
          <EmptyTrash count={list.length} trash={trash} />
        </>
      )}
    </section>
  )
}
