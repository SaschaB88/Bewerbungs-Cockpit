import { useEffect, useState } from 'react'
import { systemApi } from '../api/system.js'

// Ob die Ersteinrichtung noch fehlt (setupDone in device-settings.json).
export function useSetupNeeded() {
  const [needed, setNeeded] = useState(false)

  useEffect(() => {
    let alive = true
    systemApi
      .getDeviceSettings?.()
      .then(res => {
        if (alive && res && res.setupDone === false) setNeeded(true)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  return [needed, setNeeded]
}

// null: noch nicht geklärt; der Dialog wartet, bis das Fenster sicher sichtbar ist.
export function useWindowVisible() {
  const [visible, setVisible] = useState(null)

  // Sichtbarkeit kommt vom Main-Prozess: bei einem versteckten Electron-Fenster
  // meldet document.visibilityState weiter "visible".
  useEffect(() => {
    let alive = true
    const off = systemApi.onWindowShown?.(() => {
      if (alive) setVisible(true)
    })
    const ask = systemApi.isWindowVisible?.()
    if (ask) {
      ask
        .then(v => {
          if (alive) setVisible(prev => (prev === true ? true : v !== false))
        })
        .catch(() => {
          if (alive) setVisible(true)
        })
    } else {
      setVisible(true)
    }
    return () => {
      alive = false
      if (typeof off === 'function') off()
    }
  }, [])

  return visible
}
