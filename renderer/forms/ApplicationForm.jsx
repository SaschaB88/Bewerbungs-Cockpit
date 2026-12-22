import React from 'react'
import { useApplicationFieldOptions, useStatusOptions } from '../hooks/options.js'
import { useApplicationForm } from '../hooks/useApplicationForm.js'
import ApplicationExtraFields from './ApplicationExtraFields.jsx'
import TagField from './TagField.jsx'
import FormActions from './fields/FormActions.jsx'
import ApplicationCoreFields from './fields/ApplicationCoreFields.jsx'
import { DraftNotice, DuplicateNotice, ProofDateNotice } from './fields/ApplicationNotices.jsx'

function submitText({ submitting, confirmProof, isEdit }) {
  if (submitting) return 'Speichert…'
  if (confirmProof) return 'Trotzdem speichern'
  return isEdit ? 'Änderungen speichern' : 'Bewerbung speichern'
}

// Ein Formular zum Anlegen (ohne item) und Bearbeiten (mit item) einer
// Bewerbung. Nach dem Anlegen ist das Formular wieder leer.
export default function ApplicationForm({ item = null, onSaved, onCancel, onLeave, tagOptions = [], initialValues = null }) {
  const isEdit = Boolean(item)
  const statusOptions = useStatusOptions()
  const fieldOptions = useApplicationFieldOptions()
  const state = useApplicationForm({ item, initialValues, statusOptions, onSaved })
  const { form, onChange, submitting, proofAck, dateChangedInProof } = state
  // IDs wie bisher: "new-app-…" beim Anlegen, "edit-app-<id>-…" beim Bearbeiten.
  const idPrefix = isEdit ? `edit-app-${item.id}` : 'new-app'
  const fid = name => `${idPrefix}-${name}`
  const datalistId = isEdit ? 'company-options-edit' : 'company-options-new'

  return (
    <form onSubmit={state.onSubmit}>
      <div className="panel-header">
        <h2 className="panel-title">{isEdit ? 'Bewerbung bearbeiten' : 'Neue Bewerbung'}</h2>
        <p className="panel-subtitle">{isEdit ? 'Felder aktualisieren und Änderungen speichern.' : 'Gib Details ein, um eine Bewerbung hinzuzufügen.'}</p>
      </div>
      {state.restored && <DraftNotice onDiscard={state.resetDraft} />}
      <div className="form-grid">
        <ApplicationCoreFields form={form} onChange={onChange} fid={fid} item={item} statusOptions={statusOptions} datalistId={datalistId} />
        <div className="form-row full">
          <label htmlFor={fid('notes')}>Notizen:</label>
          <textarea id={fid('notes')} placeholder="Optionale Notizen" name="notes" value={form.notes} onChange={onChange} rows={4} />
        </div>
        <TagField id={fid('tags')} value={form.tags} onChange={onChange} options={tagOptions} />
        <ApplicationExtraFields form={form} onChange={onChange} options={fieldOptions} idPrefix={idPrefix} showArchived={isEdit} />
      </div>
      <DuplicateNotice isEdit={isEdit} form={form} onLeave={onLeave || onCancel} />
      {dateChangedInProof && <ProofDateNotice proofs={state.proofs} item={item} proofAck={proofAck} />}
      <FormActions error={state.error} onCancel={onCancel} submitting={submitting}>
        {submitText({ submitting, confirmProof: proofAck && dateChangedInProof, isEdit })}
      </FormActions>
    </form>
  )
}
