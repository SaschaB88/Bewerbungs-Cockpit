import React from 'react'
import Icon from '../Icon.jsx'
import useUpdateState from '../../hooks/useUpdateState.js'
import { issueUrl } from '../../../src/feedback.mjs'

const LINKS = [
  { kind: 'bug', label: 'Fehler melden' },
  { kind: 'idea', label: 'Idee vorschlagen' },
  { kind: 'question', label: 'Frage stellen' },
]

// Öffnet das passende Formular auf GitHub im Browser. Die App sendet selbst
// nichts; im Link steht nur ihre Version.
export default function FeedbackPanel() {
  const version = useUpdateState().state?.currentVersion
  return (
    <section className="panel" aria-labelledby="help-feedback-title">
      <div className="panel-header">
        <h2 id="help-feedback-title" className="panel-title">
          Rückmeldung geben
        </h2>
        <p className="panel-subtitle">
          Öffnet ein Formular auf GitHub in deinem Browser. Dafür brauchst du ein kostenloses GitHub-Konto.
          {version && ` Installierte Version: ${version}.`}
        </p>
      </div>
      <p className="help-warning">
        Meldungen auf GitHub sind öffentlich. Schreibe keine echten Namen, Firmen oder Kundennummern hinein, mache sie auf Bildschirmfotos unkenntlich und hänge
        keine Sicherungen oder Nachweise an.
      </p>
      <div className="help-links">
        {LINKS.map(({ kind, label }) => (
          <a key={kind} className="btn" href={issueUrl(kind, version)} target="_blank" rel="noopener noreferrer">
            <Icon name="external" />
            {label}
          </a>
        ))}
      </div>
      <p className="muted help-note">Die App überträgt dabei nur ihre Versionsnummer, keine Bewerbungsdaten.</p>
    </section>
  )
}
