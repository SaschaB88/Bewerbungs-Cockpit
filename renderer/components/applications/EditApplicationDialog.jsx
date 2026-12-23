import React from 'react'
import { useToast } from '../../appContext.js'
import ApplicationForm from '../../forms/ApplicationForm.jsx'
import Modal from '../Modal.jsx'

// Dialog "Bewerbung bearbeiten" (Liste und Detailansicht).
export default function EditApplicationDialog({ item, tags, onClose }) {
  const showToast = useToast()
  return (
    <Modal label="Bewerbung bearbeiten" onClose={onClose} wide>
      <ApplicationForm
        item={item}
        tagOptions={tags}
        onCancel={onClose}
        onSaved={() => {
          onClose()
          showToast('Bewerbung aktualisiert')
        }}
      />
    </Modal>
  )
}
