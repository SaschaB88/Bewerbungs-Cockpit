import React, { useState } from 'react'
import { useResource } from '../DataStore.jsx'
import { useToast } from '../appContext.js'
import { useActivityTypeOptions } from '../hooks/options.js'
import { useActivityActions } from '../hooks/useActivityActions.js'
import Modal from '../components/Modal.jsx'
import ActivityForm from '../forms/ActivityForm.jsx'
import InterviewPrepModal from '../components/InterviewPrepModal.jsx'
import ActivitiesList from '../components/activities/ActivitiesList.jsx'
import ActivitiesEmpty from '../components/activities/ActivitiesEmpty.jsx'
import DeleteActivityDialog from '../components/activities/DeleteActivityDialog.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'

// Speichern schließt den Dialog und meldet sich im Toast.
function DialogForm({ item, applications, onClose, message }) {
  const showToast = useToast()
  return (
    <ActivityForm
      applications={applications}
      item={item}
      onCancel={onClose}
      onSaved={() => {
        onClose()
        showToast(message)
      }}
    />
  )
}

function ActivityDialogs({ applications, showForm, closeForm, editItem, closeEdit }) {
  return (
    <>
      {showForm && (
        <Modal label="Neue Aktivität" onClose={closeForm}>
          <DialogForm applications={applications} onClose={closeForm} message="Aktivität gespeichert" />
        </Modal>
      )}
      {editItem && (
        <Modal label="Aktivität bearbeiten" onClose={closeEdit}>
          <DialogForm item={editItem} applications={applications} onClose={closeEdit} message="Aktivität aktualisiert" />
        </Modal>
      )}
    </>
  )
}

export default function ActivitiesPage() {
  const activitiesResource = useResource('activities')
  const appsResource = useResource('applications')
  const activities = activitiesResource.data || []
  const applications = appsResource.data || []
  const loading = activitiesResource.loading || appsResource.loading
  const [actionError, setError] = useState(null)
  const error = activitiesResource.error || appsResource.error || actionError
  const [showForm, setShowForm] = useState(false)
  const [editItem, setEditItem] = useState(null)
  const [prepId, setPrepId] = useState(null)
  const [typeFilter, setTypeFilter] = useState('')
  const typeOptions = useActivityTypeOptions()
  const actions = useActivityActions(setError)

  const hasApplications = applications.length > 0
  const openCreate = () => {
    setEditItem(null)
    setShowForm(true)
  }
  const openEdit = act => {
    setShowForm(false)
    setEditItem(act)
  }

  return (
    <div>
      <header>
        <h1>Aktivitäten</h1>
        <p>Gespräche, Nachfassen und weitere Schritte zu deinen Bewerbungen.</p>
        <div className="actions">
          <button className="btn btn-primary" disabled={!hasApplications} onClick={openCreate}>
            Aktivität erfassen
          </button>
        </div>
      </header>
      <ActivityDialogs
        applications={applications}
        showForm={showForm}
        closeForm={() => setShowForm(false)}
        editItem={editItem}
        closeEdit={() => setEditItem(null)}
      />
      {loading && <p>Lädt…</p>}
      <ErrorMessage>{error}</ErrorMessage>
      {!loading &&
        !error &&
        (activities.length === 0 ? (
          <ActivitiesEmpty hasApplications={hasApplications} onCreate={openCreate} />
        ) : (
          <ActivitiesList
            activities={activities}
            typeFilter={typeFilter}
            setTypeFilter={setTypeFilter}
            typeOptions={typeOptions}
            onEdit={openEdit}
            onPrep={setPrepId}
            onDelete={actions.setConfirmItem}
            onExport={actions.exportIcs}
          />
        ))}
      {prepId !== null && <InterviewPrepModal activityId={prepId} onClose={() => setPrepId(null)} />}
      {actions.confirmItem && (
        <DeleteActivityDialog
          item={actions.confirmItem}
          typeOptions={typeOptions}
          onClose={() => actions.setConfirmItem(null)}
          onConfirm={actions.confirmDelete}
        />
      )}
    </div>
  )
}
