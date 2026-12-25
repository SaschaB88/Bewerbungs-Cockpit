"use strict";

// ID-Zähler und Verweise im Datenbestand (Firmen, Verknüpfungen).

/** @typedef {import("./types").State} State */
/** @typedef {import("./types").Company} Company */
/** @typedef {import("./types").Application} Application */

/**
 * @param {State} state
 * @param {"Application" | "Contact" | "Activity" | "Tag" | "Company" | "Document" | "ProofSubmission" | "Expense"} key
 * @returns {number}
 */
function nextId(state, key) {
  const field = /** @type {const} */ (`next${key}Id`);
  state.meta[field] = Number(state.meta[field]) > 0 ? Number(state.meta[field]) : 1;
  const current = state.meta[field];
  state.meta[field] = current + 1;
  return current;
}

// Schlüssel für den Namensvergleich: Leerraum zusammengefasst, ohne
// Groß-/Kleinschreibung.
/** @param {unknown} name */
function companyKey(name) {
  return String(name || "")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("de-DE");
}

/**
 * @param {State} state
 * @param {unknown} name
 * @returns {Company | null}
 */
function findCompanyByName(state, name) {
  const key = companyKey(name);
  if (!key) return null;
  return state.companies.find(row => companyKey(row.name) === key) || null;
}

// Liefert die Firma mit diesem Namen und legt sie bei Bedarf an.
/**
 * @param {State} state
 * @param {unknown} name
 * @returns {Company}
 */
function resolveCompanyByName(state, name, now = new Date().toISOString()) {
  const existing = findCompanyByName(state, name);
  if (existing) return existing;
  const company = {
    id: nextId(state, "Company"),
    name:
      String(name || "")
        .replace(/\s+/g, " ")
        .trim() || "Unbekannte Firma",
    street: null,
    zip: null,
    city: null,
    website: null,
    notes: null,
    created_at: now,
    updated_at: now,
  };
  state.companies.push(company);
  return company;
}

/** @param {Company | null | undefined} company */
function hasCompanyAddress(company) {
  return Boolean(company && (company.street || company.zip || company.city));
}

/** @param {Application | null | undefined} app */
function hasApplicationAddress(app) {
  return Boolean(app && (app.employer_street || app.employer_zip || app.employer_city));
}

/** @param {State} state */
function ensureSequencesCoverExistingRows(state) {
  const { contacts, tags, companies, proofSubmissions, expenses } = state;
  // Gelöschte Bewerbungen im Papierkorb zählen mit, damit ihre IDs beim
  // Wiederherstellen nicht neu vergeben sind.
  const applications = [...state.applications, ...state.trash.map(entry => entry.application)];
  const activities = [...state.activities, ...state.trash.flatMap(entry => entry.activities)];
  const documents = [...state.documents, ...state.trash.flatMap(entry => entry.documents)];
  if (expenses.length) {
    const maxId = Math.max(...expenses.map(row => row.id || 0), 0);
    if (maxId >= state.meta.nextExpenseId) state.meta.nextExpenseId = maxId + 1;
  }
  if (proofSubmissions.length) {
    const maxId = Math.max(...proofSubmissions.map(row => row.id || 0), 0);
    if (maxId >= state.meta.nextProofSubmissionId) state.meta.nextProofSubmissionId = maxId + 1;
  }
  if (documents.length) {
    const maxId = Math.max(...documents.map(row => row.id || 0), 0);
    if (maxId >= state.meta.nextDocumentId) state.meta.nextDocumentId = maxId + 1;
  }
  if (companies.length) {
    const maxId = Math.max(...companies.map(row => row.id || 0), 0);
    if (maxId >= state.meta.nextCompanyId) state.meta.nextCompanyId = maxId + 1;
  }
  if (applications.length) {
    const maxId = Math.max(...applications.map(row => row.id || 0), 0);
    if (maxId >= state.meta.nextApplicationId) state.meta.nextApplicationId = maxId + 1;
  }
  if (contacts.length) {
    const maxId = Math.max(...contacts.map(row => row.id || 0), 0);
    if (maxId >= state.meta.nextContactId) state.meta.nextContactId = maxId + 1;
  }
  if (activities.length) {
    const maxId = Math.max(...activities.map(row => row.id || 0), 0);
    if (maxId >= state.meta.nextActivityId) state.meta.nextActivityId = maxId + 1;
  }
  if (tags.length) {
    const maxId = Math.max(...tags.map(row => row.id || 0), 0);
    if (maxId >= state.meta.nextTagId) state.meta.nextTagId = maxId + 1;
  }
}

// Hält Verweise konsistent, auch bei von Hand bearbeiteten Dateien: jede
// Bewerbung hat eine existierende Firma (der Firmenname an der Bewerbung
// folgt der Firma), Kontakte verweisen nur auf existierende Firmen,
// Verknüpfungen nur auf existierende Datensätze und ohne Doppelte.
/** @param {State} state */
function ensureCompanyIntegrity(state) {
  const companiesById = new Map(state.companies.map(row => [row.id, row]));
  for (const app of state.applications) {
    let company = app.company_id ? companiesById.get(app.company_id) : null;
    if (!company) {
      company = resolveCompanyByName(state, app.company);
      companiesById.set(company.id, company);
      app.company_id = company.id;
    }
    if (company.name) app.company = company.name;
  }
  for (const contact of state.contacts) {
    if (contact.company_id && !companiesById.has(contact.company_id)) contact.company_id = null;
  }
  const contactIds = new Set(state.contacts.map(row => row.id));
  const appIds = new Set(state.applications.map(row => row.id));
  const seen = new Set();
  state.contactApplications = state.contactApplications.filter(row => {
    if (!contactIds.has(row.contact_id) || !appIds.has(row.application_id)) return false;
    const key = `${row.contact_id}:${row.application_id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

module.exports = {
  nextId,
  companyKey,
  findCompanyByName,
  resolveCompanyByName,
  hasCompanyAddress,
  hasApplicationAddress,
  ensureSequencesCoverExistingRows,
  ensureCompanyIntegrity,
};
