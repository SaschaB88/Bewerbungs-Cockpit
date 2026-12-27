import React from 'react'
import { useOpenDetail } from '../../appContext.js'
import { applicationLabel } from '../../lib/format.js'

// Mehr Einträge würden den Export aus dem Blick schieben (z. B. nach einem
// CSV-Import ohne Datumsspalte).
const LISTED = 10

// Abgeschickte Bewerbungen ohne „Beworben am“: Sie stehen in keinem Zeitraum.
export default function UndatedNotice({ applications }) {
  const openDetail = useOpenDetail()
  if (!applications?.length) return null
  const one = applications.length === 1
  const more = applications.length - LISTED
  return (
    <div className="notice notice-warning" role="group" aria-label="Bewerbungen ohne Datum">
      {applications.length} {one ? 'Bewerbung' : 'Bewerbungen'} ohne „Beworben am“ {one ? 'ist' : 'sind'} nicht enthalten:
      <ul className="undated-list">
        {applications.slice(0, LISTED).map(a => (
          <li key={a.id}>
            <button type="button" className="link link-button" onClick={() => openDetail(a.id)}>
              {applicationLabel(a)}
            </button>
          </li>
        ))}
      </ul>
      {more > 0 && `und ${more} weitere. In der Liste der Bewerbungen steht bei ihnen „Datum fehlt“.`}
    </div>
  )
}
