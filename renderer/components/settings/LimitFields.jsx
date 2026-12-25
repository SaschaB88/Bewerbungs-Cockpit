import React from 'react'

// Gemeinsame Eigenschaften der Zahlenfelder; id und Beschriftung stehen im Formular.
function useNumberProps(numbers, onNumberChange) {
  return (name, min, max, placeholder) => ({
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
}

export function GoalFields({ numbers, onNumberChange }) {
  const numberProps = useNumberProps(numbers, onNumberChange)
  return (
    <>
      <div className="form-row">
        <label htmlFor="settings-monthly_goal">Monatsziel (Bewerbungen pro Monat):</label>
        <input id="settings-monthly_goal" {...numberProps('monthly_goal', 0, 999, 'z. B. 5')} />
        <span className="goal-hint">Leer oder 0 entfernt das Ziel.</span>
      </div>
      <div className="form-row">
        <label htmlFor="settings-proof_due_day">Nachweis abgeben jeden Monat am (Tag):</label>
        <input id="settings-proof_due_day" {...numberProps('proof_due_day', 0, 31, 'z. B. 5')} />
        <span className="goal-hint">Die App erinnert an den Nachweis für den Vormonat. Leer oder 0 schaltet die Erinnerung aus.</span>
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
    </>
  )
}

export function CalendarFields({ numbers, onNumberChange }) {
  const numberProps = useNumberProps(numbers, onNumberChange)
  return (
    <>
      <div className="form-row">
        <label htmlFor="settings-upcoming_days">„Als Nächstes“ zeigt die nächsten (Tage):</label>
        <input id="settings-upcoming_days" {...numberProps('upcoming_days', 1, 60)} />
      </div>
      <div className="form-row">
        <label htmlFor="settings-event_minutes">Dauer eines Kalendertermins (Minuten):</label>
        <input id="settings-event_minutes" {...numberProps('event_minutes', 5, 1440)} />
        <span className="goal-hint">Für den Export als .ics-Datei.</span>
      </div>
    </>
  )
}
