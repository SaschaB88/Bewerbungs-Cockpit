import { parseTagInput, formatTagInput } from '../../src/applicationFilter.mjs'
import { DEFAULT_STATUS, isSentStatus } from '../../src/statusRules.mjs'
import { todayDayString } from '../lib/format.js'

// Formularzustand und Nutzlast des Bewerbungsformulars (Anlegen und
// Bearbeiten, forms/ApplicationForm.jsx).

export const EXTRA_TEXT_FIELDS = [
  'applied_at',
  'channel',
  'source',
  'vv_number',
  'vv_response_due',
  'employer_street',
  'employer_zip',
  'employer_city',
  'location',
  'work_mode',
  'employment_type',
  'salary_range',
  'reference_number',
  'closed_at',
  'deadline',
  'follow_up_at',
]

// Formularwerte aus einer gespeicherten Bewerbung (oder leer für eine neue).
export function applicationExtraFormValues(item = {}) {
  const values = {}
  for (const name of EXTRA_TEXT_FIELDS) values[name] = item[name] || ''
  values.placement_proposal = item.placement_proposal === true
  values.archived = item.archived === true
  // Nur Formularzustand (kein Datenfeld): Fundstelle "Sonstiges" gewählt.
  values.source_other = false
  return values
}

// Nutzlast für create/update. Leere Strings leeren ein Feld im Backend.
export function applicationExtraPayload(form) {
  const payload = {}
  for (const name of EXTRA_TEXT_FIELDS) payload[name] = (form[name] || '').trim()
  payload.placement_proposal = !!form.placement_proposal
  payload.archived = !!form.archived
  // "Sonstiges" gewählt, aber nichts eingetragen: "Sonstiges" speichern.
  if (form.source_other && !payload.source) payload.source = 'Sonstiges'
  if (!payload.placement_proposal) {
    payload.vv_number = ''
    payload.vv_response_due = ''
  }
  return payload
}

// Gemeinsame Änderungslogik beider Formulare: Checkboxen liefern checked, und
// beim Wechsel von "Geplant" auf einen anderen Status wird ein leeres
// Bewerbungsdatum mit heute vorbelegt.
export function applyApplicationFormChange(prev, e) {
  const { name, type, value, checked } = e.target
  const next = { ...prev, [name]: type === 'checkbox' ? checked : value }
  if (name === 'status' && isSentStatus(value) && !prev.applied_at) {
    next.applied_at = todayDayString()
  }
  return next
}

// Alle Formularwerte: aus einer gespeicherten Bewerbung oder leer für eine neue.
export function applicationFormValues(item = null) {
  return {
    company: item?.company || '',
    role: item?.role || '',
    status: item?.status || DEFAULT_STATUS,
    // Nur beim Bearbeiten und geändertem Status relevant (F2).
    status_changed_at: todayDayString(),
    url: item?.url || '',
    notes: item?.notes || '',
    tags: item ? formatTagInput(item.tags) : '',
    ...applicationExtraFormValues(item || {}),
  }
}

// Vorbelegung des Formulars "Neue Bewerbung" beim Duplizieren (F7): Firma,
// Rolle, Art, Fundstelle, abweichende Anschrift, Standort, Arbeitsweise,
// Anstellungsart, Gehaltsrahmen und Tags. Datum ist heute, Status "Geplant".
// Bewusst nicht übernommen: URL, Kennziffer, Notizen, Vermittlungsvorschlag,
// Abschlussdatum, Fristen, Archiv-Flag. Aktivitäten, Kontakte und Dokumente kopiert
// nur das Formular nicht, weil es sie gar nicht kennt.
// tags: Namen der Tags (Liste) oder, falls leer, item.tags.
export function duplicateApplicationFormValues(item, tags = null) {
  const names = Array.isArray(tags) ? tags : Array.isArray(item?.tags) ? item.tags : []
  const values = applicationFormValues(null)
  for (const name of ['company', 'role']) values[name] = item?.[name] || ''
  for (const name of ['channel', 'source', 'employer_street', 'employer_zip', 'employer_city', 'location', 'work_mode', 'employment_type', 'salary_range']) {
    values[name] = item?.[name] || ''
  }
  values.tags = formatTagInput(names)
  values.status = DEFAULT_STATUS
  values.applied_at = todayDayString()
  return values
}

// Nutzlast für createApplication (ohne item) bzw. updateApplication.
export function applicationPayload(form, item = null) {
  const shared = {
    company: form.company,
    tags: parseTagInput(form.tags),
    ...applicationExtraPayload(form),
  }
  if (!item) {
    return {
      ...shared,
      role: form.role || undefined,
      status: form.status,
      url: form.url || undefined,
      notes: form.notes || undefined,
    }
  }
  return {
    id: item.id,
    ...shared,
    // Leerer String leert die Rolle (sie ist freiwillig).
    role: form.role,
    // Status nur senden, wenn er im Formular geändert wurde. Sonst würde
    // ein zwischendurch in der Tabelle gesetzter Status (Schnellauswahl)
    // mit dem alten Wert überschrieben.
    ...(form.status !== item.status ? { status: form.status, ...(form.status_changed_at ? { status_changed_at: form.status_changed_at } : {}) } : {}),
    // Leere Strings statt undefined, damit geleerte Felder auch gespeichert werden.
    url: form.url,
    notes: form.notes,
  }
}
