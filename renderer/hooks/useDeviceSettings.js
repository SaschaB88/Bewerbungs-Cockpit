import { useEffect, useRef, useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { systemApi } from '../api/system.js'

export function useDeviceSettings(toast) {
  const [info, setInfo] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  // Während des Speicherns sind die Schalter gesperrt; ein gesperrtes Element
  // verliert den Fokus, dann erreicht Esc den Dialog nicht mehr. Daher danach zurückgeben.
  const focusAfter = useRef(null)
  useEffect(() => {
    if (!busy && focusAfter.current) {
      const el = focusAfter.current
      focusAfter.current = null
      if (el.isConnected && document.activeElement !== el) el.focus()
    }
  }, [busy])

  useEffect(() => {
    let alive = true
    systemApi
      .getDeviceSettings?.()
      .then(res => {
        if (alive && res) setInfo(res)
      })
      .catch(err => {
        if (alive) setError(userMessage(err))
      })
    return () => {
      alive = false
    }
  }, [])

  async function change(patch, okMessage, input) {
    focusAfter.current = input
    setError(null)
    setBusy(true)
    try {
      const res = await systemApi.updateDeviceSettings(patch)
      if (res) setInfo(res)
      toast(okMessage)
    } catch (err) {
      setError(userMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return { info, error, busy, change }
}
