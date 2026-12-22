import React from 'react'
import { activityLabel } from '../../lib/format.js'
import ConfirmDialog from '../ConfirmDialog.jsx'

export default function DeleteActivityDialog({ item, typeOptions, onClose, onConfirm }) {
  return (
    <ConfirmDialog title="Aktivität löschen?" onClose={onClose} onConfirm={onConfirm}>
      <p>Möchtest du die Aktivität „{activityLabel(item, typeOptions)}“ wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.</p>
    </ConfirmDialog>
  )
}
