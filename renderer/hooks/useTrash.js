import { useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { useDataActions, useResource } from '../DataStore.jsx'
import { trashApi } from '../api/trash.js'

export function useTrash(toast) {
  const { changed } = useDataActions()
  // Liste und Zahl in der Seitenleiste kommen aus demselben Stand im Store.
  const trash = useResource('trash')
  const [actionError, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  // 'all' oder die ID einer Bewerbung, für die die Rückfrage offen ist
  const [confirm, setConfirm] = useState(null)

  const loaded = Array.isArray(trash.data?.items) ? trash.data.items : []
  const items = trash.loading ? null : loaded
  const retentionDays = trash.data?.retentionDays || 30
  const error = actionError || trash.error
  // Bis die neue Liste da ist, sind die Knöpfe der alten gesperrt.
  const reloading = !trash.loading && !trash.error && !trash.fresh

  async function run(fn, successMessage) {
    setBusy(true)
    setError(null)
    try {
      await fn()
      setConfirm(null)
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

  const remove = (fn, successMessage) =>
    run(async () => {
      await fn()
      changed('trash')
    }, successMessage)

  const removeForever = item => remove(() => trashApi.deleteTrashEntry(item.id), `Bewerbung „${item.company}“ endgültig gelöscht`)

  const emptyAll = () => remove(() => trashApi.emptyTrash(), 'Papierkorb geleert')

  return { items, retentionDays, error, busy: busy || reloading, confirm, setConfirm, restore, removeForever, emptyAll }
}
