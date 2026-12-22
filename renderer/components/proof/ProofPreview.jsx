import React from 'react'

function PreviewRow({ r }) {
  const address = [r.street, [r.zip, r.city].filter(Boolean).join(' ')].filter(Boolean).join(', ')
  return (
    <tr>
      <td>{r.number}</td>
      <td>{r.date}</td>
      <td>
        <strong>{r.company}</strong>
        {address && <div className="proof-sub">{address}</div>}
      </td>
      <td>
        {r.role}
        {r.placement && <div className="proof-sub">Vermittlungsvorschlag: {r.placement}</div>}
      </td>
      <td>{r.channel}</td>
      <td>{r.result}</td>
    </tr>
  )
}

function PreviewTable({ rows }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Nr.</th>
            <th>Datum</th>
            <th>Arbeitgeber mit Anschrift</th>
            <th>Stelle</th>
            <th>Art der Bewerbung</th>
            <th>Ergebnis / Stand</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <PreviewRow key={r.number} r={r} />
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function ProofPreview({ report }) {
  const rows = report.rows || []
  const countText = `${rows.length} ${rows.length === 1 ? 'Bewerbung' : 'Bewerbungen'}`
  return (
    <div className="panel" style={{ marginTop: 16 }}>
      <div className="panel-header">
        <h2 className="panel-title">Vorschau</h2>
        <p className="panel-subtitle">
          {countText} vom {report.periodLabel}
        </p>
      </div>
      {rows.length === 0 ? <p>Keine Bewerbungen im gewählten Zeitraum.</p> : <PreviewTable rows={rows} />}
    </div>
  )
}
