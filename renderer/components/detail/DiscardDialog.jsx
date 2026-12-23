import React from 'react'
import Modal from '../Modal.jsx'

export default function DiscardDialog({ onKeep, onDiscard }) {
  return (
    <Modal label="Eingaben verwerfen?" role="alertdialog" onClose={onKeep}>
      <h2>Eingaben verwerfen?</h2>
      <p>Alle eingegebenen, noch nicht gespeicherten Daten gehen verloren.</p>
      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onKeep}>
          Weiter bearbeiten
        </button>
        <button type="button" className="btn btn-danger" onClick={onDiscard}>
          Verwerfen
        </button>
      </div>
    </Modal>
  )
}
