import { useEffect, useState } from 'react'
import { useDataActions } from '../DataStore.jsx'
import { activitiesApi } from '../api/activities.js'
import { activityFormState, activityPayload } from '../lib/activityForm.js'
import { useSubmit } from './useSubmit.js'

export function useActivityForm({ applications, item, typeOptions, onSaved }) {
  const isEdit = Boolean(item)
  const [form, setForm] = useState(() => activityFormState(item, applications))
  const { error, setError, submitting, send } = useSubmit()
  const { changed } = useDataActions()

  useEffect(() => {
    if (item) setForm(activityFormState(item, applications))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item])

  useEffect(() => {
    if (isEdit || !applications.length) return
    setForm(prev => (prev.applicationId ? prev : { ...prev, applicationId: String(applications[0].id) }))
  }, [applications, isEdit])

  function onChange(event) {
    const { name, value } = event.target
    setForm(prev => ({ ...prev, [name]: value }))
  }

  async function onSubmit(event) {
    event.preventDefault()
    setError(null)
    const { error: invalid, payload } = activityPayload(form, applications, typeOptions)
    if (invalid) {
      setError(invalid)
      return
    }
    await send(async () => {
      if (isEdit) {
        await activitiesApi.updateActivity({ id: item.id, ...payload })
      } else {
        await activitiesApi.createActivity(payload)
        setForm(prev => ({ ...activityFormState(null, applications), applicationId: prev.applicationId }))
      }
      changed('activity')
      onSaved && onSaved()
    })
  }

  return { isEdit, form, onChange, onSubmit, error, submitting }
}
