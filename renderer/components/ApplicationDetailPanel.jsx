import React, { useState } from 'react'
import { buildTimeline } from '../../src/applicationTimeline.mjs'
import { trapTabKey } from '../../src/focusTrap.mjs'
import { useDuplicateApplication, useToast } from '../appContext.js'
import { useResource } from '../DataStore.jsx'
import { useApplicationFieldOptions, useStatusOptions } from '../hooks/options.js'
import { useApplicationDetail } from '../hooks/useApplicationDetail.js'
import { useBulkActions } from '../hooks/useBulkActions.js'
import { useDeleteApplication } from '../hooks/useDeleteApplication.js'
import { useDetailActions } from '../hooks/useDetailActions.js'
import { useDrawerFocus } from '../hooks/useDrawerFocus.js'
import { useUnsavedGuard } from '../hooks/useUnsavedGuard.js'
import DocumentsSection from './DocumentsSection.jsx'
import DeleteApplicationDialog from './applications/DeleteApplicationDialog.jsx'
import EditApplicationDialog from './applications/EditApplicationDialog.jsx'
import CompanySection from './detail/CompanySection.jsx'
import ContactsSection from './detail/ContactsSection.jsx'
import DetailForms from './detail/DetailForms.jsx'
import DetailHeader from './detail/DetailHeader.jsx'
import DetailSummary from './detail/DetailSummary.jsx'
import DiscardDialog from './detail/DiscardDialog.jsx'
import ProofDetailsSection from './detail/ProofDetailsSection.jsx'
import Timeline from './detail/Timeline.jsx'
import ErrorMessage from './ErrorMessage.jsx'

// Detailseite einer Bewerbung (Review Punkt 12)
//
// Seitenpanel im Renderer statt eines eigenen Fensters. Alle Werte werden als
// React-Text ausgegeben (automatisch maskiert, kein dangerouslySetInnerHTML).
// Links entstehen nur aus geprüften Werten (safeHttpUrl, safeMailto, safeTel);
// http(s)-Links öffnet der Main-Prozess über setWindowOpenHandler im
// Standardbrowser, nie in einem App-Fenster.

function DetailContent({ data, form, setForm, setError, drawerRef }) {
  const showToast = useToast()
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
      {/* Nur melden, nicht saved(): Ein offenes Formular behält seine Eingaben. */}
      <DocumentsSection
        application={a}
        documents={Array.isArray(data?.documents) ? data.documents : []}
        onChanged={showToast}
        onError={setError}
        dropRef={drawerRef}
      />
      <CompanySection company={company} otherApplications={otherApplications} statusLabel={statusLabel} label={label} fieldOptions={fieldOptions} />
      <ProofDetailsSection a={a} company={company} label={label} fieldOptions={fieldOptions} />
    </div>
  )
}

const tagNames = data => (Array.isArray(data?.tags) ? data.tags : []).map(t => t?.name).filter(Boolean)

// Die Tag-Liste wird erst geladen, wenn der Dialog offen ist.
function DetailEditDialog({ item, onClose }) {
  const tags = useResource('tags').data || []
  return <EditApplicationDialog item={item} tags={tags} onClose={onClose} />
}

// Bearbeiten, Archivieren und Löschen wie in der Liste. Nach dem Löschen
// schließt das Panel; "Rückgängig" im Toast bleibt nutzbar.
function useHeaderActions({ a, setError, onClose, hasUnsaved }) {
  const [editing, setEditing] = useState(false)
  const [unsaved, setUnsaved] = useState(false)
  const archiving = useBulkActions(a ? [a] : [], () => {})
  const deletion = useDeleteApplication(setError, onClose)
  const askDelete = () => {
    setUnsaved(hasUnsaved())
    deletion.ask(a)
  }
  return { editing, setEditing, unsaved, archiving, deletion, askDelete }
}

export default function ApplicationDetailPanel({ applicationId, onClose, leaveRef }) {
  const [form, setForm] = useState(null) // null | 'activity' | 'contact' | 'link'
  const { data, loading, error, setError } = useApplicationDetail(applicationId)
  const drawerRef = React.useRef(null)
  const discarding = useUnsavedGuard(drawerRef, leaveRef)
  const { guard } = discarding
  const close = () => guard(onClose)
  // Esc schließt erst ein offenes Formular, dann das Panel.
  const closeRef = useDrawerFocus({
    onEscape: () => (form ? guard(() => setForm(null), '.detail-form[data-unsaved]') : close()),
  })
  const duplicateApplication = useDuplicateApplication()
  const a = data?.application
  const actions = useHeaderActions({ a, setError, onClose, hasUnsaved: discarding.hasUnsaved })
  const { archiving, deletion } = actions
  const shownError = error || archiving.error

  // Die Dialoge liegen neben dem Hintergrund: Klicks darin dürfen das Panel
  // nicht schließen.
  return (
    <>
      <div className="drawer-backdrop" onClick={close}>
        <aside
          ref={drawerRef}
          className="drawer"
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-title"
          onClick={e => e.stopPropagation()}
          onKeyDown={e => trapTabKey(e, drawerRef.current)}
        >
          <DetailHeader
            a={a}
            closeRef={closeRef}
            onClose={close}
            archiveBusy={archiving.busy}
            onEdit={() => actions.setEditing(true)}
            onDuplicate={() => guard(() => duplicateApplication(a, tagNames(data)))}
            onArchive={archiving.archive}
            onDelete={actions.askDelete}
          />

          {loading && !data && <p>Lädt…</p>}
          <ErrorMessage>{shownError}</ErrorMessage>
          {!loading && !error && !a && <p>Die Bewerbung wurde nicht gefunden.</p>}

          {a && <DetailContent data={data} form={form} setForm={setForm} setError={setError} drawerRef={drawerRef} />}
        </aside>
      </div>
      {actions.editing && a && <DetailEditDialog item={{ ...a, tags: tagNames(data) }} onClose={() => actions.setEditing(false)} />}
      {discarding.asking && <DiscardDialog onKeep={discarding.keep} onDiscard={discarding.discard} />}
      {deletion.item && (
        <DeleteApplicationDialog
          item={deletion.item}
          impact={deletion.impact}
          unsaved={actions.unsaved}
          onClose={deletion.close}
          onConfirm={deletion.confirm}
        />
      )}
    </>
  )
}
