import { useEffect, useState } from 'react'
import { systemApi } from '../api/system.js'

// Zustand der automatischen Updates (F14) aus dem Hauptprozess. Ohne
// Preload-Brücke (Tests, reiner Browser) bleibt er null.
export default function useUpdateState() {
  const [state, setState] = useState(null)
  // Zähler: erhöht sich, wenn das Fenster nach einem Start im Hintergrund sichtbar wird.
  const [shown, setShown] = useState(0)

  useEffect(() => {
    let alive = true
    const refresh = () => {
      systemApi
        .getUpdateState?.()
        .then(s => {
          if (alive && s) setState(s)
        })
        .catch(() => {})
    }
    refresh()
    const offState = systemApi.onUpdateState?.(s => {
      if (alive && s) setState(s)
    })
    const offShown = systemApi.onWindowShown?.(() => {
      if (alive) {
        setShown(n => n + 1)
        refresh()
      }
    })
    return () => {
      alive = false
      if (typeof offState === 'function') offState()
      if (typeof offShown === 'function') offShown()
    }
  }, [])

  return { state, shown }
}
