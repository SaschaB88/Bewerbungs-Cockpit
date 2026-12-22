import React, { useEffect, useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import useUpdateState from '../hooks/useUpdateState.js'
import { systemApi } from '../api/system.js'

function statusText(state) {
  switch (state.status) {
    case 'checking':
      return 'Suche nach Updates …'
    case 'uptodate':
      return 'Die App ist auf dem neuesten Stand.'
    case 'downloading':
      return `Version ${state.version || ''} wird geladen (${state.percent || 0} %) …`.replace('  ', ' ')
    case 'ready':
      return `Version ${state.version || ''} ist geladen. Sie wird beim Beenden installiert, oder du startest jetzt neu.`.replace('  ', ' ')
    case 'error':
      return `Die Suche ist fehlgeschlagen: ${state.error || 'unbekannter Fehler'}. Prüfe die Internetverbindung.`
    default:
      return 'Noch nicht geprüft.'
  }
}

function unsupportedText(reason) {
  if (reason === 'not-installed') {
    return 'Du nutzt die entpackte ZIP-Version. Automatische Updates gibt es nur in der installierten App: Lade einmal die Datei „Bewerbungs-Cockpit-Setup-…exe“ von der Release-Seite und führe sie aus. Deine Daten bleiben dabei erhalten.'
  }
  if (reason === 'platform') return 'Automatische Updates sind auf diesem Betriebssystem nicht verfügbar.'
  return 'Im Entwicklungslauf wird nicht nach Updates gesucht.'
}

// Automatische Updates (F14): Schalter (nur dieser Rechner), Versionsanzeige
// und manuelle Prüfung. Standardmäßig ist die Suche beim Start eingeschaltet.
export default function UpdateSection({ toast = () => {} }) {
  const { state } = useUpdateState()
  const [enabled, setEnabled] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    systemApi
      .getDeviceSettings?.()
      .then(res => {
        if (alive && res) setEnabled(res.autoUpdate !== false)
      })
      .catch(err => {
        if (alive) setError(userMessage(err))
      })
    return () => {
      alive = false
    }
  }, [])

  async function toggle(value) {
    setError(null)
    setBusy(true)
    try {
      const res = await systemApi.updateDeviceSettings({ autoUpdate: value })
      setEnabled(res ? res.autoUpdate !== false : value)
      toast(value ? 'Update-Suche beim Start eingeschaltet' : 'Update-Suche beim Start ausgeschaltet')
    } catch (err) {
      setError(userMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function checkNow() {
    setError(null)
    try {
      await systemApi.checkForUpdates()
    } catch (err) {
      setError(userMessage(err))
    }
  }

  async function restart() {
    setError(null)
    try {
      await systemApi.installUpdate()
    } catch (err) {
      setError(userMessage(err))
    }
  }

  if (!state || enabled === null) {
    return error ? (
      <section className="panel" style={{ marginBottom: 16 }}>
        <p className="form-error" role="alert">
          {error}
        </p>
      </section>
    ) : null
  }

  const unsupported = state.status === 'unsupported'
  const working = state.status === 'checking' || state.status === 'downloading'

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
      <div className="form-grid">
        <div className="form-row full checkbox">
          <label htmlFor="device-auto-update">
            <input id="device-auto-update" type="checkbox" checked={enabled} disabled={busy || unsupported} onChange={e => toggle(e.target.checked)} />
            Beim Start nach Updates suchen und im Hintergrund laden
          </label>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            Ein geladenes Update erscheint als Hinweis mit „Jetzt neu starten“. Ohne Klick wird es beim Beenden der App installiert. Die Suche läuft über die
            öffentliche GitHub-Release-Seite des Projekts und sendet keine persönlichen Daten.
          </p>
        </div>
      </div>
      <p className="muted" role="status" style={{ margin: '8px 6px' }}>
        {unsupported ? unsupportedText(state.reason) : statusText(state)}
      </p>
      {!unsupported && (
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
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
