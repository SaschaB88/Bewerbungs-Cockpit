import React from 'react'
import Modal from './Modal.jsx'
import DeviceSettingsSection from './DeviceSettingsSection.jsx'

export const SETTINGS_LOCATION = 'Einstellungen → Start und Schließen'

export function WelcomeDialog({ toast, saving, finish }) {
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

export function SetupHintDialog({ onClose, onOpenSettings }) {
  return (
    <Modal label="Hinweis: Einstellungen" onClose={onClose} discardGuard={false}>
      <h2>Kein Problem</h2>
      <p>
        Autostart und Tray findest du jederzeit unter <strong>{SETTINGS_LOCATION}</strong>.
      </p>
      <div className="modal-actions">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => {
            onClose()
            onOpenSettings()
          }}
        >
          Einstellungen öffnen
        </button>
        <button type="button" className="btn btn-primary" autoFocus onClick={onClose}>
          Verstanden
        </button>
      </div>
    </Modal>
  )
}
