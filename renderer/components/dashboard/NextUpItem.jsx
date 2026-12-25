import React from 'react'
import { formatDay } from '../../../src/dateFormat.mjs'
import { useOpenDetail } from '../../appContext.js'

// Nur Nachfass-Erinnerungen und -Hinweise lassen sich abhaken oder verschieben;
// Bewerbungsschluss und Rückmeldefrist setzt jemand anderes.
const canAct = item => item.kind === 'follow_up' || item.kind === 'follow_up_hint'

// Kurzstand der Checkliste am Button, z. B. " (2/5)".
function prepBadge(item) {
  const p = item.prep_progress
  return p && p.total ? ` (${p.done}/${p.total})` : ''
}

function ReminderButtons({ item, busy, act }) {
  return (
    <span className="next-up-actions" role="group" aria-label={`Aktionen für ${item.company}`}>
      <button type="button" className="btn btn-ghost btn-small" disabled={busy} onClick={() => act(item, 'done')}>
        Erledigt
      </button>
      <button type="button" className="btn btn-ghost btn-small" disabled={busy} onClick={() => act(item, 'snooze3')}>
        +3 Tage
      </button>
      <button type="button" className="btn btn-ghost btn-small" disabled={busy} onClick={() => act(item, 'snooze7')}>
        +1 Woche
      </button>
    </span>
  )
}

// Der Antrag auf Reisekosten (N2) muss vor dem Termin gestellt sein.
function CostRequestButtons({ item, busy, setCostRequest }) {
  return (
    <span className="next-up-actions" role="group" aria-label={`Reisekosten für ${item.company}`}>
      <button type="button" className="btn btn-ghost btn-small" disabled={busy} onClick={() => setCostRequest(item, 'requested')}>
        Beantragt
      </button>
      <button type="button" className="btn btn-ghost btn-small" disabled={busy} onClick={() => setCostRequest(item, 'not_needed')}>
        Nicht nötig
      </button>
    </span>
  )
}

// Der Abgabetermin (N6) führt zum Nachweis, alles andere zur Bewerbung.
function ItemTarget({ item, onOpenProof }) {
  const openDetail = useOpenDetail()
  if (item.kind === 'proof') {
    return (
      <>
        <button type="button" className="link next-up-company" onClick={() => onOpenProof && onOpenProof(item.period)}>
          {item.title}
        </button>
        <span className="next-up-note">{item.note}</span>
      </>
    )
  }
  return (
    <>
      <button type="button" className="link next-up-company" onClick={() => openDetail(item.application_id)}>
        {item.company}
        {item.role ? ` (${item.role})` : ''}
      </button>
      {item.kind === 'cost_request' && <span className="next-up-note">{item.title}</span>}
    </>
  )
}

export default function NextUpItem({ item, actions, onPrep, onOpenProof }) {
  const { busyKey, act, exportIcs, setCostRequest } = actions
  return (
    <li className="next-up-item">
      <span className={`next-up-kind kind-${item.kind}`}>{item.kind === 'appointment' ? item.title : item.label}</span>
      <ItemTarget item={item} onOpenProof={onOpenProof} />
      <span className="next-up-when">
        {item.day ? `${formatDay(item.day)}, ` : ''}
        {item.when}
      </span>
      {canAct(item) && <ReminderButtons item={item} busy={busyKey === item.key} act={act} />}
      {item.kind === 'cost_request' && <CostRequestButtons item={item} busy={busyKey === item.key} setCostRequest={setCostRequest} />}
      {item.kind === 'appointment' && (
        <button type="button" className="btn btn-ghost btn-small" onClick={() => exportIcs(item)}>
          .ics
        </button>
      )}
      {item.prep_available && (
        <button
          type="button"
          className="btn btn-ghost btn-small"
          aria-label={`Gesprächsvorbereitung für ${item.company}`}
          onClick={() => onPrep(item.activity_id)}
        >
          Vorbereitung{prepBadge(item)}
        </button>
      )}
    </li>
  )
}
