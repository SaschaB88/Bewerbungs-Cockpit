import { useEffect, useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { settingsApi } from '../api/settings.js'
import { profileValues, numberValues } from '../lib/settingsValues.js'

// Formularwerte, gefüllt aus den gespeicherten Einstellungen.
export function useStoredSettings() {
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState(null)
  const [profile, setProfile] = useState(() => profileValues(null))
  const [numbers, setNumbers] = useState(() => numberValues(null))
  const [remindersEnabled, setRemindersEnabled] = useState(true)
  const [costReminders, setCostReminders] = useState(true)

  useEffect(() => {
    let alive = true
    Promise.resolve(settingsApi.getSettings?.())
      .then(s => {
        if (!alive) return
        setProfile(profileValues(s))
        setNumbers(numberValues(s))
        setRemindersEnabled(!s || s.reminders_enabled !== false)
        setCostReminders(!s || s.cost_reminders_enabled !== false)
        setLoaded(true)
      })
      .catch(err => {
        if (alive) setLoadError(userMessage(err))
      })
    return () => {
      alive = false
    }
  }, [])

  return { loaded, loadError, profile, setProfile, numbers, setNumbers, remindersEnabled, setRemindersEnabled, costReminders, setCostReminders }
}
