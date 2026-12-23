import React from 'react'
import ErrorMessage from './ErrorMessage.jsx'

// Ersatz für einen Einstellungs-Abschnitt, der nicht geladen werden konnte.
export default function SectionError({ error }) {
  if (!error) return null
  return (
    <section className="panel" style={{ marginBottom: 16 }}>
      <ErrorMessage>{error}</ErrorMessage>
    </section>
  )
}
