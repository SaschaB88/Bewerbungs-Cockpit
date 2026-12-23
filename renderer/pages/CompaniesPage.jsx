import React, { useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { useDataActions, useResource } from '../DataStore.jsx'
import { useToast } from '../appContext.js'
import Modal from '../components/Modal.jsx'
import EmptyState from '../components/EmptyState.jsx'
import CompaniesTable from '../components/companies/CompaniesTable.jsx'
import DeleteCompanyDialog from '../components/companies/DeleteCompanyDialog.jsx'
import CompanyForm from '../forms/CompanyForm.jsx'
import { contactsApi } from '../api/contacts.js'
import ErrorMessage from '../components/ErrorMessage.jsx'

// --- Firmen (Review Punkt 13) ------------------------------------------------

// Speichern schließt den Dialog und meldet sich im Toast.
function DialogForm({ item, onClose, message }) {
  const flash = useToast()
  return (
    <CompanyForm
      item={item}
      onCancel={onClose}
      onSaved={() => {
        onClose()
        flash(message)
      }}
    />
  )
}

function useCompanyDelete() {
  const [confirmItem, setConfirmItem] = useState(null)
  const [deleteError, setDeleteError] = useState(null)
  const flash = useToast()
  const { changed, removeItem } = useDataActions()

  const ask = item => {
    setDeleteError(null)
    setConfirmItem(item)
  }

  const confirmDelete = async () => {
    try {
      await contactsApi.deleteCompany(confirmItem.id)
      setConfirmItem(null)
      removeItem('companies', confirmItem.id)
      changed('company')
      flash('Firma gelöscht')
    } catch (e) {
      setDeleteError(userMessage(e))
    }
  }

  return { confirmItem, deleteError, ask, close: () => setConfirmItem(null), confirmDelete }
}

export default function CompaniesPage() {
  const companiesResource = useResource('companies')
  const companies = companiesResource.data || []
  const { loading, error } = companiesResource
  const [showForm, setShowForm] = useState(false)
  const [editItem, setEditItem] = useState(null)
  const deletion = useCompanyDelete()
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
        <h1>Firmen</h1>
        <p>Arbeitgeber mit Anschrift. Bewerbungen und Kontakte verweisen auf ihre Firma; neue Firmen entstehen auch beim Anlegen einer Bewerbung.</p>
        <div className="actions">
          <button className="btn btn-primary" onClick={openCreate}>
            Firma hinzufügen
          </button>
        </div>
      </header>
      {showForm && (
        <Modal label="Neue Firma" onClose={() => setShowForm(false)}>
          <DialogForm onClose={() => setShowForm(false)} message="Firma gespeichert" />
        </Modal>
      )}
      {loading && <p>Lädt…</p>}
      <ErrorMessage>{error}</ErrorMessage>
      {!loading &&
        !error &&
        (companies.length === 0 ? (
          <EmptyState
            title="Noch keine Firmen"
            text="Firmen entstehen automatisch, wenn du eine Bewerbung einträgst. Du kannst sie auch direkt anlegen, z. B. mit Anschrift für den Nachweis."
          >
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              Firma hinzufügen
            </button>
          </EmptyState>
        ) : (
          <CompaniesTable companies={companies} onEdit={openEdit} onDelete={deletion.ask} />
        ))}
      {editItem && (
        <Modal label="Firma bearbeiten" onClose={() => setEditItem(null)}>
          <DialogForm item={editItem} onClose={() => setEditItem(null)} message="Firma aktualisiert" />
        </Modal>
      )}
      {deletion.confirmItem && (
        <DeleteCompanyDialog item={deletion.confirmItem} error={deletion.deleteError} onClose={deletion.close} onConfirm={deletion.confirmDelete} />
      )}
    </div>
  )
}
