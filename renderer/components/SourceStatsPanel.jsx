import React, { useState } from 'react'

// Auswertung nach Fundstelle und Art (Review F11). Die Zahlen kommen fertig
// aus src/sourceStats.js im Main-Prozess.

const GROUPS = [
  { key: 'bySource', label: 'Fundstelle', title: 'Nach Fundstelle' },
  { key: 'byChannel', label: 'Art', title: 'Nach Art der Bewerbung' },
]

const PERIODS = [
  { key: 'weekly', label: 'Woche', title: 'Bewerbungen pro Woche' },
  { key: 'monthly', label: 'Monat', title: 'Bewerbungen pro Monat' },
]

function rate(value) {
  return value === null || value === undefined ? '–' : `${value} %`
}

function Switch({ name, options, value, onChange }) {
  return (
    <div className="btn-group" role="group" aria-label={name}>
      {options.map(o => (
        <button
          key={o.key}
          type="button"
          className={`btn btn-small ${value === o.key ? 'btn-primary' : 'btn-ghost'}`}
          aria-pressed={value === o.key}
          onClick={() => onChange(o.key)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function GroupTable({ rows, groupLabel }) {
  return (
    <table className="table source-table">
      <thead>
        <tr>
          <th scope="col">{groupLabel}</th>
          <th scope="col" className="num">
            Beworben
          </th>
          <th scope="col" className="num">
            Antwort
          </th>
          <th scope="col" className="num">
            Gespräch
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(r => (
          <tr key={r.key || 'none'}>
            <th scope="row">{r.label}</th>
            <td className="num">{r.sent}</td>
            <td className="num">
              {r.response} <span className="muted">({rate(r.responseRate)})</span>
            </td>
            <td className="num">
              {r.interview} <span className="muted">({rate(r.interviewRate)})</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Timeline({ series, ariaLabel }) {
  const max = Math.max(1, ...series.map(s => s.count))
  return (
    <ul className="bar-list" aria-label={ariaLabel}>
      {series.map(s => (
        <li key={s.key} className="bar-row">
          <span className="bar-label">{s.label}</span>
          <span className="bar-track">
            <span className="bar-fill" style={{ width: `${Math.round((s.count / max) * 100)}%` }} />
          </span>
          <span className="bar-value">{s.count}</span>
        </li>
      ))}
    </ul>
  )
}

export default function SourceStatsPanel({ sources }) {
  const [group, setGroup] = useState('bySource')
  const [period, setPeriod] = useState('weekly')
  if (!sources || !sources.sent) return null
  const g = GROUPS.find(x => x.key === group)
  const p = PERIODS.find(x => x.key === period)
  return (
    <section className="panel source-stats-panel" aria-label="Auswertung nach Fundstelle und Art">
      <div className="overview-grid">
        <div>
          <div className="source-head">
            <h2 className="panel-title">{g.title}</h2>
            <Switch name="Gruppierung" options={GROUPS} value={group} onChange={setGroup} />
          </div>
          <GroupTable rows={sources[group]} groupLabel={g.label} />
        </div>
        <div>
          <div className="source-head">
            <h2 className="panel-title">{p.title}</h2>
            <Switch name="Zeitraum" options={PERIODS} value={period} onChange={setPeriod} />
          </div>
          <Timeline series={sources[period]} ariaLabel={p.title} />
        </div>
      </div>
    </section>
  )
}
