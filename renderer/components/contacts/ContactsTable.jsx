import React from 'react'
import { useOpenDetail } from '../../appContext.js'
import { applicationLabel } from '../../lib/format.js'
import Icon from '../Icon.jsx'
import { ContactMail, ContactPhone, ExternalLink } from '../links.jsx'

function ApplicationLinks({ applications }) {
  const openDetail = useOpenDetail()
  if ((applications || []).length === 0) return '–'
  return (
    <div className="link-list">
      {applications.map(app => (
        <button key={app.id} type="button" className="link link-button" onClick={() => openDetail(app.id)}>
          {applicationLabel(app)}
        </button>
      ))}
    </div>
  )
}

function ContactRow({ c, onEdit, onDelete }) {
  return (
    <tr>
      {/* data-sub: bei wenig Platz steht die Position unter dem Namen (B2-3). */}
      <td data-sub={c.title || undefined}>{c.name}</td>
      <td>{c.company_name || '–'}</td>
      <td>
        <ApplicationLinks applications={c.applications} />
      </td>
      <td className="col-position">{c.title || ''}</td>
      <td>
        <ContactMail value={c.email} />
      </td>
      <td>
        <ContactPhone value={c.phone} />
      </td>
      <td>{c.linkedin ? <ExternalLink value={c.linkedin} label="Profil" /> : ''}</td>
      <td>
        <div className="actions">
          <button className="icon-btn" aria-label="Bearbeiten" title="Bearbeiten" onClick={() => onEdit(c)}>
            <Icon name="edit" />
          </button>
          <button className="icon-btn icon-btn-danger" aria-label="Löschen" title="Löschen" onClick={() => onDelete(c)}>
            <Icon name="trash" />
          </button>
        </div>
      </td>
    </tr>
  )
}

export default function ContactsTable({ contacts, onEdit, onDelete }) {
  return (
    <div className="panel">
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Firma</th>
              <th>Bewerbungen</th>
              <th className="col-position">Position</th>
              <th>E-Mail</th>
              <th>Telefon</th>
              <th>LinkedIn</th>
              <th>Aktionen</th>
            </tr>
          </thead>
          <tbody>
            {contacts.map(c => (
              <ContactRow key={c.id} c={c} onEdit={onEdit} onDelete={onDelete} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
