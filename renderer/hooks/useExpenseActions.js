import { useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { useDataActions } from '../DataStore.jsx'
import { useToast } from '../appContext.js'
import { expensesApi } from '../api/expenses.js'
import { plural } from '../lib/counts.js'

// Stand ändern, Löschen nach Rückfrage und Export der gezeigten Einträge.
export function useExpenseActions() {
  const showToast = useToast()
  const { changed, removeItem } = useDataActions()
  const [error, setError] = useState(null)
  const [confirmItem, setConfirmItem] = useState(null)
  const [exporting, setExporting] = useState(false)

  const attempt = async action => {
    setError(null)
    try {
      await action()
    } catch (err) {
      setError(userMessage(err))
    }
  }

  const setStatus = (item, claim_status) =>
    attempt(async () => {
      await expensesApi.updateExpense({ id: item.id, claim_status })
      changed('expense')
    })

  const confirmDelete = async () => {
    await attempt(async () => {
      await expensesApi.deleteExpense(confirmItem.id)
      removeItem('expenses', confirmItem.id)
      changed('expense')
      showToast('Kosteneintrag gelöscht')
    })
    setConfirmItem(null)
  }

  const exportPdf = async filter => {
    setExporting(true)
    await attempt(async () => {
      const res = await expensesApi.exportExpenses(filter)
      if (res?.ok) showToast(`${plural(res.count, 'Eintrag', 'Einträge')} gespeichert unter ${res.path}`)
      else if (res?.reason === 'empty') setError('Für diese Auswahl gibt es keine Einträge.')
    })
    setExporting(false)
  }

  return { error, setStatus, confirmItem, setConfirmItem, confirmDelete, exporting, exportPdf }
}
