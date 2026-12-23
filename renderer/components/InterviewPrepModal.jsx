import React, { useEffect, useState } from 'react'
import { useResource } from '../DataStore.jsx'
import Modal from './Modal.jsx'
import PrepForm from './prep/PrepForm.jsx'
import ErrorMessage from './ErrorMessage.jsx'

// Dialog zur Gesprächsvorbereitung (Review 2, F12) einer Aktivität vom Typ
// Vorstellungsgespräch. Das Formular öffnet erst, wenn die Aktivitätenliste im
// Store aktuell ist: Ein veralteter Stand würde beim Speichern bereits
// Eingetragenes überschreiben. Danach bleibt der Stand fest, damit spätere
// Aktualisierungen keine Eingaben zurücksetzen.
export default function InterviewPrepModal({ activityId, onClose }) {
  const resource = useResource('activities')
  const [snapshot, setSnapshot] = useState(null)
  useEffect(() => {
    if (snapshot || !resource.fresh) return
    setSnapshot({ activity: (resource.data || []).find(a => a.id === activityId) || null })
  }, [snapshot, resource.fresh, resource.data, activityId])
  return (
    <Modal label="Gesprächsvorbereitung" onClose={onClose} wide>
      {snapshot?.activity ? (
        <PrepForm activity={snapshot.activity} onClose={onClose} />
      ) : (
        <>
          {!snapshot && resource.error ? <ErrorMessage>{resource.error}</ErrorMessage> : <p>{!snapshot ? 'Lädt…' : 'Aktivität nicht gefunden.'}</p>}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Schließen
            </button>
          </div>
        </>
      )}
    </Modal>
  )
}
