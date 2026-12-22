import { useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { useDataActions } from '../DataStore.jsx'
import { settingsApi } from '../api/settings.js'

export function useGoalEdit(goal) {
  const { changed } = useDataActions()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState(null)

  function startEdit() {
    setDraft(goal ? String(goal) : '')
    setError(null)
    setEditing(true)
  }

  async function save(e) {
    e.preventDefault()
    setError(null)
    try {
      await settingsApi.updateSettings({ monthly_goal: draft.trim() })
      setEditing(false)
      changed('settings')
    } catch (err) {
      setError(userMessage(err))
    }
  }

  return { editing, setEditing, draft, setDraft, error, startEdit, save }
}
