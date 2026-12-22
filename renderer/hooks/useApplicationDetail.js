import { useEffect, useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { useDetailVersion } from '../DataStore.jsx'
import { applicationsApi } from '../api/applications.js'

// Lädt die Bewerbung mit allem Zugehörigen neu, sobald sich etwas daran ändert.
export function useApplicationDetail(applicationId) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  // Steigt bei jeder Änderung, die diese Seite betrifft (Store, siehe AFFECTS).
  const detailVersion = useDetailVersion()

  useEffect(() => {
    let alive = true
    Promise.resolve(applicationsApi.getApplicationFull(applicationId))
      .then(full => {
        if (alive) {
          setData(full || null)
          setError(null)
        }
      })
      .catch(err => {
        if (alive) setError(userMessage(err))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [applicationId, detailVersion])

  return { data, loading, error, setError }
}
