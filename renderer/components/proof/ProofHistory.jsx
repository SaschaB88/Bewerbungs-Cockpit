import React from 'react'
import { formatDay } from '../../../src/dateFormat.mjs'
import { useResource } from '../../DataStore.jsx'

export default function ProofHistory() {
  const history = useResource('proofs').data || []
  return (
    <div className="panel" style={{ marginTop: 16 }}>
      <div className="panel-header">
        <h2 className="panel-title">Bisher erstellte Nachweise</h2>
        <p className="panel-subtitle">Jeder Export wird festgehalten, damit klar bleibt, was beim Amt eingereicht wurde.</p>
      </div>
      {history.length === 0 ? (
        <p>Noch kein Nachweis erstellt.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Erstellt am</th>
                <th>Zeitraum</th>
                <th>Format</th>
                <th>Bewerbungen</th>
              </tr>
            </thead>
            <tbody>
              {history.map(h => (
                <tr key={h.id}>
                  <td>{formatDay(h.day)}</td>
                  <td>{h.period_label}</td>
                  <td>{h.format_label}</td>
                  <td>{h.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
