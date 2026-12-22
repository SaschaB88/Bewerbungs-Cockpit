import React from 'react'
import { monthPeriodOf } from '../../lib/period.js'

export default function PeriodFields({ period, setPeriod }) {
  const onPeriodChange = e => setPeriod(prev => ({ ...prev, [e.target.name]: e.target.value }))
  return (
    <>
      <div className="form-grid">
        <div className="form-row">
          <label htmlFor="proof-from">Von:</label>
          <input id="proof-from" type="date" name="from" value={period.from} onChange={onPeriodChange} />
        </div>
        <div className="form-row">
          <label htmlFor="proof-to">Bis:</label>
          <input id="proof-to" type="date" name="to" value={period.to} onChange={onPeriodChange} />
        </div>
      </div>
      <div className="actions" style={{ marginTop: 12 }}>
        <button type="button" className="btn btn-ghost" onClick={() => setPeriod(monthPeriodOf(0))}>
          Dieser Monat
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => setPeriod(monthPeriodOf(-1))}>
          Letzter Monat
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => setPeriod({ from: monthPeriodOf(-2).from, to: monthPeriodOf(0).to })}>
          Letzte 3 Monate
        </button>
      </div>
    </>
  )
}
