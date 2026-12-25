import React from 'react'
import { CLAIM_STATUSES, EXPENSE_KINDS, MAX_EXPENSE_TEXT_LENGTH } from '../../src/expenses.mjs'
import { useExpenseForm } from '../hooks/useExpenseForm.js'
import { applicationLabel } from '../lib/format.js'
import FormActions from './fields/FormActions.jsx'

function Options({ options }) {
  return options.map(o => (
    <option key={o.value} value={o.value}>
      {o.label}
    </option>
  ))
}

function MainFields({ form, onChange, fid }) {
  return (
    <>
      <div className="form-row">
        <label htmlFor={fid('kind')}>Art*:</label>
        <select id={fid('kind')} autoFocus name="kind" value={form.kind} onChange={onChange} required>
          <option value="">Bitte auswählen</option>
          <Options options={EXPENSE_KINDS} />
        </select>
      </div>
      <div className="form-row">
        <label htmlFor={fid('amount')}>Betrag in Euro*:</label>
        <input id={fid('amount')} name="amount" inputMode="decimal" value={form.amount} onChange={onChange} placeholder="z. B. 12,50" required />
      </div>
      <div className="form-row">
        <label htmlFor={fid('date')}>Datum*:</label>
        <input id={fid('date')} type="date" name="date" value={form.date} onChange={onChange} required />
      </div>
      <div className="form-row">
        <label htmlFor={fid('claim_status')}>Erstattung:</label>
        <select id={fid('claim_status')} name="claim_status" value={form.claim_status} onChange={onChange}>
          <Options options={CLAIM_STATUSES} />
        </select>
      </div>
    </>
  )
}

// Formular zum Erfassen (ohne item) und Bearbeiten (mit item) von Kosten.
export default function ExpenseForm({ applications, item = null, onCancel, onSaved }) {
  const { form, onChange, onSubmit, error, submitting } = useExpenseForm({ item, onSaved })
  const idBase = React.useId()
  const fid = name => `${idBase}-expense-${name}`
  return (
    <form onSubmit={onSubmit}>
      <div className="panel-header">
        <h2 className="panel-title">{item ? 'Kosten bearbeiten' : 'Kosten erfassen'}</h2>
        <p className="panel-subtitle">Für Fahrten den Betrag eintragen, den dein Amt ansetzt, und die Strecke in die Beschreibung schreiben.</p>
      </div>
      <div className="form-grid">
        <MainFields form={form} onChange={onChange} fid={fid} />
        <div className="form-row full">
          <label htmlFor={fid('application')}>Bewerbung:</label>
          <select id={fid('application')} name="application_id" value={form.application_id} onChange={onChange}>
            <option value="">Keine bestimmte Bewerbung</option>
            {item?.application_deleted && <option value={item.application_id}>{item.application_label || 'Gelöschte Bewerbung'} (gelöscht)</option>}
            {applications.map(app => (
              <option key={app.id} value={app.id}>
                {applicationLabel(app)}
              </option>
            ))}
          </select>
        </div>
        <div className="form-row full">
          <label htmlFor={fid('description')}>Beschreibung:</label>
          <input
            id={fid('description')}
            name="description"
            value={form.description}
            onChange={onChange}
            maxLength={MAX_EXPENSE_TEXT_LENGTH}
            placeholder="z. B. Hin- und Rückfahrt Köln–Bonn mit der Bahn"
          />
        </div>
      </div>
      <FormActions error={error} onCancel={onCancel} submitting={submitting}>
        {submitting ? 'Speichert…' : 'Kosten speichern'}
      </FormActions>
    </form>
  )
}
