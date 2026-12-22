import { useCallback, useEffect, useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { useDataActions } from '../DataStore.jsx'
import { trashApi } from '../api/trash.js'

export function useTrash(toast) {
  const { changed } = useDataActions()
  const [items, setItems] = useState(null)
  const [retentionDays, setRetentionDays] = useState(30)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  // 'all' oder die ID einer Bewerbung, für die die Rückfrage offen ist
  const [confirm, setConfirm] = useState(null)

  const load = useCallback(async () => {
    try {
      const res = await trashApi.listTrash?.()
      setItems(Array.isArray(res?.items) ? res.items : [])
      if (res?.retentionDays) setRetentionDays(res.retentionDays)
      setError(null)
    } catch (e) {
      setError(userMessage(e))
      setItems(prev => prev || [])
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function run(fn, successMessage) {
    setBusy(true)
    setError(null)
    try {
      await fn()
      setConfirm(null)
      await load()
      if (successMessage) toast(successMessage)
    } catch (e) {
      setError(userMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const restore = item =>
    run(async () => {
      const res = await trashApi.restoreApplication(item.id)
      if (!res || !res.changes) throw new Error('Die Bewerbung ist nicht mehr im Papierkorb.')
      changed('application')
    }, `Bewerbung „${item.company}“ wiederhergestellt`)

  const removeForever = item => run(() => trashApi.deleteTrashEntry(item.id), `Bewerbung „${item.company}“ endgültig gelöscht`)

  const emptyAll = () => run(() => trashApi.emptyTrash(), 'Papierkorb geleert')

  return { items, retentionDays, error, busy, confirm, setConfirm, restore, removeForever, emptyAll }
}
