import React from 'react'
import { activityDetail } from '../../../src/applicationTimeline.mjs'
import { activityLabel } from '../../lib/format.js'
import Icon from '../Icon.jsx'
import DateText from '../DateText.jsx'

// Aktivitäten mit Datum ab heute gelten als Termine (Review Punkt 9).
function isUpcoming(value) {
  if (!value) return false
  const d = new Date(value)
  if (Number.isNaN(d.valueOf())) return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return d >= today
}

function RowActions({ act, companyLabel, onEdit, onPrep, onDelete, onExport }) {
  return (
    <td>
      <div className="actions">
        <button className="icon-btn" aria-label="Bearbeiten" title="Bearbeiten" onClick={() => onEdit(act)}>
          <Icon name="edit" />
        </button>
        {act.type === 'interview' && (
          <button className="icon-btn" title="Gesprächsvorbereitung" aria-label={`Gesprächsvorbereitung für ${companyLabel}`} onClick={() => onPrep(act.id)}>
            <Icon name="prep" />
          </button>
        )}
        {isUpcoming(act.date) && (
          <button className="icon-btn" aria-label="Kalender" title="Termin als Kalenderdatei (.ics) speichern" onClick={() => onExport(act.id)}>
            <Icon name="calendar" />
          </button>
        )}
        <button className="icon-btn icon-btn-danger" aria-label="Löschen" title="Löschen" onClick={() => onDelete(act)}>
          <Icon name="trash" />
        </button>
      </div>
    </td>
  )
}

export default function ActivityRow({ act, typeOptions, openDetail, onEdit, onPrep, onDelete, onExport }) {
  const companyLabel = act.application_company ? (act.application_role ? `${act.application_company} (${act.application_role})` : act.application_company) : '-'
  const rowProps = {
    className: 'row-clickable',
    onClick: event => {
      const tag = event.target.tagName.toLowerCase()
      if (tag === 'button' || event.target.closest('button') || event.target.closest('a')) return
      openDetail(act.application_id)
    },
  }
  return (
    <tr {...rowProps}>
      <td>{activityLabel(act, typeOptions)}</td>
      <td>
        {act.application_company ? (
          <button
            type="button"
            className="link link-button row-link"
            onClick={() => openDetail(act.application_id)}
            aria-label={`Details zu ${companyLabel} öffnen`}
          >
            {companyLabel}
          </button>
        ) : (
          companyLabel
        )}
      </td>
      <td>
        <DateText value={act.date} />
        {isUpcoming(act.date) && (
          <>
            {' '}
            <span className="badge">Termin</span>
          </>
        )}
      </td>
      <td className="prewrap">{activityDetail(act)}</td>
      <td className="col-created">
        <DateText value={act.created_at} primary="relative" />
      </td>
      <RowActions act={act} companyLabel={companyLabel} onEdit={onEdit} onPrep={onPrep} onDelete={onDelete} onExport={onExport} />
    </tr>
  )
}
