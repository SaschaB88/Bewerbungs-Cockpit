import React from 'react'
import FeedbackPanel from '../components/help/FeedbackPanel.jsx'
import { ExternalLink } from '../components/links.jsx'
import { GUIDE_URL } from '../../src/feedback.mjs'

// Kurzanleitung und Rückmeldung (N10). Die ausführliche Anleitung ist die README.

const STEPS = [
  {
    title: 'Deine Angaben eintragen',
    text: 'Name, Kundennummer und BG-Nummer erscheinen oben auf dem Nachweis für das Amt.',
    target: 'settings',
    button: 'Zu den Einstellungen',
  },
  {
    title: 'Bewerbungen eintragen',
    text: 'Pflicht ist nur der Firmenname, alles andere kannst du später ergänzen. Was du erst vorhast, bekommt den Status „Geplant“.',
    target: 'applications',
    button: 'Zu den Bewerbungen',
  },
  {
    title: 'Status aktuell halten',
    text: 'Kommt eine Antwort, änderst du den Status direkt in der Liste. Fristen und Termine zeigt das Dashboard unter „Als Nächstes“.',
    target: 'dashboard',
    button: 'Zum Dashboard',
  },
  {
    title: 'Nachweis erstellen',
    text: 'Zeitraum wählen, Vorschau prüfen und als PDF oder CSV speichern. Es zählt das Datum „Beworben am“, geplante Bewerbungen fehlen deshalb.',
    target: 'proof',
    button: 'Zum Nachweis',
  },
  {
    title: 'Daten sichern',
    text: 'Alle Daten liegen nur auf diesem Rechner. Eine Sicherung enthält auch deine Dokumente und lässt sich auf einem neuen Rechner einspielen.',
    target: 'data',
    button: 'Zur Datensicherung',
  },
]

const KEYS = [
  ['Strg+N', 'Neue Bewerbung eintragen'],
  ['Strg+F', 'Bewerbungen durchsuchen'],
  ['F1', 'Diese Hilfe öffnen'],
  ['Esc', 'Dialog oder Detailansicht schließen'],
  ['Strg+Q', 'App beenden'],
]

function GuidePanel({ onNavigate }) {
  return (
    <section className="panel" aria-labelledby="help-guide-title">
      <div className="panel-header">
        <h2 id="help-guide-title" className="panel-title">
          Kurzanleitung
        </h2>
        <p className="panel-subtitle">
          Alle Bereiche ausführlich: <ExternalLink value={GUIDE_URL} label="Anleitung auf GitHub" />
        </p>
      </div>
      <ol className="help-steps">
        {STEPS.map(step => (
          <li key={step.target}>
            <div>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </div>
            <button type="button" className="btn" onClick={() => onNavigate(step.target)}>
              {step.button}
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}

function ShortcutsPanel() {
  return (
    <section className="panel" aria-labelledby="help-keys-title">
      <div className="panel-header">
        <h2 id="help-keys-title" className="panel-title">
          Tastenkürzel
        </h2>
      </div>
      <dl className="help-keys">
        {KEYS.map(([key, effect]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{effect}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export default function HelpPage({ onNavigate }) {
  return (
    <div>
      <header>
        <h1>Hilfe</h1>
        <p>Die wichtigsten Schritte und der Weg, einen Fehler zu melden oder eine Idee vorzuschlagen.</p>
      </header>
      <div className="help-page">
        <GuidePanel onNavigate={onNavigate} />
        <FeedbackPanel />
        <ShortcutsPanel />
      </div>
    </div>
  )
}
