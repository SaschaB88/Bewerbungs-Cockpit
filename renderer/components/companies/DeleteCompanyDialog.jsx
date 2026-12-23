import React from 'react'
import ConfirmDialog from '../ConfirmDialog.jsx'
import ErrorMessage from '../ErrorMessage.jsx'

export default function DeleteCompanyDialog({ item, error, onClose, onConfirm }) {
  return (
    <ConfirmDialog title="Firma löschen?" onClose={onClose} onConfirm={onConfirm}>
      <p>
        Möchtest du die Firma „{item.name}“ wirklich löschen?
        {item.contact_count > 0
          ? ` ${item.contact_count === 1 ? 'Der Kontakt bleibt' : `Die ${item.contact_count} Kontakte bleiben`} ohne Firma erhalten.`
          : ''}
      </p>
      <ErrorMessage>{error}</ErrorMessage>
    </ConfirmDialog>
  )
}
