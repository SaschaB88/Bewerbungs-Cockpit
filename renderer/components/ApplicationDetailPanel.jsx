import React, { useState } from 'react'
import { buildTimeline } from '../../src/applicationTimeline.mjs'
import { trapTabKey } from '../../src/focusTrap.mjs'
import { useDuplicateApplication } from '../appContext.js'
import { useApplicationFieldOptions, useStatusOptions } from '../hooks/options.js'
import { useApplicationDetail } from '../hooks/useApplicationDetail.js'
import { useDetailActions } from '../hooks/useDetailActions.js'
import { useDrawerFocus } from '../hooks/useDrawerFocus.js'
import DocumentsSection from './DocumentsSection.jsx'
import CompanySection from './detail/CompanySection.jsx'
import ContactsSection from './detail/ContactsSection.jsx'
import DetailForms from './detail/DetailForms.jsx'
import DetailHeader from './detail/DetailHeader.jsx'
import DetailSummary from './detail/DetailSummary.jsx'
import ProofDetailsSection from './detail/ProofDetailsSection.jsx'
import Timeline from './detail/Timeline.jsx'

// Detailseite einer Bewerbung (Review Punkt 12)
//
// Seitenpanel im Renderer statt eines eigenen Fensters. Alle Werte werden als
// React-Text ausgegeben (automatisch maskiert, kein dangerouslySetInnerHTML).
// Links entstehen nur aus geprüften Werten (safeHttpUrl, safeMailto, safeTel);
// http(s)-Links öffnet der Main-Prozess über setWindowOpenHandler im
// Standardbrowser, nie in einem App-Fenster.

function DetailContent({ data, form, setForm, setError }) {
  const statusOptions = useStatusOptions()
  const fieldOptions = useApplicationFieldOptions()
  const a = data.application
  const { saved, editStatusDate, unlinkContact } = useDetailActions({ a, setForm, setError })
  const statusLabel = key => (statusOptions.find(o => o.value === key) || {}).label || key
  const label = (list, value) => (list.find(o => o.value === value) || {}).label || value || ''
  const timeline = buildTimeline(data, { statusLabel })
  const contacts = Array.isArray(data.contacts) ? data.contacts : []
  const company = data.company || null
  const otherApplications = Array.isArray(data.other_applications) ? data.other_applications : []

  return (
    <div className="drawer-content">
      <DetailSummary a={a} tags={tagNames(data)} statusOptions={statusOptions} />
      <DetailForms a={a} contacts={contacts} form={form} setForm={setForm} saved={saved} />
      <section className="detail-section">
        <h3 className="detail-section-title">Zeitstrahl</h3>
        <Timeline entries={timeline} onEditStatusDate={editStatusDate} />
      </section>
      <ContactsSection a={a} contacts={contacts} onUnlink={unlinkContact} />
      <DocumentsSection application={a} documents={Array.isArray(data?.documents) ? data.documents : []} onChanged={saved} onError={setError} />
      <CompanySection company={company} otherApplications={otherApplications} statusLabel={statusLabel} label={label} fieldOptions={fieldOptions} />
      <ProofDetailsSection a={a} company={company} label={label} fieldOptions={fieldOptions} />
    </div>
  )
}

const tagNames = data => (Array.isArray(data?.tags) ? data.tags : []).map(t => t?.name).filter(Boolean)

export default function ApplicationDetailPanel({ applicationId, onClose }) {
  const [form, setForm] = useState(null) // null | 'activity' | 'contact' | 'link'
  const { data, loading, error, setError } = useApplicationDetail(applicationId)
  const closeRef = useDrawerFocus({ form, setForm, onClose })
  const drawerRef = React.useRef(null)
  const duplicateApplication = useDuplicateApplication()
  const a = data?.application

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside
        ref={drawerRef}
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-title"
        onClick={e => e.stopPropagation()}
        onKeyDown={e => trapTabKey(e, drawerRef.current)}
      >
        <DetailHeader a={a} closeRef={closeRef} onClose={onClose} onDuplicate={() => duplicateApplication(a, tagNames(data))} />

        {loading && !data && <p>Lädt…</p>}
        {error && <p className="form-error">{error}</p>}
        {!loading && !error && !a && <p>Die Bewerbung wurde nicht gefunden.</p>}

        {a && <DetailContent data={data} form={form} setForm={setForm} setError={setError} />}
      </aside>
    </div>
  )
}
