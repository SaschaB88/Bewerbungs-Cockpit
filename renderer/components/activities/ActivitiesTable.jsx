import React from 'react'
import ActivityRow from './ActivityRow.jsx'

export default function ActivitiesTable({ activities, ...rowProps }) {
  return (
    <div className="table-wrap">
      <table className="table activities-table">
        <thead>
          <tr>
            <th>Art</th>
            <th>Bewerbung</th>
            <th>Datum</th>
            <th>Details</th>
            <th className="col-created">Erstellt</th>
            <th>Aktionen</th>
          </tr>
        </thead>
        <tbody>
          {activities.map(act => (
            <ActivityRow key={act.id} act={act} {...rowProps} />
          ))}
        </tbody>
      </table>
    </div>
  )
}
