"use strict";

// Normalisiert die einzelnen Einträge der Datenbankdatei.

const { normalizeApplicationFields } = require("../applicationFields");
const { DEFAULT_STATUS, toStatusKey, normalizeStatusHistory } = require("../statusWorkflow");
const { ACTIVITY_TYPE_KEYS, OTHER_ACTIVITY_TYPE, MAX_ACTIVITY_TEXT_LENGTH, migrateLegacyActivityType } = require("../activityTypes");
const { normalizePrep } = require("../interviewPrep.mjs");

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
    ...normalizeApplicationFields(row),
    status_history: normalizeStatusHistory(row.status_history),
    company_id: Number(row.company_id) > 0 ? Number(row.company_id) : null,
    created_at: createdAt,
    updated_at: normalizeDate(row.updated_at || createdAt),
  };
}

function normalizeCompanyRow(row) {
  if (!row || typeof row !== "object") return null;
  const createdAt = normalizeDate(row.created_at);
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
  const out = {
    id: Number(row.id) > 0 ? Number(row.id) : 0,
    application_id: Number(row.application_id) > 0 ? Number(row.application_id) : 0,
    type,
    type_detail: type === OTHER_ACTIVITY_TYPE ? typeDetail : null,
    date: normalizeDate(row.date, true),
    notes: typeof row.notes === "string" && row.notes ? row.notes : null,
    created_at: normalizeDate(row.created_at),
    prep: normalizePrep(row.prep),
  };
  for (const name of ACTIVITY_TEXT_FIELDS) out[name] = cleanActivityText(row[name]);
  return out;
}

// Getrimmter Text oder null; zu lange Werte werden gekürzt.
function cleanActivityText(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, MAX_ACTIVITY_TEXT_LENGTH) : null;
}

function normalizeTagRow(row) {
  if (!row || typeof row !== "object") return null;
  return {
    id: Number(row.id) > 0 ? Number(row.id) : 0,
    name: typeof row.name === "string" ? row.name : "",
  };
}

function normalizeApplicationTagRow(row) {
  if (!row || typeof row !== "object") return null;
  return {
    application_id: Number(row.application_id) > 0 ? Number(row.application_id) : 0,
    tag_id: Number(row.tag_id) > 0 ? Number(row.tag_id) : 0,
  };
}

function normalizeContactApplicationRow(row) {
  if (!row || typeof row !== "object") return null;
  const contactId = Number(row.contact_id);
  const appId = Number(row.application_id);
  if (!(contactId > 0) || !(appId > 0)) return null;
  return { contact_id: contactId, application_id: appId };
}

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

// Eintrag im Papierkorb: die gelöschte Bewerbung samt allem, was mit ihr
// verschwunden ist. Kontakte und Firma bleiben in ihren Tabellen; hier stehen
// nur die Kontakt-IDs und die Tag-Namen für das Wiederherstellen.
function normalizeTrashRow(row) {
  if (!row || typeof row !== "object") return null;
  const application = normalizeApplicationRow(row.application);
  if (!application || !(application.id > 0)) return null;
  const list = value => (Array.isArray(value) ? value : []);
  return {
    deleted_at: normalizeDate(row.deleted_at),
    application,
    activities: list(row.activities).map(normalizeActivityRow).filter(Boolean),
    documents: list(row.documents).map(normalizeDocumentRow).filter(Boolean),
    contact_ids: list(row.contact_ids)
      .map(Number)
      .filter(n => Number.isInteger(n) && n > 0),
    tag_names: list(row.tag_names).filter(name => typeof name === "string" && name),
  };
}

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
  normalizeTrashRow,
};
