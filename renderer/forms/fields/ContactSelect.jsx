import React from 'react'

const optionLabel = c => `${c.name}${c.company_name ? ` (${c.company_name})` : ''}`

const options = contacts =>
  contacts.map(c => (
    <option key={c.id} value={c.id}>
      {optionLabel(c)}
    </option>
  ))

// Auswahl eines Kontakts; Kontakte derselben Firma stehen oben.
export default function ContactSelect({ candidates, application, selected, setSelected }) {
  const selectId = React.useId()
  const sameCompany = candidates.filter(c => c.company_id && c.company_id === application.company_id)
  const others = candidates.filter(c => !(c.company_id && c.company_id === application.company_id))
  return (
    <div className="form-row full">
      <label htmlFor={selectId}>Kontakt:</label>
      <select id={selectId} value={selected} onChange={e => setSelected(e.target.value)} autoFocus>
        <option value="">Bitte auswählen</option>
        {sameCompany.length > 0 && <optgroup label={`Bei ${application.company}`}>{options(sameCompany)}</optgroup>}
        {others.length > 0 && <optgroup label="Weitere Kontakte">{options(others)}</optgroup>}
      </select>
    </div>
  )
}
