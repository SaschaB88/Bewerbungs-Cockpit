import React from 'react'
import { formatDay, formatRelative } from '../../../src/dateFormat.mjs'
import { formatAddress } from '../../lib/format.js'
import Icon from '../Icon.jsx'
import { ExternalLink } from '../links.jsx'

function RowActions({ c, onEdit, onDelete }) {
  return (
    <div className="actions">
      <button className="icon-btn" aria-label="Bearbeiten" title="Bearbeiten" onClick={() => onEdit(c)}>
        <Icon name="edit" />
      </button>
      <button
        className="icon-btn icon-btn-danger"
        aria-label="Löschen"
        disabled={c.application_count > 0}
        title={c.application_count > 0 ? 'Firmen mit Bewerbungen können nicht gelöscht werden' : 'Löschen'}
        onClick={() => onDelete(c)}
      >
        <Icon name="trash" />
      </button>
    </div>
  )
}

function CompanyRow({ c, onEdit, onDelete }) {
  const address = formatAddress(c)
  return (
    <tr>
      <td>{c.name}</td>
      <td>{address.length ? address.map((line, i) => <div key={i}>{line}</div>) : '–'}</td>
      <td>{c.website ? <ExternalLink value={c.website} label="Website" /> : '–'}</td>
      <td>
        {c.application_count}
        {c.last_applied_at ? (
          <span className="panel-subtitle">
            {' '}
            · zuletzt {formatDay(c.last_applied_at)} ({formatRelative(c.last_applied_at)})
          </span>
        ) : null}
      </td>
      <td>{c.contact_count}</td>
      <td>
        <RowActions c={c} onEdit={onEdit} onDelete={onDelete} />
      </td>
    </tr>
  )
}

export default function CompaniesTable({ companies, onEdit, onDelete }) {
  return (
    <div className="panel">
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Firma</th>
              <th>Anschrift</th>
              <th>Website</th>
              <th>Bewerbungen</th>
              <th>Kontakte</th>
              <th>Aktionen</th>
            </tr>
          </thead>
          <tbody>
            {companies.map(c => (
              <CompanyRow key={c.id} c={c} onEdit={onEdit} onDelete={onDelete} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
