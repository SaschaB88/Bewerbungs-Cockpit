import { useEffect, useState } from 'react'
import { useDataActions } from '../DataStore.jsx'
import { contactsApi } from '../api/contacts.js'
import { contactFormValues, contactPayload } from '../lib/contactForm.js'
import { useSubmit } from './useSubmit.js'

export function useContactForm({ item, fixedApplication, onSaved }) {
  const { changed } = useDataActions()
  const [form, setForm] = useState(() => contactFormValues(item, fixedApplication))
  const { error, setError, submitting, send } = useSubmit()

  useEffect(() => {
    setForm(contactFormValues(item, fixedApplication))
  }, [item, fixedApplication])

  function onChange(e) {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
  }

  function toggleApplication(id) {
    setForm(prev => ({
      ...prev,
      applicationIds: prev.applicationIds.includes(id) ? prev.applicationIds.filter(x => x !== id) : [...prev.applicationIds, id],
    }))
  }

  async function onSubmit(e) {
    e.preventDefault()
    setError(null)
    const { error: invalid, payload } = contactPayload(form)
    if (invalid) {
      setError(invalid)
      return
    }
    await send(async () => {
      if (item) await contactsApi.updateContact({ id: item.id, ...payload })
      else await contactsApi.createContact(payload)
      if (!item) setForm(contactFormValues(null, fixedApplication))
      changed('contact')
      onSaved && onSaved()
    })
  }

  return { form, onChange, toggleApplication, onSubmit, error, submitting }
}
