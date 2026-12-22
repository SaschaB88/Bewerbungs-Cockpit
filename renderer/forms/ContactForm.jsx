import React from 'react'
import { useCompanies } from '../hooks/options.js'
import { useContactForm } from '../hooks/useContactForm.js'
import { applicationLabel } from '../lib/format.js'
import { sortForCompany } from '../lib/contactForm.js'
import FormActions from './fields/FormActions.jsx'
import { ContactApplications, ContactPersonFields } from './fields/ContactFields.jsx'

// Formular zum Anlegen (ohne item) und Bearbeiten eines Kontakts. Mit
// fixedApplication (Detailpanel) ist die Bewerbung fest vorgegeben.
export default function ContactForm({ item = null, applications = [], fixedApplication = null, onSaved, onCancel }) {
  const companies = useCompanies()
  const { form, onChange, toggleApplication, onSubmit, error, submitting } = useContactForm({ item, fixedApplication, onSaved })
  const idBase = React.useId()
  const fid = name => `${idBase}-${name}`

  return (
    <form onSubmit={onSubmit}>
      <div className="panel-header">
        <h2 className="panel-title">{item ? 'Kontakt bearbeiten' : 'Neuer Kontakt'}</h2>
        <p className="panel-subtitle">
          {fixedApplication
            ? `Wird mit „${applicationLabel(fixedApplication)}“ verknüpft.`
            : 'Ordne die Person einer Firma zu und verknüpfe sie mit beliebig vielen Bewerbungen.'}
        </p>
      </div>
      <div className="form-grid">
        <ContactPersonFields form={form} onChange={onChange} fid={fid} companies={companies} />
        {!fixedApplication && (
          <ContactApplications
            applications={sortForCompany(applications, form.companyId)}
            selectedIds={form.applicationIds}
            onToggle={toggleApplication}
            fid={fid}
          />
        )}
      </div>
      <FormActions error={error} onCancel={onCancel} submitting={submitting}>
        {submitting ? 'Speichert…' : 'Kontakt speichern'}
      </FormActions>
    </form>
  )
}
