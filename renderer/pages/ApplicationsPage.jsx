import React, { useState } from 'react'
import { useResource } from '../DataStore.jsx'
import { useNewApplication, useToast } from '../appContext.js'
import { useStatusOptions } from '../hooks/options.js'
import { useDeleteApplication } from '../hooks/useDeleteApplication.js'
import { useSelection } from '../hooks/useSelection.js'
import Modal from '../components/Modal.jsx'
import EmptyState from '../components/EmptyState.jsx'
import ApplicationForm from '../forms/ApplicationForm.jsx'
import ApplicationList from '../components/applications/ApplicationList.jsx'
import { useListView } from '../hooks/useListView.js'
import { useSearchFocus } from '../hooks/useSearchFocus.js'
import DeleteApplicationDialog from '../components/applications/DeleteApplicationDialog.jsx'

function EditDialog({ item, tags, onClose }) {
  const showToast = useToast()
  return (
    <Modal label="Bewerbung bearbeiten" onClose={onClose} wide>
      <ApplicationForm
        item={item}
        tagOptions={tags}
        onCancel={onClose}
        onSaved={() => {
          onClose()
          showToast('Bewerbung aktualisiert')
        }}
      />
    </Modal>
  )
}

export default function ApplicationsPage({ searchRequest = 0 }) {
  const openNewApplication = useNewApplication()
  const appsResource = useResource('applications')
  const apps = appsResource.data || []
  const { loading, error: loadError } = appsResource
  const statusOptions = useStatusOptions()
  const tags = useResource('tags').data || []
  // Ansicht und Auswahl liegen hier, damit sie ein Neuladen der Liste überstehen.
  const view = useListView(apps, statusOptions)
  const selection = useSelection(view.visible)
  const searchRef = useSearchFocus(searchRequest, loading)
  const [actionError, setError] = useState(null)
  const error = loadError || actionError
  const [editItem, setEditItem] = useState(null)
  const deletion = useDeleteApplication(setError)

  return (
    <div>
      <header>
        <h1>Bewerbungen</h1>
        {!loading && !error && <p>{apps.length === 1 ? '1 Eintrag' : `${apps.length} Einträge`}</p>}
        <div className="actions">
          <button className="btn btn-primary" onClick={openNewApplication} title="Strg+N">
            Bewerbung eintragen
          </button>
        </div>
      </header>
      {loading && <p>Lädt…</p>}
      {error && <p style={{ color: 'crimson' }}>{error}</p>}
      {!loading &&
        !error &&
        (apps.length === 0 ? (
          <EmptyState title="Noch keine Bewerbungen" text="Hier erscheinen alle Bewerbungen mit Status, Fristen und Nachweis-Angaben.">
            <button type="button" className="btn btn-primary" onClick={openNewApplication}>
              Erste Bewerbung eintragen
            </button>
          </EmptyState>
        ) : (
          <ApplicationList
            apps={apps}
            view={view}
            selection={selection}
            searchRef={searchRef}
            statusOptions={statusOptions}
            tags={tags}
            editId={editItem?.id}
            onEdit={setEditItem}
            onDelete={deletion.ask}
          />
        ))}
      {editItem && <EditDialog item={editItem} tags={tags} onClose={() => setEditItem(null)} />}

      {deletion.item && <DeleteApplicationDialog item={deletion.item} impact={deletion.impact} onClose={deletion.close} onConfirm={deletion.confirm} />}
    </div>
  )
}
