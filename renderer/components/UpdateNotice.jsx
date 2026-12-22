import { useEffect, useRef } from 'react'
import useUpdateState from '../hooks/useUpdateState.js'
import { systemApi } from '../api/system.js'

// Meldet ein fertig geladenes Update (F14) als Hinweis mit "Jetzt neu starten".
// Pro Version und Sichtbarwerden des Fensters nur einmal; ohne Klick wird das
// Update beim Beenden der App installiert.
export default function UpdateNotice({ toast }) {
  const { state, shown } = useUpdateState()
  const notified = useRef('')
  const version = state && state.status === 'ready' ? state.version || '?' : null

  useEffect(() => {
    if (!version) return
    const key = `${version}|${shown}`
    if (notified.current === key) return
    notified.current = key
    toast(`Neue Version ${version} ist bereit. Sie wird beim Beenden installiert.`, 'info', {
      duration: 30000,
      action: {
        label: 'Jetzt neu starten',
        onClick: () => {
          systemApi.installUpdate?.().catch(() => {})
        },
      },
    })
  }, [version, shown, toast])

  return null
}
