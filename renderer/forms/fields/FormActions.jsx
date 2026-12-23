import React from 'react'
import ErrorMessage from '../../components/ErrorMessage.jsx'

// Fußzeile eines Formulars: Fehler, "Abbrechen" (nur mit onCancel) und Speichern.
export default function FormActions({ error, onCancel, submitting, disabled = false, children }) {
  return (
    <div className="form-actions">
      <ErrorMessage as="div">{error}</ErrorMessage>
      {onCancel && (
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={submitting}>
          Abbrechen
        </button>
      )}
      <button className="btn btn-primary" type="submit" disabled={submitting || disabled}>
        {children}
      </button>
    </div>
  )
}
