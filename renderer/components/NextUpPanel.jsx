import React from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { formatDay } from '../../src/dateFormat.mjs'
import { useDataActions, useResource } from '../DataStore.jsx'
import { useOpenDetail, useToast } from '../appContext.js'
import InterviewPrepModal from './InterviewPrepModal.jsx'
import { activitiesApi } from '../api/activities.js'
import { dashboardApi } from '../api/dashboard.js'

const NEXT_UP_GROUPS = [
  { key: 'overdue', title: 'Überfällig' },
  { key: 'today', title: 'Heute' },
  { key: 'week', title: 'Nächste 7 Tage' }, // Titel wird mit den Einstellungen (upcomingDays) ersetzt
  { key: 'hint', title: 'Nachfassen?' },
]

// "Als Nächstes" (Review Punkt 9): Fristen, Termine und Nachfass-Hinweise.
// Zusammenstellung und Texte kommen aus src/reminders.js im Main-Prozess.
export default function NextUpPanel() {
  const openDetail = useOpenDetail()
  const showToast = useToast()
  const data = useResource('reminders').data
  const { changed } = useDataActions()
  const [busyKey, setBusyKey] = React.useState(null)
  const [prepId, setPrepId] = React.useState(null)

  async function exportIcs(item) {
    try {
      const res = await activitiesApi.exportActivityIcs(item.activity_id)
      if (res?.ok) showToast(`Kalenderdatei gespeichert: ${res.path}`)
    } catch (err) {
      showToast(userMessage(err), 'error')
    }
  }

  // Nur Nachfass-Erinnerungen und -Hinweise lassen sich abhaken oder verschieben;
  // Bewerbungsschluss und Rückmeldefrist setzt jemand anderes.
  const canAct = item => item.kind === 'follow_up' || item.kind === 'follow_up_hint'

  async function act(item, action) {
    setBusyKey(item.key)
    try {
      await dashboardApi.actOnReminder({ applicationId: item.application_id, action })
      changed('activity')
      changed('application')
      showToast(action === 'done' ? `Nachfassen bei ${item.company} erledigt` : `Nachfassen bei ${item.company} verschoben`)
    } catch (err) {
      showToast(userMessage(err), 'error')
    } finally {
      setBusyKey(null)
    }
  }

  if (!data) return null
  const upcomingDays = data.upcomingDays || 7
  const groupTitle = g => (g.key === 'week' ? `Nächste ${upcomingDays} ${upcomingDays === 1 ? 'Tag' : 'Tage'}` : g.title)

  // Der Dialog steht neben dem Panel, nicht darin: .panel bildet einen eigenen
  // Stapelkontext (z-index 2), sonst läge der Dialog hinter späteren Panels.
  return (
    <>
      <section className="panel next-up-panel">
        <h2 className="panel-title">Als Nächstes</h2>
        {data.total === 0 ? (
          <p className="panel-subtitle">
            Keine offenen Fristen oder Termine in den nächsten {upcomingDays} {upcomingDays === 1 ? 'Tag' : 'Tagen'}.
          </p>
        ) : (
          NEXT_UP_GROUPS.filter(g => data.groups[g.key]?.length).map(g => (
            <div key={g.key} className={`next-up-group next-up-${g.key}`}>
              <h3 className="next-up-title">
                {groupTitle(g)} <span className="badge">{data.groups[g.key].length}</span>
              </h3>
              <ul className="next-up-list">
                {data.groups[g.key].map(item => (
                  <li key={item.key} className="next-up-item">
                    <span className={`next-up-kind kind-${item.kind}`}>{item.kind === 'appointment' ? item.title : item.label}</span>
                    <button type="button" className="link next-up-company" onClick={() => openDetail(item.application_id)}>
                      {item.company}
                      {item.role ? ` (${item.role})` : ''}
                    </button>
                    <span className="next-up-when">
                      {item.day ? `${formatDay(item.day)}, ` : ''}
                      {item.when}
                    </span>
                    {canAct(item) && (
                      <span className="next-up-actions" role="group" aria-label={`Aktionen für ${item.company}`}>
                        <button type="button" className="btn btn-ghost btn-small" disabled={busyKey === item.key} onClick={() => act(item, 'done')}>
                          Erledigt
                        </button>
                        <button type="button" className="btn btn-ghost btn-small" disabled={busyKey === item.key} onClick={() => act(item, 'snooze3')}>
                          +3 Tage
                        </button>
                        <button type="button" className="btn btn-ghost btn-small" disabled={busyKey === item.key} onClick={() => act(item, 'snooze7')}>
                          +1 Woche
                        </button>
                      </span>
                    )}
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
                        onClick={() => setPrepId(item.activity_id)}
                      >
                        Vorbereitung{prepBadge(item)}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>
      {prepId !== null && <InterviewPrepModal activityId={prepId} onClose={() => setPrepId(null)} />}
    </>
  )
}

// Kurzstand der Checkliste am Button, z. B. " (2/5)".
function prepBadge(item) {
  const p = item.prep_progress
  return p && p.total ? ` (${p.done}/${p.total})` : ''
}
