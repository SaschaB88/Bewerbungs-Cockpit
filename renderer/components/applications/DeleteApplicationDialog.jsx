import React from 'react'
import ConfirmDialog from '../ConfirmDialog.jsx'

// Der Papierkorb behält die Bewerbung so viele Tage (Review 2, F8).
const TRASH_DAYS = 30

export default function DeleteApplicationDialog({ item, impact, unsaved = false, onClose, onConfirm }) {
  return (
    <ConfirmDialog title="Bewerbung löschen?" onClose={onClose} onConfirm={onConfirm} confirmDisabled={!!impact?.loading}>
      <p>
        Möchtest du die Bewerbung „{item.company}“ wirklich löschen? Sie landet im Papierkorb und lässt sich dort {TRASH_DAYS} Tage lang wiederherstellen.
      </p>
      {unsaved && (
        <p>
          <strong>Nicht gespeicherte Eingaben in der Detailansicht gehen dabei verloren.</strong>
        </p>
      )}
      {impact?.loading && <p>Prüfe zugehörige Aktivitäten und Kontakte…</p>}
      {impact && !impact.loading && impact.message && (
        <p>
          <strong>{impact.message}</strong>
        </p>
      )}
    </ConfirmDialog>
  )
}
