import { useEffect, useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { backupApi } from '../api/backup.js'

export function useAutoBackup(toast) {
  const [info, setInfo] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [keepDraft, setKeepDraft] = useState('')

  useEffect(() => {
    let alive = true
    backupApi
      .getAutoBackup?.()
      .then(res => {
        if (alive && res) {
          setInfo(res)
          setKeepDraft(String(res.keep))
        }
      })
      .catch(err => {
        if (alive) setError(userMessage(err))
      })
    return () => {
      alive = false
    }
  }, [])

  async function run(action, okMessage) {
    setError(null)
    setBusy(true)
    try {
      const res = await action()
      if (res && res.ok !== false && res.reason !== 'canceled') {
        setInfo(prev => ({ ...prev, ...res }))
        setKeepDraft(String(res.keep))
        if (okMessage) toast(res.lastWarning ? `${okMessage}, aber unvollständig` : okMessage)
      } else if (res && res.ok === false && res.error) {
        setInfo(prev => ({ ...prev, ...res }))
      }
    } catch (err) {
      setError(userMessage(err))
      setKeepDraft(prev => (info ? String(info.keep) : prev))
    } finally {
      setBusy(false)
    }
  }

  const update = patch => run(() => backupApi.updateAutoBackup(patch))
  const changeKeep = () => {
    if (keepDraft.trim() === String(info.keep)) return
    update({ keep: keepDraft.trim() })
  }

  return { info, error, busy, keepDraft, setKeepDraft, run, update, changeKeep }
}
