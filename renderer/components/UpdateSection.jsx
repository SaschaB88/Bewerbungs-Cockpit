import React from 'react'
import useUpdateState from '../hooks/useUpdateState.js'
import { useUpdateSettings } from '../hooks/useUpdateSettings.js'
import { statusText, unsupportedText } from '../lib/updateText.js'
import SectionError from './SectionError.jsx'

function AutoUpdateSetting({ enabled, disabled, onToggle }) {
  return (
    <div className="form-grid">
      <div className="form-row full checkbox">
        <label htmlFor="device-auto-update">
          <input id="device-auto-update" type="checkbox" checked={enabled} disabled={disabled} onChange={e => onToggle(e.target.checked)} />
          Beim Start nach Updates suchen und im Hintergrund laden
        </label>
        <p className="muted" style={{ margin: '4px 0 0' }}>
          Ein geladenes Update erscheint als Hinweis mit „Jetzt neu starten“. Ohne Klick wird es beim Beenden der App installiert. Die Suche läuft über die
          öffentliche GitHub-Release-Seite des Projekts und sendet keine persönlichen Daten.
        </p>
      </div>
    </div>
  )
}

function UpdateActions({ state, checkNow, restart }) {
  const working = state.status === 'checking' || state.status === 'downloading'
  return (
    <div className="form-actions">
      <button type="button" className="btn btn-ghost" onClick={checkNow} disabled={working || state.status === 'ready'}>
        Jetzt nach Updates suchen
      </button>
      {state.status === 'ready' && (
        <button type="button" className="btn btn-primary" onClick={restart}>
          Jetzt neu starten
        </button>
      )}
    </div>
  )
}

// Automatische Updates (F14): Schalter (nur dieser Rechner), Versionsanzeige
// und manuelle Prüfung. Standardmäßig ist die Suche beim Start eingeschaltet.
export default function UpdateSection({ toast = () => {} }) {
  const { state } = useUpdateState()
  const { enabled, error, busy, toggle, checkNow, restart } = useUpdateSettings(toast)

  if (!state || enabled === null) return <SectionError error={error} />

  const unsupported = state.status === 'unsupported'

  return (
    <section className="panel" aria-labelledby="updates-title" style={{ marginBottom: 16 }}>
      <div className="panel-header">
        <h2 id="updates-title" className="panel-title">
          Updates
        </h2>
        <p className="panel-subtitle">
          Installierte Version: {state.currentVersion}. Gilt nur für diesen Rechner; deine Bewerbungsdaten werden dabei nie angefasst.
        </p>
      </div>
      <AutoUpdateSetting enabled={enabled} disabled={busy || unsupported} onToggle={toggle} />
      <p className="muted" role="status" style={{ margin: '8px 6px' }}>
        {unsupported ? unsupportedText(state.reason) : statusText(state)}
      </p>
      {!unsupported && <UpdateActions state={state} checkNow={checkNow} restart={restart} />}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
