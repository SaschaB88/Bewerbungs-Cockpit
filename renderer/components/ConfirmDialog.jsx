import React from 'react'
import Modal from './Modal.jsx'

// Rückfrage vor dem Löschen; die Erklärung steht als children darin.
export default function ConfirmDialog({ title, onClose, onConfirm, confirmDisabled, children }) {
  return (
    <Modal label={title} role="alertdialog" onClose={onClose}>
      <h2>{title}</h2>
      {children}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>
          Abbrechen
        </button>
        <button className="btn btn-danger" disabled={confirmDisabled} onClick={onConfirm}>
          Löschen
        </button>
      </div>
    </Modal>
  )
}
