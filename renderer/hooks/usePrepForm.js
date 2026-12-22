import { useState } from 'react'
import { DEFAULT_CHECKLIST, MAX_CHECKLIST_ITEMS } from '../../src/interviewPrep.mjs'
import { useDataActions } from '../DataStore.jsx'
import { useToast } from '../appContext.js'
import { activitiesApi } from '../api/activities.js'
import { useSubmit } from './useSubmit.js'

let rowCounter = 0
const row = (text, done = false) => ({ rowId: `prep-${++rowCounter}`, text, done })

function initialState(prep) {
  return {
    questions: prep?.questions || '',
    salary: prep?.salary || '',
    travel: prep?.travel || '',
    checklist: (prep?.checklist || []).map(item => row(item.text, item.done)),
  }
}

function useChecklist(setForm) {
  const setItem = (rowId, patch) =>
    setForm(prev => ({
      ...prev,
      checklist: prev.checklist.map(item => (item.rowId === rowId ? { ...item, ...patch } : item)),
    }))
  const removeItem = rowId => setForm(prev => ({ ...prev, checklist: prev.checklist.filter(item => item.rowId !== rowId) }))
  const addItem = (text = '') => setForm(prev => (prev.checklist.length >= MAX_CHECKLIST_ITEMS ? prev : { ...prev, checklist: [...prev.checklist, row(text)] }))
  const addDefaults = () =>
    setForm(prev => ({
      ...prev,
      checklist: [...prev.checklist, ...DEFAULT_CHECKLIST.map(text => row(text))].slice(0, MAX_CHECKLIST_ITEMS),
    }))

  return { setItem, removeItem, addItem, addDefaults }
}

export function usePrepForm(activity, onClose) {
  const [form, setForm] = useState(() => initialState(activity.prep))
  const { error, setError, submitting, send } = useSubmit()
  const { changed } = useDataActions()
  const showToast = useToast()

  const setField = event => {
    const { name, value } = event.target
    setForm(prev => ({ ...prev, [name]: value }))
  }
  const checklist = useChecklist(setForm)

  async function onSubmit(event) {
    event.preventDefault()
    setError(null)
    const payload = {
      questions: form.questions,
      salary: form.salary,
      travel: form.travel,
      checklist: form.checklist.map(({ text, done }) => ({ text, done })),
    }
    await send(async () => {
      await activitiesApi.updateActivity({ id: activity.id, prep: payload })
      changed('activity')
      showToast('Gesprächsvorbereitung gespeichert')
      onClose()
    })
  }

  return { form, setField, checklist, onSubmit, error, submitting }
}
