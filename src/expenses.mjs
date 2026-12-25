// Bewerbungskosten (N2): Arten, Stand der Erstattung, Beträge und Filter.
//
// Beträge werden als ganze Cent gespeichert, damit Summen exakt bleiben.
//
// ES-Modul ohne Electron- oder DOM-Abhängigkeit: Der Renderer importiert es
// direkt, der Main-Prozess lädt es per require().

export const EXPENSE_KINDS = Object.freeze([
  { value: 'postage', label: 'Porto' },
  { value: 'photo', label: 'Bewerbungsfotos' },
  { value: 'material', label: 'Bewerbungsmaterial' },
  { value: 'travel', label: 'Fahrt zum Gespräch' },
  { value: 'overnight', label: 'Übernachtung' },
  { value: 'documents', label: 'Kopien, Beglaubigungen, Übersetzungen' },
  { value: 'other', label: 'Sonstiges' },
])

export const CLAIM_STATUSES = Object.freeze([
  { value: 'open', label: 'Nicht beantragt' },
  { value: 'requested', label: 'Beantragt' },
  { value: 'reimbursed', label: 'Erstattet' },
  { value: 'rejected', label: 'Abgelehnt' },
])

export const DEFAULT_CLAIM_STATUS = 'open'
export const MAX_AMOUNT_CENTS = 9999999
export const MAX_EXPENSE_TEXT_LENGTH = 500

// Reisekosten-Antrag zu einem Termin: Vermerk an der Aktivität (cost_request),
// null = noch offen.
export const COST_REQUEST_TYPES = Object.freeze(['interview', 'assessment'])
export const COST_REQUEST_OPTIONS = Object.freeze([
  { value: 'requested', label: 'Gestellt' },
  { value: 'not_needed', label: 'Nicht nötig' },
])

/** @param {ReadonlyArray<{ value: string }>} options @param {unknown} value */
export const isOption = (options, value) => options.some(o => o.value === value)

/** @param {ReadonlyArray<{ value: string, label: string }>} options @param {unknown} value */
export const optionText = (options, value) => options.find(o => o.value === value)?.label || ''

/** @param {unknown} value @returns {value is number} */
export function isValidAmount(value) {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= MAX_AMOUNT_CENTS
}

// Betrag aus dem Formular in Cent: "12,50", "12.50", "1.234,50" oder "12 €".
// null bei allem, was nicht eindeutig ein Betrag über 0 ist.
/** @param {unknown} text */
export function parseAmount(text) {
  const raw = String(text ?? '')
    .replace(/€|\s/g, '')
    .trim()
  /** @type {string | null} */
  let normalized = null
  if (/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(raw)) normalized = raw.replace(/\./g, '').replace(',', '.')
  else if (/^\d+\.\d{1,2}$/.test(raw)) normalized = raw
  if (normalized === null) return null
  const cents = Math.round(Number(normalized) * 100)
  return isValidAmount(cents) ? cents : null
}

// 123450 -> "1.234,50 €"
/** @param {number} cents */
export function formatAmount(cents) {
  return `${amountInput(cents, true)} €`
}

// Betrag ohne Währung, für das Eingabefeld ohne Tausenderpunkte.
/** @param {number} cents */
export function amountInput(cents, grouping = false) {
  return (cents / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: grouping })
}

// Einträge des Zeitraums (beide Grenzen inklusive, leer = offen) und Stands.
/**
 * @template {{ date: string, claim_status: string }} T
 * @param {T[]} expenses
 * @param {{ from?: string | null, to?: string | null, status?: string | null }} [filter]
 */
export function filterExpenses(expenses, { from, to, status } = {}) {
  return expenses.filter(e => (!from || e.date >= from) && (!to || e.date <= to) && (!status || e.claim_status === status))
}

// Summe insgesamt und je Stand.
/** @param {{ amount_cents: number, claim_status: string }[]} expenses */
export function sumExpenses(expenses) {
  /** @type {Record<string, number>} */
  const byStatus = Object.fromEntries(CLAIM_STATUSES.map(o => [o.value, 0]))
  let total = 0
  for (const e of expenses) {
    total += e.amount_cents
    byStatus[e.claim_status] += e.amount_cents
  }
  return { total, byStatus }
}
