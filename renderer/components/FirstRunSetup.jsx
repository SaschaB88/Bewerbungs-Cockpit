import React, { useCallback, useEffect, useState } from 'react'
import Modal from './Modal.jsx'
import DeviceSettingsSection from './DeviceSettingsSection.jsx'
import { userMessage } from '../../src/userMessage.mjs'
import { systemApi } from '../api/system.js'

// Willkommens-Dialog beim ersten Start (F10): Autostart und Tray direkt
// einstellen. Ob er schon gezeigt wurde, steht als setupDone in
// device-settings.json (nur dieser Rechner). Speichern und "Später entscheiden"
// setzen es beide. Nach "Später" erklärt ein kleiner Hinweis, wo die Schalter
// zu finden sind. Beim Start im Hintergrund (--hidden) erscheint der Dialog
// erst, wenn das Fenster zum ersten Mal sichtbar wird.
export const SETTINGS_LOCATION = 'Einstellungen → Start und Schließen'

export default function FirstRunSetup({ toast = () => {}, onOpenSettings = () => {} }) {
  // null: noch unbekannt oder nicht nötig, 'setup': Willkommens-Dialog, 'hint': Hinweis
  const [step, setStep] = useState(null)
  const [needed, setNeeded] = useState(false)
  // null: noch nicht geklärt; der Dialog wartet, bis das Fenster sicher sichtbar ist.
  const [visible, setVisible] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let alive = true
    systemApi
      .getDeviceSettings?.()
      .then(res => {
        if (alive && res && res.setupDone === false) setNeeded(true)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  // Sichtbarkeit kommt vom Main-Prozess: bei einem versteckten Electron-Fenster
  // meldet document.visibilityState weiter "visible".
  useEffect(() => {
    let alive = true
    const off = systemApi.onWindowShown?.(() => {
      if (alive) setVisible(true)
    })
    const ask = systemApi.isWindowVisible?.()
    if (ask) {
      ask
        .then(v => {
          if (alive) setVisible(prev => (prev === true ? true : v !== false))
        })
        .catch(() => {
          if (alive) setVisible(true)
        })
    } else {
      setVisible(true)
    }
    return () => {
      alive = false
      if (typeof off === 'function') off()
    }
  }, [])

  useEffect(() => {
    if (needed && visible === true && step === null) setStep('setup')
  }, [needed, visible, step])

  // Merkt sich, dass der Dialog gesehen wurde; ein Speicherfehler hält niemanden fest.
  const finish = useCallback(
    async next => {
      setSaving(true)
      try {
        await systemApi.updateDeviceSettings?.({ setupDone: true })
      } catch (err) {
        toast(userMessage(err), 'error')
      }
      setSaving(false)
      setNeeded(false)
      setStep(next)
    },
    [toast],
  )

  if (step === 'setup') {
    return (
      <Modal label="Willkommen: Start und Schließen" onClose={() => finish('hint')} wide discardGuard={false}>
        <h2>Willkommen</h2>
        <p>Zwei Dinge kannst du gleich festlegen. Beides gilt nur für diesen Rechner und ist anfangs aus. Du kannst es später jederzeit ändern.</p>
        <DeviceSettingsSection toast={toast} />
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" disabled={saving} onClick={() => finish('hint')}>
            Später entscheiden
          </button>
          <button type="button" className="btn btn-primary" disabled={saving} autoFocus onClick={() => finish(null)}>
            Speichern
          </button>
        </div>
      </Modal>
    )
  }

  if (step === 'hint') {
    return (
      <Modal label="Hinweis: Einstellungen" onClose={() => setStep(null)} discardGuard={false}>
        <h2>Kein Problem</h2>
        <p>
          Autostart und Tray findest du jederzeit unter <strong>{SETTINGS_LOCATION}</strong>.
        </p>
        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setStep(null)
              onOpenSettings()
            }}
          >
            Einstellungen öffnen
          </button>
          <button type="button" className="btn btn-primary" autoFocus onClick={() => setStep(null)}>
            Verstanden
          </button>
        </div>
      </Modal>
    )
  }

  return null
}
