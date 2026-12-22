import React from 'react'

// Ersatz für einen Einstellungs-Abschnitt, der nicht geladen werden konnte.
export default function SectionError({ error }) {
  if (!error) return null
  return (
    <section className="panel" style={{ marginBottom: 16 }}>
      <p className="form-error" role="alert">
        {error}
      </p>
    </section>
  )
}
