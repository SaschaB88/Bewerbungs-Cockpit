import { useEffect, useRef, useState } from 'react'

// Solange das Auswahlmenü eines <select> offen ist, darf das Mausrad die Seite
// (bzw. den scrollbaren Dialog dahinter) nicht bewegen. Das Popup selbst ist ein
// eigenes natives Fenster und bekommt seine Rad-Ereignisse direkt; alles, was
// bei offenem Menü trotzdem im Dokument ankommt, würde nur die Seite scrollen.
// Ob das Popup offen ist, meldet der Browser nicht: wir merken uns Öffnen per
// Klick/Tastatur und Schließen per Auswahl, Esc, erneutem Klick oder Fokusverlust.
export default function useSelectWheelLock() {
  const [open, setOpen] = useState(false)
  const openRef = useRef(false)
  const set = v => {
    openRef.current = v
    setOpen(v)
  }

  useEffect(() => {
    if (!open) return undefined
    const block = e => {
      e.preventDefault()
    }
    document.addEventListener('wheel', block, { passive: false, capture: true })
    return () => document.removeEventListener('wheel', block, { capture: true })
  }, [open])

  return {
    onMouseDown: e => {
      if (e.button === 0) set(!openRef.current)
    },
    onKeyDown: e => {
      // Esc schließt nur das offene Menü, nicht den Dialog dahinter.
      if (e.key === 'Escape') {
        if (openRef.current) e.stopPropagation()
        set(false)
      } else if (e.key === 'Tab' || e.key === 'Enter') set(false)
      else if (e.key === 'F4' || (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) || e.key === ' ') set(!openRef.current)
    },
    onClick: e => {
      // Auswahl derselben Option per Maus löst kein change aus; Chromium meldet aber ein Klick-Ereignis ohne vorheriges mousedown.
      if (openRef.current && e.detail === 0) set(false)
    },
    onChange: () => set(false),
    onBlur: () => set(false),
  }
}
