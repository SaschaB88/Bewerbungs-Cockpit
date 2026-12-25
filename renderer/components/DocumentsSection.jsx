import React, { useEffect, useRef, useState } from 'react'
import { useDocumentKinds } from '../hooks/options.js'
import { useDocumentActions } from '../hooks/useDocumentActions.js'
import { useFileDrop } from '../hooks/useFileDrop.js'
import DocumentItem from './documents/DocumentItem.jsx'
import JobAdText from './documents/JobAdText.jsx'

// Dokumente pro Bewerbung (Review Punkt 14). Der Renderer kennt nur IDs; die
// Dateien wählt, kopiert und öffnet der Main-Prozess. Dateien lassen sich auch
// auf die ganze Detailansicht (dropRef) ziehen.

function AttachFile({ kinds, kind, setKind, actions }) {
  const { busy, problems, attach } = actions
  const problemsRef = useRef(null)
  // Beim Ziehen kann der Abschnitt außer Sicht sein: Fehler nicht übersehen.
  useEffect(() => {
    if (problems.length) problemsRef.current?.scrollIntoView?.({ block: 'center' })
  }, [problems])
  return (
    <>
      <div className="document-attach">
        <label htmlFor="doc-kind">Art:</label>
        <select id="doc-kind" value={kind} onChange={e => setKind(e.target.value)}>
          {kinds.map(o => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <button type="button" className="btn" onClick={attach} disabled={busy}>
          {busy ? 'Kopiere…' : 'Datei anhängen…'}
        </button>
      </div>
      <p className="panel-subtitle">
        PDF, Word, OpenDocument, Text, Bilder oder gespeicherte Webseiten, je Datei höchstens 25 MB. Du kannst Dateien auch in die Detailansicht ziehen. Die App
        legt eine Kopie in ihrem Datenordner ab.
      </p>
      {problems.length > 0 && (
        <ul ref={problemsRef} className="form-error document-problems">
          {problems.map((p, i) => (
            <li key={i}>
              {p.name}: {p.message}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function DropHint({ kinds, kind }) {
  const label = (kinds.find(o => o.value === kind) || {}).label || kind
  return (
    <div className="drop-hint">
      <strong>Loslassen, um Dateien anzuhängen</strong>
      <span>Art: {label}</span>
    </div>
  )
}

export default function DocumentsSection({ application, documents, onChanged, onError, dropRef }) {
  const kinds = useDocumentKinds()
  const [kind, setKind] = useState('cover_letter')
  const [confirmId, setConfirmId] = useState(null)
  const actions = useDocumentActions({ application, kind, onChanged, onError })
  const dragging = useFileDrop(dropRef, { disabled: actions.busy, onFiles: actions.attachFiles })

  return (
    <section className="detail-section">
      {dragging && <DropHint kinds={kinds} kind={kind} />}
      <h3 className="detail-section-title">Dokumente</h3>
      <AttachFile kinds={kinds} kind={kind} setKind={setKind} actions={actions} />
      {documents.length === 0 ? (
        <p className="panel-subtitle">Noch keine Dokumente.</p>
      ) : (
        <ul className="detail-documents">
          {documents.map(doc => (
            <DocumentItem key={doc.id} doc={doc} kinds={kinds} actions={actions} confirming={confirmId === doc.id} setConfirmId={setConfirmId} />
          ))}
        </ul>
      )}
      <JobAdText application={application} actions={actions} />
    </section>
  )
}
