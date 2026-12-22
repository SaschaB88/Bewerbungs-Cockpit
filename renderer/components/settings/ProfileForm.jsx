import React, { useState } from 'react'
import { userMessage } from '../../../src/userMessage.mjs'
import { useDataActions } from '../../DataStore.jsx'
import { settingsApi } from '../../api/settings.js'

function ProfileFields({ profile, onProfileChange }) {
  return (
    <div className="form-grid">
      <div className="form-row full">
        <label htmlFor="settings-applicant_name">Name:</label>
        <input id="settings-applicant_name" name="applicant_name" value={profile.applicant_name} onChange={onProfileChange} placeholder="Vorname Nachname" />
      </div>
      <div className="form-row">
        <label htmlFor="settings-customer_number">Kundennummer:</label>
        <input id="settings-customer_number" name="customer_number" value={profile.customer_number} onChange={onProfileChange} />
      </div>
      <div className="form-row">
        <label htmlFor="settings-bg_number">BG-Nummer:</label>
        <input id="settings-bg_number" name="bg_number" value={profile.bg_number} onChange={onProfileChange} />
      </div>
    </div>
  )
}

export default function ProfileForm({ profile, setProfile, loaded, toast }) {
  const { changed } = useDataActions()
  const [profileError, setProfileError] = useState(null)
  const [busy, setBusy] = useState(false)

  async function saveProfile(e) {
    e.preventDefault()
    setProfileError(null)
    setBusy(true)
    try {
      await settingsApi.updateSettings(profile)
      changed('settings')
      toast('Angaben gespeichert')
    } catch (err) {
      setProfileError(userMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const onProfileChange = e => setProfile(prev => ({ ...prev, [e.target.name]: e.target.value }))

  return (
    <form className="panel" onSubmit={saveProfile} aria-labelledby="settings-profile-title" style={{ marginBottom: 16 }}>
      <div className="panel-header">
        <h2 id="settings-profile-title" className="panel-title">
          Deine Angaben
        </h2>
        <p className="panel-subtitle">Erscheinen in der Kopfzeile des PDF-Nachweises.</p>
      </div>
      <ProfileFields profile={profile} onProfileChange={onProfileChange} />
      {profileError && (
        <p className="form-error" role="alert">
          {profileError}
        </p>
      )}
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={!loaded || busy}>
          Angaben speichern
        </button>
      </div>
    </form>
  )
}
