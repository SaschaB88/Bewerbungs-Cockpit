import React, { useCallback, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'

// Warnt, bevor nicht gespeicherte Eingaben der Detailansicht verloren gehen.
// Formulare markieren sich mit data-unsaved (DetailForms, JobAdText).
// guard(aktion, selector) führt die Aktion sofort aus, wenn nichts verloren
// geht, sonst erst nach "Verwerfen". leaveRef bekommt guard, damit auch Wege
// von außen (Strg+F, Menü, andere Bewerbung öffnen) nachfragen.
export function useUnsavedGuard(drawerRef, leaveRef) {
  const [pending, setPending] = useState(null) // wartende Aktion
  const hasUnsaved = useCallback((selector = '[data-unsaved]') => Boolean(drawerRef.current?.querySelector(selector)), [drawerRef])
  const guard = useCallback(
    (action, selector) => {
      if (hasUnsaved(selector)) setPending(() => action)
      else action()
    },
    [hasUnsaved],
  )
  useEffect(() => {
    if (!leaveRef) return
    leaveRef.current = guard
    return () => {
      leaveRef.current = null
    }
  }, [guard, leaveRef])
  const keep = () => setPending(null)
  // Erst den Dialog schließen (er gibt den Fokus ins Panel zurück), dann die
  // Aktion: sonst würde er den Fokus nach dem Schließen des Panels verschieben.
  const discard = () => {
    flushSync(() => setPending(null))
    pending()
  }
  return { guard, hasUnsaved, asking: pending !== null, keep, discard }
}
