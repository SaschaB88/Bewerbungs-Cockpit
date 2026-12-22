import React, { useEffect, useRef, useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { systemApi } from '../api/system.js'

// Autostart und Tray (F10): zwei Schalter, die nur für diesen Rechner gelten.
// Beide sind standardmäßig aus; die App verhält sich dann wie bisher.
export default function DeviceSettingsSection({ toast = () => {} }) {
  const [info, setInfo] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  // Während des Speicherns sind die Schalter gesperrt; ein gesperrtes Element
  // verliert den Fokus, dann erreicht Esc den Dialog nicht mehr. Daher danach zurückgeben.
  const focusAfter = useRef(null)
  useEffect(() => {
    if (!busy && focusAfter.current) {
      const el = focusAfter.current
      focusAfter.current = null
      if (el.isConnected && document.activeElement !== el) el.focus()
    }
  }, [busy])

  useEffect(() => {
    let alive = true
    systemApi
      .getDeviceSettings?.()
      .then(res => {
        if (alive && res) setInfo(res)
      })
      .catch(err => {
        if (alive) setError(userMessage(err))
      })
    return () => {
      alive = false
    }
  }, [])

  async function change(patch, okMessage, input) {
    focusAfter.current = input
    setError(null)
    setBusy(true)
    try {
      const res = await systemApi.updateDeviceSettings(patch)
      if (res) setInfo(res)
      toast(okMessage)
    } catch (err) {
      setError(userMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (!info) {
    return error ? (
      <section className="panel" style={{ marginBottom: 16 }}>
        <p className="form-error" role="alert">
          {error}
        </p>
      </section>
    ) : null
  }

  return (
    <section className="panel" aria-labelledby="device-settings-title" style={{ marginBottom: 16 }}>
      <div className="panel-header">
        <h2 id="device-settings-title" className="panel-title">
          Start und Schließen
        </h2>
        <p className="panel-subtitle">Gilt nur für diesen Rechner und wird nicht in Sicherungen gespeichert. Standardmäßig ist beides aus.</p>
      </div>
      <div className="form-grid">
        <div className="form-row full checkbox">
          <label htmlFor="device-autostart">
            <input
              id="device-autostart"
              type="checkbox"
              checked={info.autostart}
              disabled={busy || !info.autostartSupported}
              onChange={e => change({ autostart: e.target.checked }, e.target.checked ? 'Autostart eingeschaltet' : 'Autostart ausgeschaltet', e.target)}
            />
            Mit Windows starten (minimiert im Tray)
          </label>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            {info.autostartSupported
              ? 'Die App startet bei der Anmeldung im Hintergrund. Erinnerungen und die automatische Sicherung laufen dann, ohne dass du sie öffnen musst. Zum Öffnen klickst du auf das Tray-Symbol. Wirkt in der installierten App, nicht im Entwicklungslauf.'
              : 'Auf diesem Betriebssystem nicht verfügbar.'}
          </p>
        </div>
        <div className="form-row full checkbox">
          <label htmlFor="device-close-to-tray">
            <input
              id="device-close-to-tray"
              type="checkbox"
              checked={info.closeToTray}
              disabled={busy}
              onChange={e =>
                change(
                  { closeToTray: e.target.checked },
                  e.target.checked ? 'Schließen minimiert jetzt in den Tray' : 'Schließen beendet jetzt die App',
                  e.target,
                )
              }
            />
            Schließen minimiert in den Tray (App läuft weiter)
          </label>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            Ausgeschaltet beendet das Schließen des Fensters die App komplett. Eingeschaltet bleibt sie im Tray und erinnert weiter an Termine. Beenden:
            Rechtsklick auf das Tray-Symbol → Beenden, oder Strg+Q.
          </p>
        </div>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
