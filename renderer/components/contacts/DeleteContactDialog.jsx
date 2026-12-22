import React from 'react'
import ConfirmDialog from '../ConfirmDialog.jsx'

export default function DeleteContactDialog({ item, onClose, onConfirm }) {
  return (
    <ConfirmDialog title="Kontakt löschen?" onClose={onClose} onConfirm={onConfirm}>
      <p>
        Möchtest du den Kontakt „{item.name}“ wirklich löschen? Er verschwindet auch aus
        {(item.applications || []).length === 1 ? ' der verknüpften Bewerbung' : ` ${(item.applications || []).length} verknüpften Bewerbungen`}. Diese Aktion
        kann nicht rückgängig gemacht werden.
      </p>
    </ConfirmDialog>
  )
}
