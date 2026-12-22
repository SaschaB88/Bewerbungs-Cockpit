import React from 'react'
import { formatDay } from '../../../src/dateFormat.mjs'
import { applicationLabel } from '../../lib/format.js'
import Icon from '../Icon.jsx'
import DateText from '../DateText.jsx'
import StatusQuickSelect from '../StatusQuickSelect.jsx'

function ProofBadge({ submissions }) {
  if (!(submissions?.length > 0)) return null
  return (
    <>
      {' '}
      <span className="badge badge-proof" title={`In ${submissions.length === 1 ? 'einem Nachweis' : `${submissions.length} Nachweisen`} enthalten`}>
        Im Nachweis vom {formatDay(submissions[0].day)}
      </span>
    </>
  )
}

function Tags({ tags, onTag }) {
  if (!(Array.isArray(tags) && tags.length > 0)) return null
  return (
    <div className="tag-list">
      {tags.map(t => (
        <button
          key={t}
          type="button"
          className="tag"
          title={`Nur Bewerbungen mit Tag „${t}“ zeigen`}
          onClick={e => {
            e.stopPropagation()
            onTag(t)
          }}
        >
          {t}
        </button>
      ))}
    </div>
  )
}

function CompanyCell({ a, openDetail, onTag }) {
  return (
    <td>
      {/* Per Tastatur erreichbar; der Klick auf die Zeile bleibt für die Maus. */}
      <button type="button" className="link link-button row-link" onClick={() => openDetail(a.id)} aria-label={`Details zu ${applicationLabel(a)} öffnen`}>
        {a.company}
      </button>
      {a.archived && (
        <>
          {' '}
          <span className="badge">Archiviert</span>
        </>
      )}
      <ProofBadge submissions={a.proof_submissions} />
      <Tags tags={a.tags} onTag={onTag} />
    </td>
  )
}

function RowActions({ a, onEdit, onDuplicate, onDelete }) {
  return (
    <td>
      <div className="actions">
        <button
          className="icon-btn"
          onClick={e => {
            e.stopPropagation()
            onEdit(a)
          }}
          aria-label="Bearbeiten"
          title="Bearbeiten"
        >
          <Icon name="edit" />
        </button>
        <button
          className="icon-btn"
          onClick={e => {
            e.stopPropagation()
            onDuplicate(a)
          }}
          aria-label={`${applicationLabel(a)} duplizieren`}
          title="Duplizieren"
        >
          <Icon name="copy" />
        </button>
        <button
          className="icon-btn icon-btn-danger"
          onClick={e => {
            e.stopPropagation()
            onDelete(a)
          }}
          aria-label="Löschen"
          title="Löschen"
        >
          <Icon name="trash" />
        </button>
      </div>
    </td>
  )
}

export default function ApplicationRow({ a, selected, editing, statusOptions, openDetail, onToggle, onTag, onEdit, onDuplicate, onDelete }) {
  const rowProps = {
    className: 'row-clickable',
    onClick: e => {
      const tag = e.target.tagName.toLowerCase()
      if (
        tag === 'button' ||
        tag === 'a' ||
        tag === 'input' ||
        tag === 'select' ||
        tag === 'option' ||
        e.target.closest('button') ||
        e.target.closest('a') ||
        e.target.closest('select')
      )
        return
      openDetail(a.id)
    },
  }
  return (
    <tr {...rowProps} aria-selected={selected || undefined}>
      <td className="col-select" onClick={e => e.stopPropagation()}>
        <input type="checkbox" aria-label={`${applicationLabel(a)} auswählen`} checked={selected} onChange={() => onToggle(a.id)} />
      </td>
      <CompanyCell a={a} openDetail={openDetail} onTag={onTag} />
      <td>
        {a.role || ''}
        {a.url && (
          <div>
            <a className="link" href={a.url} target="_blank" rel="noreferrer" aria-label={`Anzeige zu ${applicationLabel(a)} öffnen`}>
              Link
            </a>
          </div>
        )}
      </td>
      <td>
        <StatusQuickSelect app={a} options={statusOptions} disabled={editing} />
      </td>
      <td>
        <DateText value={a.applied_at} />
      </td>
      <td>
        <DateText value={a.created_at} primary="relative" />
      </td>
      <RowActions a={a} onEdit={onEdit} onDuplicate={onDuplicate} onDelete={onDelete} />
    </tr>
  )
}
