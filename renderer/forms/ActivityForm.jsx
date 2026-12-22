import React from 'react'
import { useActivityTypeOptions } from '../hooks/options.js'
import { useActivityForm } from '../hooks/useActivityForm.js'
import FormActions from './fields/FormActions.jsx'
import { ActivityDetailFields, ActivityKindFields } from './fields/ActivityFields.jsx'

// Formular zum Erfassen (ohne item) und Bearbeiten (mit item) einer Aktivität.
export default function ActivityForm({ applications, item = null, onCancel, onSaved }) {
  const typeOptions = useActivityTypeOptions()
  const { isEdit, form, onChange, onSubmit, error, submitting } = useActivityForm({ applications, item, typeOptions, onSaved })
  const idBase = React.useId()
  const fields = { form, onChange, fid: name => `${idBase}-activity-${name}` }

  return (
    <form onSubmit={onSubmit}>
      <div className="panel-header">
        <h2 className="panel-title">{isEdit ? 'Aktivität bearbeiten' : 'Neue Aktivität'}</h2>
        <p className="panel-subtitle">{isEdit ? 'Passe die Details deiner Aktivität an.' : 'Dokumentiere einen Schritt in deinem Bewerbungsprozess.'}</p>
      </div>
      <div className="form-grid">
        <ActivityKindFields {...fields} applications={applications} typeOptions={typeOptions} />
        <ActivityDetailFields {...fields} />
      </div>
      <FormActions error={error} onCancel={onCancel} submitting={submitting} disabled={!applications.length}>
        {submitting ? 'Speichert…' : 'Aktivität speichern'}
      </FormActions>
    </form>
  )
}
