import React, { useState } from 'react'
import { duplicateApplicationFormValues } from '../forms/applicationFormState.js'

// Dialog "Neue Bewerbung". onDuplicate schließt vorher die Detailseite.
export function useNewApplicationDialog(onDuplicate) {
  const [newAppOpen, setNewAppOpen] = useState(false)
  // Vorbelegung beim Duplizieren (F7); null bei normaler Neuanlage.
  const [newAppInitial, setNewAppInitial] = useState(null)
  const openNewApplication = React.useCallback(() => {
    setNewAppInitial(null)
    setNewAppOpen(true)
  }, [])
  const duplicateApplication = React.useCallback(
    (app, tagNames = null) => {
      if (!app) return
      setNewAppInitial(duplicateApplicationFormValues(app, tagNames))
      onDuplicate()
      setNewAppOpen(true)
    },
    [onDuplicate],
  )

  const closeNewApplication = React.useCallback(() => setNewAppOpen(false), [])
  return { newAppOpen, newAppInitial, openNewApplication, duplicateApplication, closeNewApplication }
}
