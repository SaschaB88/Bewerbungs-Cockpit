import React from 'react'
import { CLAIM_STATUSES, formatAmount, sumExpenses } from '../../../src/expenses.mjs'
import { plural } from '../../lib/counts.js'
import ErrorMessage from '../ErrorMessage.jsx'

export const NO_FILTER = Object.freeze({ from: '', to: '', status: '' })

// Auswahl für Tabelle und PDF, darunter die Summen dazu.
export default function ExpenseFilter({ filter, setFilter, visible, exporting, onExport }) {
  const onChange = e => setFilter(prev => ({ ...prev, [e.target.name]: e.target.value }))
  const { total, byStatus } = sumExpenses(visible)
  const swapped = Boolean(filter.from && filter.to && filter.from > filter.to)
  return (
    <>
      <div className="expense-filter">
        <div className="form-row">
          <label htmlFor="expense-from">Von:</label>
          <input id="expense-from" type="date" name="from" value={filter.from} onChange={onChange} />
        </div>
        <div className="form-row">
          <label htmlFor="expense-to">Bis:</label>
          <input id="expense-to" type="date" name="to" value={filter.to} onChange={onChange} />
        </div>
        <div className="form-row">
          <label htmlFor="expense-status">Erstattung:</label>
          <select id="expense-status" name="status" value={filter.status} onChange={onChange}>
            <option value="">Alle</option>
            {CLAIM_STATUSES.map(o => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <button type="button" className="btn btn-ghost" onClick={() => setFilter(NO_FILTER)}>
          Alle anzeigen
        </button>
        <button type="button" className="btn btn-primary" disabled={!visible.length || exporting} onClick={() => onExport(filter)}>
          {exporting ? 'Erstelle PDF…' : 'Liste als PDF'}
        </button>
      </div>
      <ErrorMessage>{swapped ? 'Der Beginn des Zeitraums liegt nach dem Ende.' : null}</ErrorMessage>
      <p className="expense-sums">
        <strong>Summe: {formatAmount(total)}</strong> ({plural(visible.length, 'Eintrag', 'Einträge')})
        {CLAIM_STATUSES.filter(o => byStatus[o.value] > 0).map(o => (
          <span key={o.value}>
            {o.label}: {formatAmount(byStatus[o.value])}
          </span>
        ))}
      </p>
    </>
  )
}
