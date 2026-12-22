import React from 'react'
import { formatDay } from '../../../src/dateFormat.mjs'
import { formatAddress } from '../../lib/format.js'
import { useOpenDetail } from '../../appContext.js'
import { ExternalLink } from '../links.jsx'
import DetailField from './DetailField.jsx'

function CompanyFields({ company }) {
  return (
    <div className="detail-grid">
      <DetailField label="Name">{company.name}</DetailField>
      <DetailField label="Website">{company.website ? <ExternalLink value={company.website} label="Website öffnen" /> : null}</DetailField>
      <DetailField label="Anschrift der Firma">
        {formatAddress(company).length ? formatAddress(company).map((line, i) => <div key={i}>{line}</div>) : null}
      </DetailField>
      {company.notes && (
        <DetailField label="Notizen zur Firma" full>
          <div className="prewrap">{company.notes}</div>
        </DetailField>
      )}
    </div>
  )
}

function OtherApplications({ otherApplications, statusLabel, label, fieldOptions }) {
  const openDetail = useOpenDetail()
  return (
    <>
      <h4 className="detail-subtitle">Weitere Bewerbungen bei dieser Firma</h4>
      {otherApplications.length === 0 ? (
        <p className="panel-subtitle">Keine weiteren Bewerbungen.</p>
      ) : (
        <ul className="detail-related">
          {otherApplications.map(o => (
            <li key={o.id}>
              <button type="button" className="link link-button" onClick={() => openDetail(o.id)}>
                {o.role || 'Ohne Rolle'}
              </button>
              <span className="panel-subtitle">
                {' · '}
                {statusLabel(o.status)}
                {o.applied_at ? ` · beworben am ${formatDay(o.applied_at)}` : ''}
                {o.result ? ` · ${label(fieldOptions.results, o.result)}` : ''}
                {o.archived ? ' · archiviert' : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

export default function CompanySection({ company, ...others }) {
  return (
    <section className="detail-section">
      <h3 className="detail-section-title">Firma</h3>
      {company ? <CompanyFields company={company} /> : <p className="panel-subtitle">Keine Firma zugeordnet.</p>}
      <OtherApplications {...others} />
    </section>
  )
}
