import { useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { thresholdOrderError } from '../../src/thresholdOrder.mjs'
import { useDataActions } from '../DataStore.jsx'
import { settingsApi } from '../api/settings.js'
import { NUMBER_FIELDS } from '../lib/settingsValues.js'

export function useLimitsSave({ numbers, remindersEnabled, costReminders, toast }) {
  const { changed } = useDataActions()
  const [limitsError, setLimitsError] = useState(null)
  const [busy, setBusy] = useState(false)

  async function saveLimits(e) {
    e.preventDefault()
    setLimitsError(null)
    const orderError = thresholdOrderError({
      follow_up_days: Number(numbers.follow_up_days.trim()),
      no_response_days: Number(numbers.no_response_days.trim()),
    })
    if (orderError) {
      setLimitsError(orderError)
      return
    }
    setBusy(true)
    try {
      await settingsApi.updateSettings({
        ...Object.fromEntries(NUMBER_FIELDS.map(key => [key, numbers[key].trim()])),
        reminders_enabled: remindersEnabled,
        cost_reminders_enabled: costReminders,
      })
      changed('settings')
      toast('Einstellungen gespeichert')
    } catch (err) {
      setLimitsError(userMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return { limitsError, busy, saveLimits }
}
