import React from 'react'
import { useLimitsSave } from '../../hooks/useLimitsSave.js'
import { DEFAULTS } from '../../lib/settingsValues.js'
import { GoalFields, CalendarFields } from './LimitFields.jsx'
import ErrorMessage from '../ErrorMessage.jsx'

export default function LimitsForm({ numbers, setNumbers, remindersEnabled, setRemindersEnabled, costReminders, setCostReminders, loaded, toast }) {
  const { limitsError, busy, saveLimits } = useLimitsSave({ numbers, remindersEnabled, costReminders, toast })
  const onNumberChange = e => setNumbers(prev => ({ ...prev, [e.target.name]: e.target.value }))
  const resetThresholds = () =>
    setNumbers(prev => ({
      ...prev,
      follow_up_days: DEFAULTS.follow_up_days,
      no_response_days: DEFAULTS.no_response_days,
      upcoming_days: DEFAULTS.upcoming_days,
      event_minutes: DEFAULTS.event_minutes,
    }))

  return (
    <form className="panel" onSubmit={saveLimits} aria-labelledby="settings-limits-title" style={{ marginBottom: 16 }}>
      <div className="panel-header">
        <h2 id="settings-limits-title" className="panel-title">
          Ziele, Fristen und Erinnerungen
        </h2>
        <p className="panel-subtitle">Die Voreinstellungen entsprechen dem bisherigen Verhalten der App.</p>
      </div>
      <div className="form-grid">
        <GoalFields numbers={numbers} onNumberChange={onNumberChange} />
        <CalendarFields numbers={numbers} onNumberChange={onNumberChange} />
        <div className="form-row full checkbox">
          <label htmlFor="settings-reminders_enabled">
            <input id="settings-reminders_enabled" type="checkbox" checked={remindersEnabled} onChange={e => setRemindersEnabled(e.target.checked)} />
            Desktop-Benachrichtigungen für Erinnerungen anzeigen
          </label>
        </div>
        <div className="form-row full checkbox">
          <label htmlFor="settings-cost_reminders_enabled">
            <input id="settings-cost_reminders_enabled" type="checkbox" checked={costReminders} onChange={e => setCostReminders(e.target.checked)} />
            Vor Vorstellungsgesprächen an den Antrag auf Reisekosten erinnern
          </label>
        </div>
      </div>
      <ErrorMessage>{limitsError}</ErrorMessage>
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={resetThresholds} disabled={!loaded}>
          Voreinstellungen für Fristen laden
        </button>
        <button type="submit" className="btn btn-primary" disabled={!loaded || busy}>
          Einstellungen speichern
        </button>
      </div>
    </form>
  )
}
