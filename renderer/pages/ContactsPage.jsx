import React, { useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { useDataActions, useResource } from '../DataStore.jsx'
import { useToast } from '../appContext.js'
import Modal from '../components/Modal.jsx'
import EmptyState from '../components/EmptyState.jsx'
import ContactsTable from '../components/contacts/ContactsTable.jsx'
import DeleteContactDialog from '../components/contacts/DeleteContactDialog.jsx'
import ContactForm from '../forms/ContactForm.jsx'
import { contactsApi } from '../api/contacts.js'
import ErrorMessage from '../components/ErrorMessage.jsx'

// Speichern schließt den Dialog und meldet sich im Toast.
function DialogForm({ item, applications, onClose, message }) {
  const flash = useToast()
  return (
    <ContactForm
      applications={applications}
      item={item}
      onCancel={onClose}
      onSaved={() => {
        onClose()
        flash(message)
      }}
    />
  )
}

function useContactDelete(onError) {
  const [confirmItem, setConfirmItem] = useState(null)
  const flash = useToast()
  const { changed, removeItem } = useDataActions()

  const confirmDelete = async () => {
    try {
      await contactsApi.deleteContact(confirmItem.id)
      setConfirmItem(null)
      removeItem('contacts', confirmItem.id)
      changed('contact')
      flash('Kontakt gelöscht')
    } catch (e) {
      onError(userMessage(e))
    }
  }

  return { confirmItem, setConfirmItem, confirmDelete }
}

export default function ContactsPage() {
  const contactsResource = useResource('contacts')
  const appsResource = useResource('applications')
  const contacts = contactsResource.data || []
  const applications = appsResource.data || []
  const loading = contactsResource.loading || appsResource.loading
  const [actionError, setError] = useState(null)
  const error = contactsResource.error || appsResource.error || actionError
  const [showForm, setShowForm] = useState(false)
  const [editItem, setEditItem] = useState(null)
  const deletion = useContactDelete(setError)
  const openCreate = () => {
    setEditItem(null)
    setShowForm(true)
  }
  const openEdit = item => {
    setShowForm(false)
    setEditItem(item)
  }

  return (
    <div>
      <header>
        <h1>Kontakte</h1>
        <p>Ansprechpersonen gehören zu einer Firma und können mit mehreren Bewerbungen verknüpft sein.</p>
        <div className="actions">
          <button className="btn btn-primary" onClick={openCreate}>
            Kontakt hinzufügen
          </button>
        </div>
      </header>
      {showForm && (
        <Modal label="Neuer Kontakt" onClose={() => setShowForm(false)}>
          <DialogForm applications={applications} onClose={() => setShowForm(false)} message="Kontakt gespeichert" />
        </Modal>
      )}
      {loading && <p>Lädt…</p>}
      <ErrorMessage>{error}</ErrorMessage>
      {!loading &&
        !error &&
        (contacts.length === 0 ? (
          <EmptyState title="Noch keine Kontakte" text="Speichere Ansprechpersonen wie Recruiter oder Teamleitungen und verknüpfe sie mit deinen Bewerbungen.">
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              Ersten Kontakt hinzufügen
            </button>
          </EmptyState>
        ) : (
          <ContactsTable contacts={contacts} onEdit={openEdit} onDelete={deletion.setConfirmItem} />
        ))}
      {editItem && (
        <Modal label="Kontakt bearbeiten" onClose={() => setEditItem(null)}>
          <DialogForm item={editItem} applications={applications} onClose={() => setEditItem(null)} message="Kontakt aktualisiert" />
        </Modal>
      )}
      {deletion.confirmItem && (
        <DeleteContactDialog item={deletion.confirmItem} onClose={() => deletion.setConfirmItem(null)} onConfirm={deletion.confirmDelete} />
      )}
    </div>
  )
}
