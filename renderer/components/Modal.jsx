import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { focusFirst, trapTabKey } from '../../src/focusTrap.mjs'

// Fokus zurückgeben, wenn ein Dialog oder das Detailpanel schließt. Gibt es
// das auslösende Element nicht mehr (z. B. der Löschen-Button einer gerade
// gelöschten Zeile), landet der Fokus im Inhaltsbereich statt im Nichts.
export function restoreFocus(el) {
  try {
    if (el && el !== document.body && document.contains(el)) el.focus()
    else document.querySelector('main.content')?.focus()
  } catch {}
}

// Dialog mit Fokusfalle (Review P4): Esc oder Klick neben den Dialog
// schließt ihn, der Fokus kehrt danach zum auslösenden Element zurück.
// Den Startfokus setzen Formulare per autoFocus selbst (React fokussiert beim
// Einfügen, also vor diesem Effect); sonst bekommt ihn das erste Bedienelement.
// Formulare (role="dialog") merken Eingaben (B1-4): Esc fragt dann nach, ob die
// Änderungen verworfen werden sollen, und ein Klick neben den Dialog schließt
// ihn nicht. Bestätigungsdialoge (alertdialog) schließen weiterhin sofort.
// discardGuard=false: Eingaben im Dialog gelten als sofort wirksam (z. B. Schalter), Esc schließt ohne Rückfrage.
export default function Modal({ label, onClose, children, wide = false, role = 'dialog', initiallyDirty = false, discardGuard = true }) {
  const ref = React.useRef(null)
  const onCloseRef = React.useRef(onClose)
  onCloseRef.current = onClose
  // Auslöser beim ersten Rendern merken, bevor autoFocus den Fokus verschiebt.
  const [returnTo] = useState(() => document.activeElement)
  const [dirty, setDirty] = useState(initiallyDirty)
  const [askDiscard, setAskDiscard] = useState(false)
  const keepRef = React.useRef(null)
  useEffect(() => {
    if (askDiscard) keepRef.current?.focus()
  }, [askDiscard])
  useEffect(() => {
    if (ref.current && !ref.current.contains(document.activeElement)) focusFirst(ref.current)
    return () => restoreFocus(returnTo)
  }, [returnTo])
  const keepEditing = () => {
    setAskDiscard(false)
    if (ref.current) focusFirst(ref.current)
  }
  const onKeyDown = e => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      if (askDiscard) keepEditing()
      else if (dirty && discardGuard && role !== 'alertdialog') setAskDiscard(true)
      else onCloseRef.current()
      return
    }
    trapTabKey(e, ref.current)
  }
  // Per Portal an document.body: sonst liegt der Dialog im Stapelkontext von
  // .content (z-index 1) und verschwindet hinter der Seitenleiste.
  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={e => {
        if (e.target === e.currentTarget && role === 'alertdialog') onClose()
      }}
    >
      <div
        ref={ref}
        className={`modal${wide ? ' modal-wide' : ''}`}
        role={role}
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        onInput={() => {
          if (role !== 'alertdialog') setDirty(true)
        }}
      >
        {children}
        {askDiscard && (
          <div className="modal-discard" role="alert">
            <strong>Änderungen verwerfen?</strong>
            <span className="muted"> Ihre Eingaben wurden noch nicht gespeichert.</span>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" ref={keepRef} onClick={keepEditing}>
                Weiter bearbeiten
              </button>
              <button type="button" className="btn btn-danger" onClick={() => onCloseRef.current()}>
                Verwerfen
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
