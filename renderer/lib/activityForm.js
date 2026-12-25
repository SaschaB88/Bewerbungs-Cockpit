import { COST_REQUEST_TYPES } from '../../src/expenses.mjs'

function toDateTimeLocalValue(value) {
  if (!value) return ''
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return ''
  const pad = n => String(n).padStart(2, '0')
  const year = parsed.getFullYear()
  const month = pad(parsed.getMonth() + 1)
  const day = pad(parsed.getDate())
  const hours = pad(parsed.getHours())
  const minutes = pad(parsed.getMinutes())
  return `${year}-${month}-${day}T${hours}:${minutes}`
}

export function activityFormState(item, applications) {
  return {
    applicationId: item?.application_id ? String(item.application_id) : applications.length ? String(applications[0].id) : '',
    type: item?.type || '',
    typeDetail: item?.type_detail || '',
    date: item ? toDateTimeLocalValue(item.date) : '',
    location: item?.location || '',
    participants: item?.participants || '',
    outcome: item?.outcome || '',
    notes: item?.notes || '',
    cost_request: item?.cost_request || '',
  }
}

function missingChoice(form, applications, typeOptions) {
  if (!applications.length) return 'Bitte zuerst eine Bewerbung anlegen'
  if (!form.applicationId) return 'Bitte eine Bewerbung auswählen'
  if (!typeOptions.some(o => o.value === form.type)) return 'Bitte eine Art auswählen'
  return null
}

// Prüft die Eingaben und liefert { error } oder { payload } zum Speichern.
export function activityPayload(form, applications, typeOptions) {
  const missing = missingChoice(form, applications, typeOptions)
  if (missing) return { error: missing }
  const dateValue = form.date.trim()
  let isoDate = null
  if (dateValue) {
    const parsed = new Date(dateValue)
    if (Number.isNaN(parsed.getTime())) return { error: 'Bitte gültiges Datum angeben' }
    isoDate = parsed.toISOString()
  }
  const text = name => form[name].trim() || null
  return {
    payload: {
      applicationId: Number(form.applicationId),
      type: form.type,
      typeDetail: form.type === 'other' ? text('typeDetail') : null,
      date: isoDate,
      location: text('location'),
      participants: text('participants'),
      outcome: text('outcome'),
      notes: text('notes'),
      ...(COST_REQUEST_TYPES.includes(form.type) ? { cost_request: form.cost_request || null } : {}),
    },
  }
}
