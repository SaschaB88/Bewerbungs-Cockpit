import React from 'react'
import { formatDay } from '../../../src/dateFormat.mjs'
import { formatAddress } from '../../lib/format.js'
import DateText from '../DateText.jsx'
import DetailField from './DetailField.jsx'

function placement(a) {
  if (!a.placement_proposal) return 'Nein'
  return ['Ja', a.vv_number ? `Nr. ${a.vv_number}` : '', a.vv_response_due ? `Rückmeldung bis ${formatDay(a.vv_response_due)}` : ''].filter(Boolean).join(', ')
}

// Angaben, die in den Nachweis fürs Amt eingehen.
function ProofFields({ a, company, label, fieldOptions }) {
  // Eigene (abweichende) Anschrift der Bewerbung, sonst die der Firma.
  const ownAddress = formatAddress(a, 'employer_')
  const address = ownAddress.length ? ownAddress : formatAddress(company)
  return (
    <>
      <DetailField label="Beworben am">{a.applied_at ? <DateText value={a.applied_at} /> : null}</DetailField>
      <DetailField label="Im Nachweis enthalten">
        {a.proof_submissions?.length
          ? a.proof_submissions.map(p => (
              <div key={p.id}>
                vom {formatDay(p.day)} ({p.format_label}, Zeitraum {p.period_label})
              </div>
            ))
          : null}
      </DetailField>
      <DetailField label="Art der Bewerbung">{label(fieldOptions.channels, a.channel)}</DetailField>
      <DetailField label="Fundstelle">{a.source}</DetailField>
      <DetailField label="Kennziffer">{a.reference_number}</DetailField>
      <DetailField label="Vermittlungsvorschlag">{placement(a)}</DetailField>
      <DetailField label={ownAddress.length ? 'Anschrift Arbeitgeber (abweichend)' : 'Anschrift Arbeitgeber'}>
        {address.length ? address.map((line, i) => <div key={i}>{line}</div>) : null}
      </DetailField>
    </>
  )
}

function JobFields({ a, label, fieldOptions }) {
  return (
    <>
      <DetailField label="Standort">{[a.location, label(fieldOptions.workModes, a.work_mode)].filter(Boolean).join(', ')}</DetailField>
      <DetailField label="Anstellungsart">{label(fieldOptions.employmentTypes, a.employment_type)}</DetailField>
      <DetailField label="Gehaltsrahmen">{a.salary_range}</DetailField>
      <DetailField label="Ergebnis">{label(fieldOptions.results, a.result)}</DetailField>
      <DetailField label="Bewerbungsschluss">{formatDay(a.deadline)}</DetailField>
      <DetailField label="Nachfassen am">{formatDay(a.follow_up_at)}</DetailField>
      <DetailField label="Abgeschlossen am">{formatDay(a.closed_at)}</DetailField>
      <DetailField label="Zuletzt geändert">{a.updated_at ? <DateText value={a.updated_at} /> : null}</DetailField>
      <DetailField label="Notizen" full>
        {a.notes ? <div className="prewrap">{a.notes}</div> : null}
      </DetailField>
    </>
  )
}

export default function ProofDetailsSection(props) {
  return (
    <section className="detail-section">
      <h3 className="detail-section-title">Nachweis und Details</h3>
      <div className="detail-grid">
        <ProofFields {...props} />
        <JobFields {...props} />
      </div>
    </section>
  )
}
