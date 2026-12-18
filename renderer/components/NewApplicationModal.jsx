import React from 'react'
import { useResource } from '../DataStore.jsx'
import Modal from './Modal.jsx'
import ApplicationForm from '../forms/ApplicationForm.jsx'
import { clearApplicationDraft, hasApplicationDraft } from '../../src/applicationDraft.mjs'

// Dialog "Neue Bewerbung", erreichbar von überall (Buttons und Strg+N).
// Die Eingaben bleiben als Entwurf im Arbeitsspeicher, bis sie gespeichert oder
// bewusst verworfen werden (Abbrechen, Esc mit Rückfrage). Nur der Wechsel zu
// einer vorhandenen Bewerbung (onLeave) behält den Entwurf.
export default function NewApplicationModal({ onClose, onCreated }) {
  const tags = useResource('tags').data || []
  const [startsWithDraft] = React.useState(() => hasApplicationDraft())
  const discard = () => { clearApplicationDraft(); onClose() }
  return (
    <Modal label="Neue Bewerbung" onClose={discard} wide initiallyDirty={startsWithDraft}>
      <ApplicationForm tagOptions={tags} onSaved={onCreated} onCancel={discard} onLeave={onClose} />
    </Modal>
  )
}
