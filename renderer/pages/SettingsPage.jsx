import React from 'react'
import ThemeSwitcher from '../components/ThemeSwitcher.jsx'
import AutoBackupSection from '../components/AutoBackupSection.jsx'
import DeviceSettingsSection from '../components/DeviceSettingsSection.jsx'
import UpdateSection from '../components/UpdateSection.jsx'
import ProfileForm from '../components/settings/ProfileForm.jsx'
import LimitsForm from '../components/settings/LimitsForm.jsx'
import { useStoredSettings } from '../hooks/useStoredSettings.js'

// Einstellungen (Review 2, F5 und B3-3): sammelt, was sonst verstreut war oder
// fest im Code stand. Profil, Ziele, Schwellenwerte und Erinnerungen liegen in
// der Datenbank (und damit in der Sicherung); Design und Sicherungsordner
// gelten nur für dieses Gerät.

export default function SettingsPage({ toast = () => {} }) {
  const { loaded, loadError, profile, setProfile, numbers, setNumbers, remindersEnabled, setRemindersEnabled } = useStoredSettings()

  return (
    <div>
      <header>
        <h1>Einstellungen</h1>
        <p>Angaben für den Nachweis, Ziele, Fristen und Erinnerungen, Design und automatische Sicherung.</p>
      </header>

      {loadError && (
        <p className="form-error" role="alert">
          {loadError}
        </p>
      )}

      <ProfileForm profile={profile} setProfile={setProfile} loaded={loaded} toast={toast} />
      <LimitsForm
        numbers={numbers}
        setNumbers={setNumbers}
        remindersEnabled={remindersEnabled}
        setRemindersEnabled={setRemindersEnabled}
        loaded={loaded}
        toast={toast}
      />

      <section className="panel" aria-labelledby="settings-design-title" style={{ marginBottom: 16 }}>
        <div className="panel-header">
          <h2 id="settings-design-title" className="panel-title">
            Design
          </h2>
          <p className="panel-subtitle">Gilt nur für dieses Gerät.</p>
        </div>
        <ThemeSwitcher id="settings-theme" label="Darstellung:" />
      </section>

      <DeviceSettingsSection toast={toast} />

      <UpdateSection toast={toast} />

      <AutoBackupSection toast={toast} />
    </div>
  )
}
