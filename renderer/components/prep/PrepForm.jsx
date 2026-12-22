import React from 'react'
import { usePrepForm } from '../../hooks/usePrepForm.js'
import FormActions from '../../forms/fields/FormActions.jsx'
import PrepTextFields from './PrepTextFields.jsx'
import PrepChecklist from './PrepChecklist.jsx'

export default function PrepForm({ activity, onClose }) {
  const { form, setField, checklist, onSubmit, error, submitting } = usePrepForm(activity, onClose)
  const idBase = React.useId()
  const fid = name => `${idBase}-prep-${name}`

  return (
    <form onSubmit={onSubmit}>
      <div className="panel-header">
        <h2 className="panel-title">Gesprächsvorbereitung</h2>
        <p className="panel-subtitle">
          {activity.application_company}
          {activity.application_role ? ` (${activity.application_role})` : ''}
        </p>
      </div>
      <div className="form-grid">
        <PrepTextFields form={form} setField={setField} fid={fid} />
        <PrepChecklist items={form.checklist} checklist={checklist} />
      </div>
      <FormActions error={error} onCancel={onClose} submitting={submitting}>
        {submitting ? 'Speichert…' : 'Vorbereitung speichern'}
      </FormActions>
    </form>
  )
}
