import { useEffect, useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { systemApi } from '../api/system.js'

export function useUpdateSettings(toast) {
  const [enabled, setEnabled] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    systemApi
      .getDeviceSettings?.()
      .then(res => {
        if (alive && res) setEnabled(res.autoUpdate !== false)
      })
      .catch(err => {
        if (alive) setError(userMessage(err))
      })
    return () => {
      alive = false
    }
  }, [])

  async function toggle(value) {
    setError(null)
    setBusy(true)
    try {
      const res = await systemApi.updateDeviceSettings({ autoUpdate: value })
      setEnabled(res ? res.autoUpdate !== false : value)
      toast(value ? 'Update-Suche beim Start eingeschaltet' : 'Update-Suche beim Start ausgeschaltet')
    } catch (err) {
      setError(userMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function checkNow() {
    setError(null)
    try {
      await systemApi.checkForUpdates()
    } catch (err) {
      setError(userMessage(err))
    }
  }

  async function restart() {
    setError(null)
    try {
      await systemApi.installUpdate()
    } catch (err) {
      setError(userMessage(err))
    }
  }

  return { enabled, error, busy, toggle, checkNow, restart }
}
