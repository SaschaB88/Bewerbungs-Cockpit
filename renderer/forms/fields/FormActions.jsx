import React from 'react'

// Fußzeile eines Formulars: Fehler, "Abbrechen" (nur mit onCancel) und Speichern.
export default function FormActions({ error, onCancel, submitting, disabled = false, children }) {
  return (
    <div className="form-actions">
      {error && <div className="form-error">{error}</div>}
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
