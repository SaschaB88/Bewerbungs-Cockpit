import { safeHttpUrl } from '../../src/httpUrl.mjs'
import { applicationLabel } from './format.js'

export function contactFormValues(item, fixedApplication) {
  return {
    companyId: item?.company_id ? String(item.company_id) : fixedApplication?.company_id ? String(fixedApplication.company_id) : '',
    applicationIds: item ? item.application_ids || [] : fixedApplication ? [fixedApplication.id] : [],
    name: item?.name || '',
    title: item?.title || '',
    email: item?.email || '',
    phone: item?.phone || '',
    linkedin: item?.linkedin || '',
  }
}

// Bewerbungen der gewählten Firma zuerst, dann alphabetisch.
export function sortForCompany(applications, companyId) {
  const selectedCompany = Number(companyId) || 0
  return applications.slice().sort((a, b) => {
    const am = a.company_id === selectedCompany ? 0 : 1
    const bm = b.company_id === selectedCompany ? 0 : 1
    if (am !== bm) return am - bm
    return applicationLabel(a).localeCompare(applicationLabel(b), 'de-DE', { sensitivity: 'base' })
  })
}

// Prüft die Eingaben und liefert { error } oder { payload } zum Speichern.
export function contactPayload(form) {
  const trimmedName = form.name.trim()
  if (!trimmedName) return { error: 'Name ist erforderlich' }
  const trimmedLinked = form.linkedin.trim()
  if (trimmedLinked && !safeHttpUrl(trimmedLinked)) return { error: 'LinkedIn muss eine gültige http(s)-URL sein' }
  return {
    payload: {
      company_id: form.companyId ? Number(form.companyId) : null,
      application_ids: form.applicationIds,
      name: trimmedName,
      title: form.title.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      linkedin: trimmedLinked,
    },
  }
}
