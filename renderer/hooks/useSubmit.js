import { useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'

// Fehlermeldung und "läuft gerade" eines Formulars. send() führt das Speichern
// aus und zeigt einen Fehler im Formular an.
export function useSubmit() {
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  async function send(action) {
    try {
      setSubmitting(true)
      await action()
    } catch (err) {
      setError(userMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return { error, setError, submitting, send }
}
