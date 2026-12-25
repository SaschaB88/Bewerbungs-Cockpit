import React from 'react'
import { formatDay } from '../../../src/dateFormat.mjs'
import { CLAIM_STATUSES, EXPENSE_KINDS, formatAmount, optionText } from '../../../src/expenses.mjs'
import { useOpenDetail } from '../../appContext.js'
import Icon from '../Icon.jsx'

function ApplicationCell({ item }) {
  const openDetail = useOpenDetail()
  if (!item.application_id) return null
  if (item.application_deleted) return <span className="muted">{item.application_label || 'Bewerbung'} (gelöscht)</span>
  return (
    <button
      type="button"
      className="link link-button row-link"
      onClick={() => openDetail(item.application_id)}
      aria-label={`Details zu ${item.application_label} öffnen`}
    >
      {item.application_label}
    </button>
  )
}

function ExpenseRow({ item, onEdit, onDelete, onStatus }) {
  const kind = optionText(EXPENSE_KINDS, item.kind)
  const name = `${kind} vom ${formatDay(item.date)}`
  return (
    <tr>
      <td>{formatDay(item.date)}</td>
      <td>
        {kind}
        {item.description && <div className="muted">{item.description}</div>}
      </td>
      <td>
        <ApplicationCell item={item} />
      </td>
      <td className="num">{formatAmount(item.amount_cents)}</td>
      <td>
        <select aria-label={`Erstattung für ${name}`} value={item.claim_status} onChange={e => onStatus(item, e.target.value)}>
          {CLAIM_STATUSES.map(o => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </td>
      <td>
        <div className="actions">
          <button type="button" className="icon-btn" aria-label={`${name} bearbeiten`} title="Bearbeiten" onClick={() => onEdit(item)}>
            <Icon name="edit" />
          </button>
          <button type="button" className="icon-btn icon-btn-danger" aria-label={`${name} löschen`} title="Löschen" onClick={() => onDelete(item)}>
            <Icon name="trash" />
          </button>
        </div>
      </td>
    </tr>
  )
}

export default function ExpensesTable({ items, ...rowProps }) {
  return (
    <div className="table-wrap">
      <table className="table expenses-table">
        <thead>
          <tr>
            <th>Datum</th>
            <th>Art</th>
            <th>Bewerbung</th>
            <th className="num">Betrag</th>
            <th>Erstattung</th>
            <th>Aktionen</th>
          </tr>
        </thead>
        <tbody>
          {items.map(item => (
            <ExpenseRow key={item.id} item={item} {...rowProps} />
          ))}
        </tbody>
      </table>
    </div>
  )
}
