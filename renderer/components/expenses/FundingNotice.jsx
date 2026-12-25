import React from 'react'
import { ExternalLink } from '../links.jsx'

// Rechtslage: § 44 und § 324 SGB III, Seite der Bundesagentur (geprüft am 25.12.2026).
export default function FundingNotice() {
  return (
    <section className="panel" aria-labelledby="funding-title">
      <h2 id="funding-title" className="panel-title">
        Erst beantragen, dann ausgeben
      </h2>
      <p>
        Bewerbungskosten und Reisekosten zum Vorstellungsgespräch können die Agentur für Arbeit oder das Jobcenter aus dem Vermittlungsbudget übernehmen (§ 44
        SGB III). Stelle den Antrag, bevor Kosten entstehen, bei Reisekosten also vor dem Gespräch. Nachträglich werden sie in der Regel nicht übernommen. Einen
        Rechtsanspruch gibt es nicht: Ob und wie viel übernommen wird, entscheidet dein Amt. Hebe alle Belege auf.
      </p>
      <p>
        <ExternalLink value="https://www.arbeitsagentur.de/vermittlungsbudget" label="Infos und Antrag bei der Agentur für Arbeit" />
      </p>
    </section>
  )
}
