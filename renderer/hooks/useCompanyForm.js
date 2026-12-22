import { useEffect, useState } from 'react'
import { safeHttpUrl } from '../../src/httpUrl.mjs'
import { useDataActions } from '../DataStore.jsx'
import { contactsApi } from '../api/contacts.js'
import { useSubmit } from './useSubmit.js'

const COMPANY_FORM_FIELDS = ['name', 'street', 'zip', 'city', 'website', 'notes']

function companyFormValues(item) {
  const out = {}
  for (const name of COMPANY_FORM_FIELDS) out[name] = item?.[name] || ''
  return out
}

export function useCompanyForm({ item, onSaved }) {
  const [form, setForm] = useState(() => companyFormValues(item))
  const { error, setError, submitting, send } = useSubmit()
  const { changed } = useDataActions()

  useEffect(() => {
    setForm(companyFormValues(item))
  }, [item])

  function onChange(e) {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
  }

  async function onSubmit(e) {
    e.preventDefault()
    setError(null)
    if (!form.name.trim()) {
      setError('Name ist erforderlich')
      return
    }
    if (form.website.trim() && !safeHttpUrl(form.website.trim())) {
      setError('Website muss eine gültige http(s)-URL sein')
      return
    }
    const payload = {}
    for (const name of COMPANY_FORM_FIELDS) payload[name] = form[name].trim()
    await send(async () => {
      if (item) await contactsApi.updateCompany({ id: item.id, ...payload })
      else await contactsApi.createCompany(payload)
      changed('company')
      onSaved && onSaved()
    })
  }

  return { form, onChange, onSubmit, error, submitting }
}
