import React, { useEffect, useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { thresholdOrderError } from '../../src/thresholdOrder.mjs'
import { useDataActions } from '../DataStore.jsx'
import ThemeSwitcher from '../components/ThemeSwitcher.jsx'
import AutoBackupSection from '../components/AutoBackupSection.jsx'
import DeviceSettingsSection from '../components/DeviceSettingsSection.jsx'
import UpdateSection from '../components/UpdateSection.jsx'
import { settingsApi } from '../api/settings.js'

// Einstellungen (Review 2, F5 und B3-3): sammelt, was sonst verstreut war oder
// fest im Code stand. Profil, Ziele, Schwellenwerte und Erinnerungen liegen in
// der Datenbank (und damit in der Sicherung); Design und Sicherungsordner
// gelten nur für dieses Gerät.

// Standardwerte wie in src/appSettings.js (der Main-Prozess prüft die Werte).
const DEFAULTS = Object.freeze({
  monthly_goal: '',
  follow_up_days: '14',
  no_response_days: '42',
  upcoming_days: '7',
  event_minutes: '60',
})

const PROFILE_FIELDS = ['applicant_name', 'customer_number', 'bg_number']
const NUMBER_FIELDS = ['monthly_goal', 'follow_up_days', 'no_response_days', 'upcoming_days', 'event_minutes']

function profileValues(s) {
  const out = {}
  for (const key of PROFILE_FIELDS) out[key] = (s && s[key]) || ''
  return out
}

function numberValues(s) {
  const out = {}
  for (const key of NUMBER_FIELDS) out[key] = s && s[key] ? String(s[key]) : DEFAULTS[key]
  return out
}

export default function SettingsPage({ toast = () => {} }) {
  const { changed } = useDataActions()
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState(null)
  const [profile, setProfile] = useState(() => profileValues(null))
  const [numbers, setNumbers] = useState(() => numberValues(null))
  const [remindersEnabled, setRemindersEnabled] = useState(true)
  const [profileError, setProfileError] = useState(null)
  const [limitsError, setLimitsError] = useState(null)
  const [busy, setBusy] = useState(null) // 'profile' | 'limits' | null

  useEffect(() => {
    let alive = true
    Promise.resolve(settingsApi.getSettings?.())
      .then(s => {
        if (!alive) return
        setProfile(profileValues(s))
        setNumbers(numberValues(s))
        setRemindersEnabled(!s || s.reminders_enabled !== false)
        setLoaded(true)
      })
      .catch(err => {
        if (alive) setLoadError(userMessage(err))
      })
    return () => {
      alive = false
    }
  }, [])

  async function saveProfile(e) {
    e.preventDefault()
    setProfileError(null)
    setBusy('profile')
    try {
      await settingsApi.updateSettings(profile)
      changed('settings')
      toast('Angaben gespeichert')
    } catch (err) {
      setProfileError(userMessage(err))
    } finally {
      setBusy(null)
    }
  }

  async function saveLimits(e) {
    e.preventDefault()
    setLimitsError(null)
    const orderError = thresholdOrderError({
      follow_up_days: Number(numbers.follow_up_days.trim()),
      no_response_days: Number(numbers.no_response_days.trim()),
    })
    if (orderError) {
      setLimitsError(orderError)
      return
    }
    setBusy('limits')
    try {
      await settingsApi.updateSettings({
        ...Object.fromEntries(NUMBER_FIELDS.map(key => [key, numbers[key].trim()])),
        reminders_enabled: remindersEnabled,
      })
      changed('settings')
      toast('Einstellungen gespeichert')
    } catch (err) {
      setLimitsError(userMessage(err))
    } finally {
      setBusy(null)
    }
  }

  const onProfileChange = e => setProfile(prev => ({ ...prev, [e.target.name]: e.target.value }))
  const onNumberChange = e => setNumbers(prev => ({ ...prev, [e.target.name]: e.target.value }))
  const resetThresholds = () =>
    setNumbers(prev => ({
      ...prev,
      follow_up_days: DEFAULTS.follow_up_days,
      no_response_days: DEFAULTS.no_response_days,
      upcoming_days: DEFAULTS.upcoming_days,
      event_minutes: DEFAULTS.event_minutes,
    }))

  // Gemeinsame Eigenschaften der Zahlenfelder; id und Beschriftung stehen im Formular.
  const numberProps = (name, min, max, placeholder) => ({
    name,
    type: 'number',
    inputMode: 'numeric',
    min,
    max,
    step: 1,
    value: numbers[name],
    onChange: onNumberChange,
    placeholder,
  })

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

      <form className="panel" onSubmit={saveProfile} aria-labelledby="settings-profile-title" style={{ marginBottom: 16 }}>
        <div className="panel-header">
          <h2 id="settings-profile-title" className="panel-title">
            Deine Angaben
          </h2>
          <p className="panel-subtitle">Erscheinen in der Kopfzeile des PDF-Nachweises.</p>
        </div>
        <div className="form-grid">
          <div className="form-row full">
            <label htmlFor="settings-applicant_name">Name:</label>
            <input
              id="settings-applicant_name"
              name="applicant_name"
              value={profile.applicant_name}
              onChange={onProfileChange}
              placeholder="Vorname Nachname"
            />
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
        {profileError && (
          <p className="form-error" role="alert">
            {profileError}
          </p>
        )}
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={!loaded || busy === 'profile'}>
            Angaben speichern
          </button>
        </div>
      </form>

      <form className="panel" onSubmit={saveLimits} aria-labelledby="settings-limits-title" style={{ marginBottom: 16 }}>
        <div className="panel-header">
          <h2 id="settings-limits-title" className="panel-title">
            Ziele, Fristen und Erinnerungen
          </h2>
          <p className="panel-subtitle">Die Voreinstellungen entsprechen dem bisherigen Verhalten der App.</p>
        </div>
        <div className="form-grid">
          <div className="form-row">
            <label htmlFor="settings-monthly_goal">Monatsziel (Bewerbungen pro Monat):</label>
            <input id="settings-monthly_goal" {...numberProps('monthly_goal', 0, 999, 'z. B. 5')} />
            <span className="goal-hint">Leer oder 0 entfernt das Ziel.</span>
          </div>
          <div className="form-row">
            <label htmlFor="settings-follow_up_days">„Nachfassen?“ nach (Tagen):</label>
            <input id="settings-follow_up_days" {...numberProps('follow_up_days', 1, 365)} />
            <span className="goal-hint">So lange darf eine Bewerbung auf „Beworben“ ohne Aktivität bleiben.</span>
          </div>
          <div className="form-row">
            <label htmlFor="settings-no_response_days">„Keine Rückmeldung?“ nach (Tagen):</label>
            <input id="settings-no_response_days" {...numberProps('no_response_days', 1, 365)} />
            <span className="goal-hint">Danach schlägt die Bewerbungsliste den Status „Keine Rückmeldung“ vor.</span>
          </div>
          <div className="form-row">
            <label htmlFor="settings-upcoming_days">„Als Nächstes“ zeigt die nächsten (Tage):</label>
            <input id="settings-upcoming_days" {...numberProps('upcoming_days', 1, 60)} />
          </div>
          <div className="form-row">
            <label htmlFor="settings-event_minutes">Dauer eines Kalendertermins (Minuten):</label>
            <input id="settings-event_minutes" {...numberProps('event_minutes', 5, 1440)} />
            <span className="goal-hint">Für den Export als .ics-Datei.</span>
          </div>
          <div className="form-row full checkbox">
            <label htmlFor="settings-reminders_enabled">
              <input id="settings-reminders_enabled" type="checkbox" checked={remindersEnabled} onChange={e => setRemindersEnabled(e.target.checked)} />
              Desktop-Benachrichtigungen für Erinnerungen anzeigen
            </label>
          </div>
        </div>
        {limitsError && (
          <p className="form-error" role="alert">
            {limitsError}
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={resetThresholds} disabled={!loaded}>
            Voreinstellungen für Fristen laden
          </button>
          <button type="submit" className="btn btn-primary" disabled={!loaded || busy === 'limits'}>
            Einstellungen speichern
          </button>
        </div>
      </form>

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
