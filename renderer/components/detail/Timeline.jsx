import React, { useState } from 'react'
import { formatTimelineDate } from '../../../src/applicationTimeline.mjs'
import { todayDayString } from '../../lib/format.js'

const TIMELINE_KIND_LABELS = {
  created: 'Erfasst',
  applied: 'Bewerbung',
  status: 'Status',
  activity: 'Aktivität',
  follow_up: 'Frist',
  deadline: 'Frist',
  closed: 'Abschluss',
}

// Tag (JJJJ-MM-TT, Ortszeit) eines ISO-Zeitpunkts.
function dayOf(iso) {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Datum eines Statuswechsels korrigieren (F2).
function StatusDateEditor({ entry, onSave }) {
  const [editing, setEditing] = useState(false)
  const [day, setDay] = useState('')
  const [saving, setSaving] = useState(false)
  if (!editing) {
    return (
      <div className="timeline-edit">
        <button
          type="button"
          className="btn btn-ghost btn-small"
          onClick={() => {
            setDay(dayOf(entry.at))
            setEditing(true)
          }}
        >
          Datum ändern
        </button>
      </div>
    )
  }
  async function submit(e) {
    e.preventDefault()
    if (!day) return
    if (day === dayOf(entry.at)) {
      setEditing(false)
      return
    }
    setSaving(true)
    const ok = await onSave(entry.historyIndex, day)
    setSaving(false)
    if (ok) setEditing(false)
  }
  return (
    <form className="timeline-edit" onSubmit={submit}>
      <input type="date" value={day} max={todayDayString()} required aria-label="Datum des Statuswechsels" onChange={e => setDay(e.target.value)} />
      <button type="submit" className="btn btn-primary btn-small" disabled={saving}>
        Speichern
      </button>
      <button type="button" className="btn btn-ghost btn-small" disabled={saving} onClick={() => setEditing(false)}>
        Abbrechen
      </button>
    </form>
  )
}

export default function Timeline({ entries, onEditStatusDate }) {
  if (!entries.length) return <p className="panel-subtitle">Noch keine Einträge.</p>
  return (
    <ol className="timeline">
      {entries.map(e => (
        <li key={e.key} className={`timeline-item timeline-${e.kind}${e.upcoming ? ' is-upcoming' : ''}`}>
          <span className="timeline-dot" aria-hidden="true" />
          <div className="timeline-body">
            <div className="timeline-head">
              <span className="timeline-title">{e.title}</span>
              {e.upcoming && <span className="badge">{e.kind === 'activity' ? 'Termin' : 'Offen'}</span>}
            </div>
            <div className="timeline-meta">
              {TIMELINE_KIND_LABELS[e.kind]} · {formatTimelineDate(e.at)}
              {e.undated ? ' (erfasst, ohne Datum)' : ''}
            </div>
            {e.detail && <div className="timeline-detail prewrap">{e.detail}</div>}
            {e.kind === 'status' && Number.isInteger(e.historyIndex) && <StatusDateEditor entry={e} onSave={onEditStatusDate} />}
          </div>
        </li>
      ))}
    </ol>
  )
}
