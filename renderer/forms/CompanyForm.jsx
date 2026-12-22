import React from 'react'
import { useCompanyForm } from '../hooks/useCompanyForm.js'
import FormActions from './fields/FormActions.jsx'
import CompanyFields from './fields/CompanyFields.jsx'

export default function CompanyForm({ item = null, onSaved, onCancel }) {
  const { form, onChange, onSubmit, error, submitting } = useCompanyForm({ item, onSaved })
  const idBase = React.useId()

  return (
    <form onSubmit={onSubmit}>
      <div className="panel-header">
        <h2 className="panel-title">{item ? 'Firma bearbeiten' : 'Neue Firma'}</h2>
        <p className="panel-subtitle">
          {item
            ? 'Ein neuer Name gilt auch für alle Bewerbungen dieser Firma.'
            : 'Die Anschrift wird für den Nachweis verwendet, wenn eine Bewerbung keine eigene hat.'}
        </p>
      </div>
      <CompanyFields form={form} onChange={onChange} fid={name => `${idBase}-${name}`} />
      <FormActions error={error} onCancel={onCancel} submitting={submitting}>
        {submitting ? 'Speichert…' : 'Firma speichern'}
      </FormActions>
    </form>
  )
}
