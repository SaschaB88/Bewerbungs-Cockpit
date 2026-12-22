import React from 'react'

export default function CompanyFields({ form, onChange, fid }) {
  const text = (name, label, opts = {}) => (
    <div className={`form-row${opts.full ? ' full' : ''}`}>
      <label htmlFor={fid(name)}>{label}:</label>
      <input
        id={fid(name)}
        autoFocus={name === 'name'}
        name={name}
        value={form[name]}
        onChange={onChange}
        placeholder={opts.placeholder}
        required={opts.required}
      />
    </div>
  )

  return (
    <div className="form-grid">
      {text('name', 'Name*', { required: true, placeholder: 'z. B. Muster GmbH' })}
      {text('website', 'Website', { placeholder: 'https://…' })}
      {text('street', 'Straße und Hausnummer', { full: true })}
      {text('zip', 'PLZ')}
      {text('city', 'Ort')}
      <div className="form-row full">
        <label htmlFor={fid('notes')}>Notizen:</label>
        <textarea id={fid('notes')} name="notes" value={form.notes} onChange={onChange} rows={3} />
      </div>
    </div>
  )
}
