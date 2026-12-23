import React from 'react'

// Einheitliche Anzeige für Fehlermeldungen: Farbe aus dem Theme, für
// Screenreader als Meldung angesagt. Ohne Inhalt wird nichts gerendert.
export default function ErrorMessage({ as: Tag = 'p', children }) {
  if (!children) return null
  return (
    <Tag className="form-error" role="alert">
      {children}
    </Tag>
  )
}
