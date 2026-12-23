import React, { useEffect } from 'react'
import { restoreFocus } from '../components/Modal.jsx'

// onEscape entscheidet, was Esc schließt (offenes Formular oder Panel).
export function useDrawerFocus({ onEscape }) {
  const closeRef = React.useRef(null)
  const escapeRef = React.useRef(onEscape)
  escapeRef.current = onEscape

  // Beim Öffnen wandert der Fokus ins Panel, beim Schließen zurück.
  // Esc schließt erst ein offenes Formular, dann das Panel.
  useEffect(() => {
    const prev = document.activeElement
    try {
      closeRef.current?.focus()
    } catch {}
    const onKey = e => {
      if (e.key !== 'Escape') return
      // Ein Dialog über dem Panel behandelt Esc selbst.
      if (document.querySelector('.modal-backdrop')) return
      e.preventDefault()
      escapeRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      restoreFocus(prev)
    }
  }, [])

  return closeRef
}
