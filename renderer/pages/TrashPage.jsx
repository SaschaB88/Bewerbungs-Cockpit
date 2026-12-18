import React from 'react'
import TrashSection from '../components/TrashSection.jsx'

// Papierkorb (Review 2, F8): gelöschte Bewerbungen wiederherstellen.
export default function TrashPage({ toast = () => {} }) {
  return (
    <div>
      <header>
        <h1>Papierkorb</h1>
        <p>Gelöschte Bewerbungen bleiben hier 30 Tage erhalten und lassen sich wiederherstellen.</p>
      </header>
      <TrashSection toast={toast} />
    </div>
  )
}
