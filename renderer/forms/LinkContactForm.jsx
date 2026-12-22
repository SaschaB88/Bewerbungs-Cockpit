import React, { useState } from 'react'
import { useDataActions, useResource } from '../DataStore.jsx'
import { contactsApi } from '../api/contacts.js'
import { useSubmit } from '../hooks/useSubmit.js'
import FormActions from './fields/FormActions.jsx'
import ContactSelect from './fields/ContactSelect.jsx'

// Verknüpft einen vorhandenen Kontakt mit einer Bewerbung (Detailpanel).
// Kontakte derselben Firma stehen oben.
export default function LinkContactForm({ application, linkedIds, onLinked, onCancel }) {
  const contactsResource = useResource('contacts')
  const contacts = contactsResource.loading ? null : contactsResource.data || []
  const { changed } = useDataActions()
  const [selected, setSelected] = useState('')
  const { error: actionError, setError, submitting, send } = useSubmit()
  const error = contactsResource.error || actionError

  const candidates = (contacts || []).filter(c => !linkedIds.includes(c.id))

  async function onSubmit(e) {
    e.preventDefault()
    setError(null)
    const contact = candidates.find(c => String(c.id) === selected)
    if (!contact) {
      setError('Bitte einen Kontakt auswählen')
      return
    }
    await send(async () => {
      await contactsApi.linkContact(contact.id, application.id)
      changed('contact')
      onLinked && onLinked(contact.name)
    })
  }

  return (
    <form onSubmit={onSubmit}>
      <div className="panel-header">
        <h2 className="panel-title">Vorhandenen Kontakt verknüpfen</h2>
        <p className="panel-subtitle">Zum Beispiel eine Recruiterin, die mehrere Stellen betreut.</p>
      </div>
      {contacts === null && !error && <p>Lädt…</p>}
      {contacts !== null && candidates.length === 0 && <p className="panel-subtitle">Es gibt keine weiteren Kontakte.</p>}
      {candidates.length > 0 && (
        <div className="form-grid">
          <ContactSelect candidates={candidates} application={application} selected={selected} setSelected={setSelected} />
        </div>
      )}
      <FormActions error={error} onCancel={onCancel} submitting={submitting} disabled={candidates.length === 0}>
        {submitting ? 'Verknüpft…' : 'Verknüpfen'}
      </FormActions>
    </form>
  )
}
