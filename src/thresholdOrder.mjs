// Reihenfolge der Schwellen "Nachfassen?" und "Keine Rückmeldung?" (F5).
// Eigene Datei ohne Node-Abhängigkeit, damit Main-Prozess (src/appSettings.js)
// und Einstellungsseite dieselbe Regel und Meldung nutzen.

export const FOLLOW_UP_ORDER_MESSAGE =
  '„Nachfassen?“ muss nach weniger Tagen erscheinen als „Keine Rückmeldung?“. Bitte den ersten Wert kleiner als den zweiten wählen.'

// Fehlermeldung oder null.
export function thresholdOrderError(settings) {
  const a = settings && settings.follow_up_days
  const b = settings && settings.no_response_days
  return Number.isInteger(a) && Number.isInteger(b) && a >= b ? FOLLOW_UP_ORDER_MESSAGE : null
}
