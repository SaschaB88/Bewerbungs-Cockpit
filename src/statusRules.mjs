// Aus src/statusOptions.json abgeleitete Statuslisten. Dort steht je Status
// alles, was die App über ihn wissen muss; ein neuer Status wird nur dort
// eingetragen (Farbpunkt: renderer/styles/dialogs-status.css).
//
//   value, label      gespeicherter Schlüssel und Anzeigetext
//   sent              zählt als abgeschickte Bewerbung
//   final             Endstand: nicht mehr offen, hat ein Abschlussdatum
//   awaitingResponse  Antwort steht aus: "Keine Rückmeldung" wird vorgeschlagen
//   followUpHint      Hinweis "Nachfassen?" unter "Als Nächstes"
//   isResponse        bedeutet eine Reaktion der Firma (Antwortquote)
//   stage             im Funnel erreichte Stufe: "interview", "offer", "hired", null
//   outcome           Ausgang: hat beim CSV-Import Vorrang vor der Statusspalte
//   csvAliases        weitere Schreibweisen beim CSV-Import (klein, ohne Umlaute)
//
// ES-Modul, weil Main-Prozess und Renderer es einbinden.
import data from './statusOptions.json' with { type: 'json' }

export const STATUS_OPTIONS = Object.freeze(data.map(o => Object.freeze({ ...o, csvAliases: Object.freeze([...o.csvAliases]) })))

export const DEFAULT_STATUS = 'planned'

const keysWhere = predicate => Object.freeze(STATUS_OPTIONS.filter(predicate).map(o => o.value))

export const UNSENT_STATUSES = keysWhere(o => !o.sent)
export const FINAL_STATUSES = keysWhere(o => o.final)
export const AWAITING_RESPONSE_STATUSES = keysWhere(o => o.awaitingResponse)
export const FOLLOW_UP_HINT_STATUSES = keysWhere(o => o.followUpHint)
export const RESPONSE_STATUSES = keysWhere(o => o.isResponse)
export const OUTCOME_STATUSES = keysWhere(o => o.outcome)

// Funnel-Stufen in ihrer Reihenfolge.
export const STAGES = Object.freeze(['interview', 'offer', 'hired'])

// Status, die mindestens diese Stufe bedeuten ("offer": Angebot, Eingestellt).
export function statusesFromStage(stage) {
  const min = STAGES.indexOf(stage)
  if (min === -1) throw new Error(`Unknown stage '${stage}'`)
  return keysWhere(o => STAGES.indexOf(o.stage) >= min)
}

// Ein unbekannter Wert gilt als abgeschickt: nur ausdrücklich nicht
// abgeschickte Status zählen nicht.
export function isSentStatus(key) {
  return !UNSENT_STATUSES.includes(key)
}

// Abgeschickt, aber ohne „Beworben am“: Ohne Datum gehört die Bewerbung zu
// keinem Zeitraum und fehlt im Nachweis und im Monatsziel.
export function isMissingApplicationDate(app) {
  return !app.applied_at && isSentStatus(app.status)
}
