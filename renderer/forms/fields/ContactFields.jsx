import React from 'react'
import { applicationLabel } from '../../lib/format.js'

export function ContactPersonFields({ form, onChange, fid, companies }) {
  return (
    <>
      <div className="form-row">
        <label htmlFor={fid('name')}>Name*:</label>
        <input id={fid('name')} autoFocus name="name" value={form.name} onChange={onChange} placeholder="z. B. Alex Doe" required />
      </div>
      <div className="form-row">
        <label htmlFor={fid('companyId')}>Firma:</label>
        <select id={fid('companyId')} name="companyId" value={form.companyId} onChange={onChange}>
          <option value="">Ohne Firma</option>
          {companies.map(c => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div className="form-row">
        <label htmlFor={fid('title')}>Position:</label>
        <input id={fid('title')} name="title" value={form.title} onChange={onChange} placeholder="z. B. Recruiter" />
      </div>
      <div className="form-row">
        <label htmlFor={fid('email')}>E-Mail:</label>
        <input id={fid('email')} type="email" name="email" value={form.email} onChange={onChange} placeholder="alex@example.com" />
      </div>
      <div className="form-row">
        <label htmlFor={fid('phone')}>Telefon:</label>
        <input id={fid('phone')} type="tel" name="phone" value={form.phone} onChange={onChange} placeholder="+49 ..." />
      </div>
      <div className="form-row">
        <label htmlFor={fid('linkedin')}>LinkedIn:</label>
        <input id={fid('linkedin')} name="linkedin" value={form.linkedin} onChange={onChange} placeholder="https://www.linkedin.com/in/..." />
      </div>
    </>
  )
}

export function ContactApplications({ applications, selectedIds, onToggle, fid }) {
  return (
    <fieldset className="form-row full checkbox-list">
      <legend>Bewerbungen</legend>
      {applications.length === 0 ? (
        <p className="panel-subtitle">Noch keine Bewerbungen vorhanden.</p>
      ) : (
        applications.map(app => (
          <label key={app.id} htmlFor={fid(`app-${app.id}`)}>
            <input id={fid(`app-${app.id}`)} type="checkbox" checked={selectedIds.includes(app.id)} onChange={() => onToggle(app.id)} />
            {applicationLabel(app)}
          </label>
        ))
      )}
    </fieldset>
  )
}
