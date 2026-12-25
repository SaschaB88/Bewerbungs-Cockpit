import React from 'react'
import { COST_REQUEST_OPTIONS, COST_REQUEST_TYPES } from '../../../src/expenses.mjs'

export function ActivityKindFields({ form, onChange, fid, applications, typeOptions }) {
  return (
    <>
      <div className="form-row full">
        <label htmlFor={fid('application')}>Bewerbung*:</label>
        <select id={fid('application')} name="applicationId" value={form.applicationId} onChange={onChange} disabled={!applications.length} required>
          <option value="">Bitte auswählen</option>
          {applications.map(app => (
            <option key={app.id} value={app.id}>
              {app.company}
              {app.role ? ` (${app.role})` : ''}
            </option>
          ))}
        </select>
      </div>
      <div className="form-row">
        <label htmlFor={fid('type')}>Art*:</label>
        <select id={fid('type')} autoFocus name="type" value={form.type} onChange={onChange} required>
          <option value="">Bitte auswählen</option>
          {typeOptions.map(o => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <div className="form-row">
        <label htmlFor={fid('date')}>Datum:</label>
        <input id={fid('date')} type="datetime-local" name="date" value={form.date} onChange={onChange} />
      </div>
      {form.type === 'other' && (
        <div className="form-row full">
          <label htmlFor={fid('type-detail')}>Bezeichnung:</label>
          <input id={fid('type-detail')} name="typeDetail" value={form.typeDetail} onChange={onChange} maxLength={500} placeholder="z. B. Probearbeit" />
        </div>
      )}
    </>
  )
}

export function ActivityDetailFields({ form, onChange, fid }) {
  return (
    <>
      <div className="form-row">
        <label htmlFor={fid('location')}>Ort/Link:</label>
        <input id={fid('location')} name="location" value={form.location} onChange={onChange} maxLength={500} placeholder="Adresse oder Link zum Videocall" />
      </div>
      <div className="form-row">
        <label htmlFor={fid('participants')}>Teilnehmer:</label>
        <input
          id={fid('participants')}
          name="participants"
          value={form.participants}
          onChange={onChange}
          maxLength={500}
          placeholder="z. B. Frau Meier (HR), Teamleitung"
        />
      </div>
      {COST_REQUEST_TYPES.includes(form.type) && (
        <div className="form-row full">
          <label htmlFor={fid('cost-request')}>Antrag auf Reisekosten:</label>
          <select id={fid('cost-request')} name="cost_request" value={form.cost_request} onChange={onChange}>
            <option value="">Noch offen</option>
            {COST_REQUEST_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="form-row full">
        <label htmlFor={fid('outcome')}>Ergebnis:</label>
        <input id={fid('outcome')} name="outcome" value={form.outcome} onChange={onChange} maxLength={500} placeholder="z. B. Einladung zur zweiten Runde" />
      </div>
      <div className="form-row full">
        <label htmlFor={fid('notes')}>Notizen:</label>
        <textarea id={fid('notes')} name="notes" value={form.notes} onChange={onChange} rows={4} placeholder="Optionale Notizen" />
      </div>
    </>
  )
}
