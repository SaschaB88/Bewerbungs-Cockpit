import { useEffect, useState } from 'react'
import { validateApplicationForm } from '../../src/applicationForm.mjs'
import { clearApplicationDraft, getApplicationDraft, saveApplicationDraft } from '../../src/applicationDraft.mjs'
import { useDataActions } from '../DataStore.jsx'
import { applicationsApi } from '../api/applications.js'
import { applicationFormValues, applicationPayload, applyApplicationFormChange } from '../forms/applicationFormState.js'
import { useSubmit } from './useSubmit.js'

// Formularwerte; bei der Neuanlage wird ein gemerkter Entwurf wiederhergestellt
// (nur im Arbeitsspeicher) und laufend mitgeführt.
function useDraftForm(item, initialValues) {
  const isEdit = Boolean(item)
  // Vorbelegte Werte (Duplizieren, F7) haben Vorrang vor einem Entwurf.
  const useInitial = !item && Boolean(initialValues)
  const [restored, setRestored] = useState(() => !item && !useInitial && getApplicationDraft() !== null)
  const [form, setForm] = useState(
    () => (useInitial ? { ...applicationFormValues(null), ...initialValues } : !item && getApplicationDraft()) || applicationFormValues(item),
  )
  // Entwurf nur im Arbeitsspeicher mitführen (nur Neuanlage).
  useEffect(() => {
    if (!isEdit) saveApplicationDraft(form, applicationFormValues(null))
  }, [form, isEdit])
  // Leert Entwurf und Formular (Verwerfen oder nach dem Anlegen).
  function resetDraft() {
    clearApplicationDraft()
    setRestored(false)
    setForm(applicationFormValues(null))
  }
  return { form, setForm, restored, resetDraft }
}

export function useApplicationForm({ item, initialValues, statusOptions, onSaved }) {
  const isEdit = Boolean(item)
  const { form, setForm, restored, resetDraft } = useDraftForm(item, initialValues)
  const { error, setError, submitting, send } = useSubmit()
  // Bewerbung steht schon in einem Nachweis und ihr Datum wurde geändert (F3):
  // erst beim zweiten Klick auf Speichern wird tatsächlich gespeichert.
  const [proofAck, setProofAck] = useState(false)
  const proofs = item?.proof_submissions || []
  const dateChangedInProof = isEdit && proofs.length > 0 && (form.applied_at || '') !== (item.applied_at || '')
  const { changed } = useDataActions()

  function onChange(e) {
    if (e.target.name === 'applied_at') setProofAck(false)
    setForm(prev => applyApplicationFormChange(prev, e))
  }

  async function onSubmit(e) {
    e.preventDefault()
    setError(null)
    const invalid = validateApplicationForm(form, statusOptions)
    if (invalid) {
      setError(invalid)
      return
    }
    if (dateChangedInProof && !proofAck) {
      setProofAck(true)
      return
    }
    await send(async () => {
      const payload = applicationPayload(form, item)
      if (isEdit) {
        await applicationsApi.updateApplication(payload)
      } else {
        await applicationsApi.createApplication(payload)
        resetDraft()
      }
      changed('application')
      onSaved && onSaved()
    })
  }

  return { form, onChange, onSubmit, error, submitting, restored, resetDraft, proofs, proofAck, dateChangedInProof }
}
