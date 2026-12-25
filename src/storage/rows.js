"use strict";

// Normalisiert die einzelnen Einträge der Datenbankdatei.

/** @typedef {import("./types").RawRow} RawRow */
/** @typedef {import("./types").Application} Application */
/** @typedef {import("./types").ApplicationFields} ApplicationFields */
/** @typedef {import("./types").Company} Company */
/** @typedef {import("./types").Contact} Contact */
/** @typedef {import("./types").Activity} Activity */
/** @typedef {import("./types").Tag} Tag */
/** @typedef {import("./types").ApplicationTag} ApplicationTag */
/** @typedef {import("./types").ContactApplication} ContactApplication */
/** @typedef {import("./types").DocumentEntry} DocumentEntry */
/** @typedef {import("./types").Expense} Expense */
/** @typedef {import("./types").TrashEntry} TrashEntry */

const { normalizeApplicationFields, parseDay } = require("../applicationFields");
const { DEFAULT_STATUS, toStatusKey, normalizeStatusHistory } = require("../statusWorkflow");
const { ACTIVITY_TYPE_KEYS, OTHER_ACTIVITY_TYPE, MAX_ACTIVITY_TEXT_LENGTH, migrateLegacyActivityType } = require("../activityTypes");
const { normalizePrep } = require("../interviewPrep.mjs");
const { EXPENSE_KINDS, CLAIM_STATUSES, DEFAULT_CLAIM_STATUS, COST_REQUEST_OPTIONS, isOption, isValidAmount } = require("../expenses.mjs");

// Freitextfelder einer Aktivität neben den Notizen (Review Punkt 15).
const ACTIVITY_TEXT_FIELDS = Object.freeze(["location", "participants", "outcome"]);

// Arten von Dokumenten an einer Bewerbung (Review Punkt 14).
const DOCUMENT_KINDS = Object.freeze([
  { value: "cover_letter", label: "Anschreiben" },
  { value: "cv", label: "Lebenslauf" },
  { value: "job_ad", label: "Stellenanzeige" },
  { value: "certificate", label: "Zeugnis / Nachweis" },
  { value: "other", label: "Sonstiges" },
]);

const DOCUMENT_KIND_VALUES = Object.freeze(DOCUMENT_KINDS.map(o => o.value));

// Textfelder einer Firma neben dem Namen.
const COMPANY_TEXT_FIELDS = Object.freeze(["street", "zip", "city", "website", "notes"]);

/**
 * @param {RawRow} row
 * @returns {Application | null}
 */
function normalizeApplicationRow(row) {
  if (!row || typeof row !== "object") return null;
  const createdAt = normalizeDate(row.created_at);
  return {
    id: Number(row.id) > 0 ? Number(row.id) : 0,
    company: typeof row.company === "string" ? row.company : "",
    role: typeof row.role === "string" ? row.role : null,
    status: toStatusKey(row.status) || DEFAULT_STATUS,
    url: typeof row.url === "string" && row.url ? row.url : null,
    notes: typeof row.notes === "string" && row.notes ? row.notes : null,
    .../** @type {ApplicationFields} */ (normalizeApplicationFields(row)),
    status_history: normalizeStatusHistory(row.status_history),
    company_id: Number(row.company_id) > 0 ? Number(row.company_id) : null,
    created_at: createdAt,
    updated_at: normalizeDate(row.updated_at || createdAt),
  };
}

/**
 * @param {RawRow} row
 * @returns {Company | null}
 */
function normalizeCompanyRow(row) {
  if (!row || typeof row !== "object") return null;
  const createdAt = normalizeDate(row.created_at);
  /** @type {any} */
  const out = {
    id: Number(row.id) > 0 ? Number(row.id) : 0,
    name: typeof row.name === "string" ? row.name : "",
  };
  for (const name of COMPANY_TEXT_FIELDS) {
    out[name] = typeof row[name] === "string" && row[name].trim() ? row[name] : null;
  }
  out.created_at = createdAt;
  out.updated_at = normalizeDate(row.updated_at || createdAt);
  return out;
}

/**
 * @param {RawRow} row
 * @returns {Contact | null}
 */
function normalizeContactRow(row) {
  if (!row || typeof row !== "object") return null;
  return {
    id: Number(row.id) > 0 ? Number(row.id) : 0,
    company_id: Number(row.company_id) > 0 ? Number(row.company_id) : null,
    name: typeof row.name === "string" ? row.name : "",
    email: typeof row.email === "string" && row.email ? row.email : null,
    phone: typeof row.phone === "string" && row.phone ? row.phone : null,
    title: typeof row.title === "string" && row.title ? row.title : null,
    linkedin: typeof row.linkedin === "string" && row.linkedin ? row.linkedin : null,
    created_at: normalizeDate(row.created_at),
  };
}

/**
 * @param {RawRow} row
 * @returns {Activity | null}
 */
function normalizeActivityRow(row) {
  if (!row || typeof row !== "object") return null;
  // Gespeicherte Schlüssel bleiben; Freitext (Schema < 9) wird übersetzt.
  let type;
  let typeDetail = cleanActivityText(row.type_detail);
  if (typeof row.type === "string" && ACTIVITY_TYPE_KEYS.includes(row.type)) {
    type = row.type;
  } else {
    const migrated = migrateLegacyActivityType(row.type);
    type = migrated.type;
    typeDetail = typeDetail || migrated.type_detail;
  }
  /** @type {any} */
  const out = {
    id: Number(row.id) > 0 ? Number(row.id) : 0,
    application_id: Number(row.application_id) > 0 ? Number(row.application_id) : 0,
    type,
    type_detail: type === OTHER_ACTIVITY_TYPE ? typeDetail : null,
    date: normalizeDate(row.date, true),
    notes: typeof row.notes === "string" && row.notes ? row.notes : null,
    created_at: normalizeDate(row.created_at),
    prep: normalizePrep(row.prep),
    cost_request: isOption(COST_REQUEST_OPTIONS, row.cost_request) ? row.cost_request : null,
  };
  for (const name of ACTIVITY_TEXT_FIELDS) out[name] = cleanActivityText(row[name]);
  return out;
}

// Getrimmter Text oder null; zu lange Werte werden gekürzt.
/** @param {unknown} value */
function cleanActivityText(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, MAX_ACTIVITY_TEXT_LENGTH) : null;
}

/**
 * @param {RawRow} row
 * @returns {Tag | null}
 */
function normalizeTagRow(row) {
  if (!row || typeof row !== "object") return null;
  return {
    id: Number(row.id) > 0 ? Number(row.id) : 0,
    name: typeof row.name === "string" ? row.name : "",
  };
}

/**
 * @param {RawRow} row
 * @returns {ApplicationTag | null}
 */
function normalizeApplicationTagRow(row) {
  if (!row || typeof row !== "object") return null;
  return {
    application_id: Number(row.application_id) > 0 ? Number(row.application_id) : 0,
    tag_id: Number(row.tag_id) > 0 ? Number(row.tag_id) : 0,
  };
}

/**
 * @param {RawRow} row
 * @returns {ContactApplication | null}
 */
function normalizeContactApplicationRow(row) {
  if (!row || typeof row !== "object") return null;
  const contactId = Number(row.contact_id);
  const appId = Number(row.application_id);
  if (!(contactId > 0) || !(appId > 0)) return null;
  return { contact_id: contactId, application_id: appId };
}

/**
 * @param {RawRow} row
 * @returns {DocumentEntry | null}
 */
function normalizeDocumentRow(row) {
  if (!row || typeof row !== "object") return null;
  const id = Number(row.id);
  const appId = Number(row.application_id);
  if (!(id > 0) || !(appId > 0)) return null;
  if (typeof row.stored_name !== "string" || !row.stored_name) return null;
  return {
    id,
    application_id: appId,
    kind: DOCUMENT_KIND_VALUES.includes(row.kind) ? row.kind : "other",
    original_name: typeof row.original_name === "string" && row.original_name ? row.original_name : row.stored_name,
    stored_name: row.stored_name,
    size: Number(row.size) >= 0 ? Number(row.size) : 0,
    created_at: normalizeDate(row.created_at),
  };
}

// Ohne Datum oder Betrag ist ein Kosteneintrag nicht brauchbar.
/**
 * @param {RawRow} row
 * @returns {Expense | null}
 */
function normalizeExpenseRow(row) {
  if (!row || typeof row !== "object") return null;
  const date = parseDay(row.date);
  if (!(Number(row.id) > 0) || !date || !isValidAmount(row.amount_cents)) return null;
  /** @param {unknown} value */
  const text = value => (typeof value === "string" && value.trim() ? value : null);
  return {
    id: Number(row.id),
    application_id: Number(row.application_id) > 0 ? Number(row.application_id) : null,
    deleted_application: text(row.deleted_application),
    date,
    kind: isOption(EXPENSE_KINDS, row.kind) ? row.kind : "other",
    description: text(row.description),
    amount_cents: row.amount_cents,
    claim_status: isOption(CLAIM_STATUSES, row.claim_status) ? row.claim_status : DEFAULT_CLAIM_STATUS,
    created_at: normalizeDate(row.created_at),
  };
}

// Eintrag im Papierkorb: die gelöschte Bewerbung samt allem, was mit ihr
// verschwunden ist. Kontakte und Firma bleiben in ihren Tabellen; hier stehen
// nur die Kontakt-IDs und die Tag-Namen für das Wiederherstellen.
/**
 * @param {RawRow} row
 * @returns {TrashEntry | null}
 */
function normalizeTrashRow(row) {
  if (!row || typeof row !== "object") return null;
  const application = normalizeApplicationRow(row.application);
  if (!application || !(application.id > 0)) return null;
  /**
   * @param {unknown} value
   * @returns {any[]}
   */
  const list = value => (Array.isArray(value) ? value : []);
  return {
    deleted_at: normalizeDate(row.deleted_at),
    application,
    activities: list(row.activities)
      .map(normalizeActivityRow)
      .filter(row => row !== null),
    documents: list(row.documents)
      .map(normalizeDocumentRow)
      .filter(row => row !== null),
    contact_ids: list(row.contact_ids)
      .map(Number)
      .filter(n => Number.isInteger(n) && n > 0),
    tag_names: list(row.tag_names).filter(name => typeof name === "string" && name),
  };
}

/**
 * @overload
 * @param {unknown} value
 * @returns {string}
 */
/**
 * @overload
 * @param {unknown} value
 * @param {boolean} allowNull
 * @returns {string | null}
 */
/**
 * @param {unknown} value
 * @param {boolean} [allowNull]
 * @returns {string | null}
 */
function normalizeDate(value, allowNull = false) {
  if (!value && allowNull) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string" && value) {
    const d = new Date(value);
    if (!Number.isNaN(d.valueOf())) return d.toISOString();
  }
  return allowNull ? null : new Date().toISOString();
}

module.exports = {
  ACTIVITY_TEXT_FIELDS,
  DOCUMENT_KINDS,
  DOCUMENT_KIND_VALUES,
  COMPANY_TEXT_FIELDS,
  normalizeApplicationRow,
  normalizeCompanyRow,
  normalizeContactRow,
  normalizeActivityRow,
  normalizeTagRow,
  normalizeApplicationTagRow,
  normalizeContactApplicationRow,
  normalizeDocumentRow,
  normalizeExpenseRow,
  normalizeTrashRow,
};
