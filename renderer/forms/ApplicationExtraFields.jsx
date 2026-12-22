import React from 'react'
import LockedSelect from '../components/LockedSelect.jsx'

// Zusätzliche Bewerbungsfelder (Nachweis beim Amt). Die Auswahllisten kommen
// aus src/applicationFields.js über IPC (useApplicationFieldOptions).

const OTHER = '__other__'

// Fundstelle: Auswahlliste mit "Sonstiges" am Ende. Dahinter erscheint ein
// Textfeld für Zeitungen, andere Portale usw. Gespeichert wird der Text selbst
// (Freitext wie bisher). Statt <datalist>, weil dessen Popup das Mausrad an die
// Seite durchreicht und nicht per Tastatur bedienbar genug ist.
function SourceField({ form, onChange, sources, idPrefix }) {
  const known = sources.includes(form.source)
  // Eigener Wert (nicht in der Liste) heißt "Sonstiges". Solange die Liste noch
  // lädt, gilt ein vorhandener Wert nicht als eigener.
  const other = form.source_other || (sources.length > 0 && !!form.source && !known)
  const emit = (name, value, type = 'text') => onChange({ target: { name, value, type, checked: value } })
  const selectValue = other ? OTHER : form.source || ''

  function choose(e) {
    const value = e.target.value
    if (value === OTHER) {
      emit('source_other', true, 'checkbox')
      // Eine bisher gewählte Fundstelle aus der Liste nicht als Freitext mitnehmen.
      if (known) emit('source', '')
    } else {
      emit('source_other', false, 'checkbox')
      emit('source', value)
    }
  }

  return (
    <>
      <div className="form-row">
        <label htmlFor={`${idPrefix}-source`}>Fundstelle:</label>
        <LockedSelect id={`${idPrefix}-source`} value={selectValue} onChange={choose}>
          <option value="">–</option>
          {sources.map(s => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
          <option value={OTHER}>Sonstiges …</option>
        </LockedSelect>
      </div>
      {other && (
        <div className="form-row">
          <label htmlFor={`${idPrefix}-source-other`}>Fundstelle (Sonstiges):</label>
          <input
            id={`${idPrefix}-source-other`}
            name="source"
            value={form.source}
            onChange={onChange}
            placeholder="z. B. Zeitung, Online-Anzeige, Aushang"
            autoFocus={!form.source}
          />
        </div>
      )}
    </>
  )
}

// Die Feldarten des Abschnitts, an ein Formular gebunden.
function fieldHelpers({ form, onChange, idPrefix }) {
  const id = name => `${idPrefix}-${name}`
  const select = (name, label, list) => (
    <div className="form-row">
      <label htmlFor={id(name)}>{label}:</label>
      <LockedSelect id={id(name)} name={name} value={form[name]} onChange={onChange}>
        <option value="">–</option>
        {list.map(o => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </LockedSelect>
    </div>
  )
  const text = (name, label, props = {}) => (
    <div className={`form-row${props.full ? ' full' : ''}`}>
      <label htmlFor={id(name)}>{label}:</label>
      <input id={id(name)} name={name} value={form[name]} onChange={onChange} placeholder={props.placeholder} list={props.list} />
    </div>
  )
  const date = (name, label) => (
    <div className="form-row">
      <label htmlFor={id(name)}>{label}:</label>
      <input id={id(name)} type="date" name={name} value={form[name]} onChange={onChange} />
    </div>
  )
  return { id, select, text, date }
}

function ProofGroup({ fields, form, onChange, options, idPrefix }) {
  const { id, select, text, date } = fields
  return (
    <>
      <h3 className="form-section-title">Nachweis</h3>
      {date('applied_at', 'Beworben am')}
      {select('channel', 'Art der Bewerbung', options.channels)}
      <SourceField form={form} onChange={onChange} sources={options.sources} idPrefix={idPrefix} />
      {text('reference_number', 'Kennziffer', { placeholder: 'Referenz aus der Anzeige' })}
      <div className="form-row full checkbox">
        <label htmlFor={id('placement_proposal')}>
          <input id={id('placement_proposal')} type="checkbox" name="placement_proposal" checked={form.placement_proposal} onChange={onChange} />
          Vermittlungsvorschlag der Agentur / des Jobcenters
        </label>
      </div>
      {form.placement_proposal && text('vv_number', 'VV-Nummer')}
      {form.placement_proposal && date('vv_response_due', 'Rückmeldung bis')}
    </>
  )
}

function DeadlineGroup({ fields }) {
  const { date } = fields
  return (
    <>
      <h3 className="form-section-title">Fristen</h3>
      {date('deadline', 'Bewerbungsschluss')}
      {date('follow_up_at', 'Nachfassen am')}
    </>
  )
}

function EmployerGroup({ fields, options }) {
  const { text, select } = fields
  return (
    <>
      <h3 className="form-section-title">Arbeitgeber und Stelle</h3>
      <p className="form-row full panel-subtitle">
        Die Anschrift nur eintragen, wenn sie von der Anschrift der Firma abweicht (z. B. Niederlassung). Sonst gilt die Firmenanschrift von der Seite „Firmen“.
      </p>
      {text('employer_street', 'Straße und Hausnummer', { full: true })}
      {text('employer_zip', 'PLZ')}
      {text('employer_city', 'Ort')}
      {text('location', 'Arbeitsort')}
      {select('work_mode', 'Vor Ort / Remote', options.workModes)}
      {select('employment_type', 'Anstellungsart', options.employmentTypes)}
      {text('salary_range', 'Gehaltsrahmen', { placeholder: 'z. B. 50.000–60.000 € p. a.' })}
    </>
  )
}

function ResultGroup({ fields, form, onChange, options, showArchived }) {
  const { id, select, date } = fields
  return (
    <>
      <h3 className="form-section-title">Ergebnis</h3>
      {select('result', 'Ergebnis', options.results)}
      {date('closed_at', 'Abgeschlossen am')}
      {showArchived && (
        <div className="form-row full checkbox">
          <label htmlFor={id('archived')}>
            <input id={id('archived')} type="checkbox" name="archived" checked={form.archived} onChange={onChange} />
            Archiviert
          </label>
        </div>
      )}
    </>
  )
}

export default function ApplicationExtraFields({ form, onChange, options, idPrefix, showArchived = true }) {
  const fields = fieldHelpers({ form, onChange, idPrefix })
  return (
    <>
      <ProofGroup fields={fields} form={form} onChange={onChange} options={options} idPrefix={idPrefix} />
      <DeadlineGroup fields={fields} />
      <EmployerGroup fields={fields} options={options} />
      <ResultGroup fields={fields} form={form} onChange={onChange} options={options} showArchived={showArchived} />
    </>
  )
}
