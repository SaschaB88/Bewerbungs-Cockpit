import React from 'react'
import { useResource } from '../DataStore.jsx'
import { useReminderActions } from '../hooks/useReminderActions.js'
import InterviewPrepModal from './InterviewPrepModal.jsx'
import NextUpItem from './dashboard/NextUpItem.jsx'

const NEXT_UP_GROUPS = [
  { key: 'overdue', title: 'Überfällig' },
  { key: 'today', title: 'Heute' },
  { key: 'request', title: 'Vor dem Termin beantragen' },
  { key: 'week', title: 'Nächste 7 Tage' }, // Titel wird mit den Einstellungen (upcomingDays) ersetzt
  { key: 'hint', title: 'Nachfassen?' },
]

const days = (n, one, many) => `${n} ${n === 1 ? one : many}`

function NextUpGroup({ group, items, upcomingDays, actions, onPrep, onOpenProof }) {
  const title = group.key === 'week' ? `Nächste ${days(upcomingDays, 'Tag', 'Tage')}` : group.title
  return (
    <div className={`next-up-group next-up-${group.key}`}>
      <h3 className="next-up-title">
        {title} <span className="badge">{items.length}</span>
      </h3>
      <ul className="next-up-list">
        {items.map(item => (
          <NextUpItem key={item.key} item={item} actions={actions} onPrep={onPrep} onOpenProof={onOpenProof} />
        ))}
      </ul>
    </div>
  )
}

// "Als Nächstes" (Review Punkt 9): Fristen, Termine und Nachfass-Hinweise.
// Zusammenstellung und Texte kommen aus src/reminders.js im Main-Prozess.
export default function NextUpPanel({ onOpenProof }) {
  const data = useResource('reminders').data
  const actions = useReminderActions()
  const [prepId, setPrepId] = React.useState(null)

  if (!data) return null
  const upcomingDays = data.upcomingDays || 7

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
            <NextUpGroup
              key={g.key}
              group={g}
              items={data.groups[g.key]}
              upcomingDays={upcomingDays}
              actions={actions}
              onPrep={setPrepId}
              onOpenProof={onOpenProof}
            />
          ))
        )}
      </section>
      {prepId !== null && <InterviewPrepModal activityId={prepId} onClose={() => setPrepId(null)} />}
    </>
  )
}
