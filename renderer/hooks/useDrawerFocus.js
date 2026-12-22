import React, { useEffect } from 'react'
import { restoreFocus } from '../components/Modal.jsx'

export function useDrawerFocus({ form, setForm, onClose }) {
  const closeRef = React.useRef(null)
  const formRef = React.useRef(form)
  formRef.current = form

  // Beim Öffnen wandert der Fokus ins Panel, beim Schließen zurück.
  // Esc schließt erst ein offenes Formular, dann das Panel.
  useEffect(() => {
    const prev = document.activeElement
    try {
      closeRef.current?.focus()
    } catch {}
    const onKey = e => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      if (formRef.current) setForm(null)
      else onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      restoreFocus(prev)
    }
  }, [onClose, setForm])

  return closeRef
}
