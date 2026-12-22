import React from 'react'
import { todayDayString } from '../../lib/format.js'
import CompanyDatalist from '../../components/CompanyDatalist.jsx'

function CompanyRoleFields({ form, onChange, fid, datalistId }) {
  return (
    <>
      <div className="form-row">
        <label htmlFor={fid('company')}>Unternehmen*:</label>
        <input
          id={fid('company')}
          autoFocus
          placeholder="z. B. OpenAI"
          name="company"
          value={form.company}
          onChange={onChange}
          list={datalistId}
          autoComplete="off"
          required
        />
        <CompanyDatalist id={datalistId} />
      </div>
      <div className="form-row">
        <label htmlFor={fid('role')}>Rolle:</label>
        <input id={fid('role')} placeholder="z. B. Software Engineer (leer bei Initiativbewerbung)" name="role" value={form.role} onChange={onChange} />
      </div>
    </>
  )
}

function StatusFields({ form, onChange, fid, item, statusOptions }) {
  return (
    <>
      <div className="form-row">
        <label htmlFor={fid('status')}>Status*:</label>
        <select id={fid('status')} name="status" value={form.status} onChange={onChange} required>
          {statusOptions.map(o => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      {item && form.status !== item.status && (
        <div className="form-row">
          <label htmlFor={fid('status_changed_at')}>Statuswechsel am:</label>
          <input id={fid('status_changed_at')} type="date" name="status_changed_at" value={form.status_changed_at} max={todayDayString()} onChange={onChange} />
        </div>
      )}
    </>
  )
}

// Die ersten Felder des Formulars: Firma, Rolle, Status und URL.
export default function ApplicationCoreFields({ form, onChange, fid, item, statusOptions, datalistId }) {
  return (
    <>
      <CompanyRoleFields form={form} onChange={onChange} fid={fid} datalistId={datalistId} />
      <StatusFields form={form} onChange={onChange} fid={fid} item={item} statusOptions={statusOptions} />
      <div className="form-row">
        <label htmlFor={fid('url')}>URL:</label>
        <input
          id={fid('url')}
          type="url"
          placeholder="https://..."
          name="url"
          value={form.url}
          onChange={onChange}
          pattern="https?://.*"
          title="Gültige URL beginnend mit http:// oder https://"
        />
      </div>
    </>
  )
}
