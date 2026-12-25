import { useState } from 'react'
import { DEFAULT_CLAIM_STATUS, amountInput, parseAmount } from '../../src/expenses.mjs'
import { useDataActions } from '../DataStore.jsx'
import { expensesApi } from '../api/expenses.js'
import { todayDayString } from '../lib/format.js'
import { useSubmit } from './useSubmit.js'

function formState(item) {
  return {
    date: item?.date || todayDayString(),
    kind: item?.kind || '',
    amount: item ? amountInput(item.amount_cents) : '',
    application_id: item?.application_id ? String(item.application_id) : '',
    description: item?.description || '',
    claim_status: item?.claim_status || DEFAULT_CLAIM_STATUS,
  }
}

export function useExpenseForm({ item, onSaved }) {
  const [form, setForm] = useState(() => formState(item))
  const { error, setError, submitting, send } = useSubmit()
  const { changed } = useDataActions()

  const onChange = event => {
    const { name, value } = event.target
    setForm(prev => ({ ...prev, [name]: value }))
  }

  async function onSubmit(event) {
    event.preventDefault()
    setError(null)
    const { amount, application_id, ...rest } = form
    const amount_cents = parseAmount(amount)
    if (!amount_cents) {
      setError('Bitte einen gültigen Betrag angeben, z. B. 12,50')
      return
    }
    const payload = { ...rest, amount_cents, application_id: application_id ? Number(application_id) : null }
    await send(async () => {
      if (item) await expensesApi.updateExpense({ id: item.id, ...payload })
      else await expensesApi.createExpense(payload)
      changed('expense')
      onSaved()
    })
  }

  return { form, onChange, onSubmit, error, submitting }
}
