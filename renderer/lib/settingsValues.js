// Standardwerte wie in src/appSettings.js (der Main-Prozess prüft die Werte).
export const DEFAULTS = Object.freeze({
  monthly_goal: '',
  proof_due_day: '',
  follow_up_days: '14',
  no_response_days: '42',
  upcoming_days: '7',
  event_minutes: '60',
})

export const PROFILE_FIELDS = ['applicant_name', 'customer_number', 'bg_number']
export const NUMBER_FIELDS = ['monthly_goal', 'proof_due_day', 'follow_up_days', 'no_response_days', 'upcoming_days', 'event_minutes']

export function profileValues(s) {
  const out = {}
  for (const key of PROFILE_FIELDS) out[key] = (s && s[key]) || ''
  return out
}

export function numberValues(s) {
  const out = {}
  for (const key of NUMBER_FIELDS) out[key] = s && s[key] ? String(s[key]) : DEFAULTS[key]
  return out
}
