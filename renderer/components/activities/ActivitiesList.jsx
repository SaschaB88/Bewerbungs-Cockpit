import React from 'react'
import { useOpenDetail } from '../../appContext.js'
import ActivitiesTable from './ActivitiesTable.jsx'

// Filter nach Art (Review Punkt 15) über der Tabelle.
export default function ActivitiesList({ activities, typeFilter, setTypeFilter, typeOptions, ...actions }) {
  const openDetail = useOpenDetail()
  // Anzahl je Typ.
  const typeCounts = activities.reduce((acc, act) => {
    acc[act.type] = (acc[act.type] || 0) + 1
    return acc
  }, {})
  const visibleActivities = typeFilter ? activities.filter(act => act.type === typeFilter) : activities

  return (
    <div className="panel">
      <div className="actions" style={{ marginBottom: 12 }}>
        <label htmlFor="activity-type-filter">Art:</label>
        <select id="activity-type-filter" value={typeFilter} onChange={event => setTypeFilter(event.target.value)}>
          <option value="">Alle ({activities.length})</option>
          {typeOptions.map(o => (
            <option key={o.value} value={o.value}>
              {o.label} ({typeCounts[o.value] || 0})
            </option>
          ))}
        </select>
      </div>
      {visibleActivities.length === 0 && <p>Keine Aktivitäten dieser Art.</p>}
      <ActivitiesTable activities={visibleActivities} typeOptions={typeOptions} openDetail={openDetail} {...actions} />
    </div>
  )
}
