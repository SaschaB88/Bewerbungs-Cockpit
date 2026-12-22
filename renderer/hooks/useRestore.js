import { useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { useDataActions } from '../DataStore.jsx'
import { backupApi } from '../api/backup.js'

// Sicherung wählen, prüfen lassen und nach Rückfrage einspielen.
export function useRestore({ toast, setBusy }) {
  const { changed } = useDataActions()
  const [restore, setRestore] = useState(null) // { token, fileName, summary }
  const [restoreResult, setRestoreResult] = useState(null)
  const [restoreError, setRestoreError] = useState(null)

  async function chooseRestore() {
    setRestoreError(null)
    setRestoreResult(null)
    setRestore(null)
    setBusy('choose-restore')
    try {
      const res = await backupApi.chooseRestoreFile()
      if (res?.ok) setRestore(res)
    } catch (err) {
      setRestoreError(userMessage(err))
    } finally {
      setBusy(null)
    }
  }

  async function confirmRestore() {
    if (!restore) return
    setRestoreError(null)
    setBusy('restore')
    try {
      const res = await backupApi.restoreBackup(restore.token)
      setRestore(null)
      setRestoreResult(res)
      changed('restore')
      toast('Sicherung wiederhergestellt')
    } catch (err) {
      setRestore(null)
      setRestoreError(userMessage(err))
    } finally {
      setBusy(null)
    }
  }

  return { restore, setRestore, restoreResult, restoreError, chooseRestore, confirmRestore }
}
