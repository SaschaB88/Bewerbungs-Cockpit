"use strict";

// Kontakte und ihre Verknüpfungen mit Bewerbungen.

const { isValidHttpUrl } = require("../httpUrl.mjs");
const { nextId } = require("../storage/integrity");
const { persist, ensureJsonDb } = require("../storage/database");
const { findById, toPositiveNumber, compareByName } = require("./common");
const { findCompany } = require("./companies");

function applicationSummary(app) {
  return { id: app.id, company: app.company, role: app.role, status: app.status };
}

function linkedApplicationIds(state, contactId) {
  return state.contactApplications.filter(row => row.contact_id === contactId).map(row => row.application_id);
}

// Kontakt mit Firmenname und verknüpften Bewerbungen für die Oberfläche.
function contactView(state, contact) {
  const company = contact.company_id ? state.companies.find(row => row.id === contact.company_id) : null;
  const ids = new Set(linkedApplicationIds(state, contact.id));
  const applications = state.applications
    .filter(app => ids.has(app.id))
    .sort((a, b) => compareByName(a.company, b.company) || a.id - b.id)
    .map(applicationSummary);
  return {
    ...contact,
    company_name: company ? company.name : null,
    application_ids: applications.map(app => app.id),
    applications,
  };
}

function listContacts(db) {
  ensureJsonDb(db);
  return db.state.contacts
    .slice()
    .sort((a, b) => {
      if (a.created_at === b.created_at) return b.id - a.id;
      return new Date(b.created_at) - new Date(a.created_at);
    })
    .map(contact => contactView(db.state, contact));
}

// Bewerbungen eines Kontakts aus application_ids (Liste) oder dem früheren
// Einzelfeld applicationId. undefined, wenn die Eingabe keines davon enthält.
function parseContactApplicationIds(state, input) {
  let raw;
  if (Object.prototype.hasOwnProperty.call(input, "application_ids") || Object.prototype.hasOwnProperty.call(input, "applicationIds")) {
    raw = input.application_ids ?? input.applicationIds;
    if (raw === null || raw === undefined) raw = [];
    if (!Array.isArray(raw)) throw new Error("Invalid application_ids");
  } else if (Object.prototype.hasOwnProperty.call(input, "applicationId") || Object.prototype.hasOwnProperty.call(input, "application_id")) {
    const single = input.applicationId ?? input.application_id;
    if (!toPositiveNumber(single)) throw new Error("Invalid applicationId");
    raw = [single];
  } else {
    return undefined;
  }
  const ids = [];
  for (const value of raw) {
    const appId = toPositiveNumber(value);
    if (!appId) throw new Error("Invalid applicationId");
    if (!state.applications.some(app => app.id === appId)) throw new Error("Application not found");
    if (!ids.includes(appId)) ids.push(appId);
  }
  return ids;
}

// Firma eines Kontakts: null/"" = ohne Firma, undefined = nicht angegeben.
function parseContactCompanyId(state, input) {
  if (!Object.prototype.hasOwnProperty.call(input, "company_id") && !Object.prototype.hasOwnProperty.call(input, "companyId")) {
    return undefined;
  }
  const raw = input.company_id ?? input.companyId;
  if (raw === null || raw === undefined || raw === "") return null;
  const company = findCompany(state, raw);
  if (!company) throw new Error("Company not found");
  return company.id;
}

function setContactApplications(state, contactId, ids) {
  const before = linkedApplicationIds(state, contactId);
  const same = before.length === ids.length && before.every(id => ids.includes(id));
  if (same) return false;
  state.contactApplications = state.contactApplications.filter(row => row.contact_id !== contactId);
  for (const appId of ids) state.contactApplications.push({ contact_id: contactId, application_id: appId });
  return true;
}

function parseContactText(input, name) {
  return typeof input[name] === "string" ? input[name].trim() : "";
}

function createContact(db, input = {}) {
  ensureJsonDb(db);
  const applicationIds = parseContactApplicationIds(db.state, input) || [];
  let companyId = parseContactCompanyId(db.state, input);
  const name = parseContactText(input, "name");
  if (!name) throw new Error("'name' is required");
  const email = parseContactText(input, "email");
  const phone = parseContactText(input, "phone");
  const title = parseContactText(input, "title");
  const linkedin = parseContactText(input, "linkedin");
  if (linkedin && !isValidHttpUrl(linkedin)) {
    throw new Error("LinkedIn must be a valid http(s) URL");
  }
  // Ohne Angabe gehört der Kontakt zur Firma seiner (ersten) Bewerbung.
  if (companyId === undefined) {
    const first = applicationIds.length ? db.state.applications.find(app => app.id === applicationIds[0]) : null;
    companyId = first ? first.company_id : null;
  }
  const id = nextId(db.state, "Contact");
  db.state.contacts.push({
    id,
    company_id: companyId,
    name,
    email: email || null,
    phone: phone || null,
    title: title || null,
    linkedin: linkedin || null,
    created_at: new Date().toISOString(),
  });
  setContactApplications(db.state, id, applicationIds);
  persist(db);
  return { id, changes: 1 };
}

function updateContact(db, id, patch = {}) {
  ensureJsonDb(db);
  const contactId = Number(id);
  if (!Number.isFinite(contactId) || contactId <= 0) throw new Error("Invalid id");
  const contact = db.state.contacts.find(row => row.id === contactId);
  if (!contact) return { changes: 0 };
  const applicationIds = parseContactApplicationIds(db.state, patch);
  const companyId = parseContactCompanyId(db.state, patch);
  const next = {};
  if (Object.prototype.hasOwnProperty.call(patch, "name")) {
    next.name = parseContactText(patch, "name");
    if (!next.name) throw new Error("'name' cannot be empty");
  }
  for (const field of ["email", "phone", "title", "linkedin"]) {
    if (Object.prototype.hasOwnProperty.call(patch, field)) next[field] = parseContactText(patch, field) || null;
  }
  if (next.linkedin && !isValidHttpUrl(next.linkedin)) {
    throw new Error("LinkedIn must be a valid http(s) URL");
  }
  if (companyId !== undefined) next.company_id = companyId;
  let changed = false;
  for (const [field, value] of Object.entries(next)) {
    if (value !== contact[field]) {
      contact[field] = value;
      changed = true;
    }
  }
  if (applicationIds !== undefined && setContactApplications(db.state, contactId, applicationIds)) changed = true;
  if (!changed) return { changes: 0 };
  persist(db);
  return { changes: 1 };
}

function deleteContact(db, id) {
  ensureJsonDb(db);
  const contactId = Number(id);
  if (!Number.isFinite(contactId) || contactId <= 0) throw new Error("Invalid id");
  const before = db.state.contacts.length;
  db.state.contacts = db.state.contacts.filter(row => row.id !== contactId);
  if (before === db.state.contacts.length) {
    return { changes: 0 };
  }
  db.state.contactApplications = db.state.contactApplications.filter(row => row.contact_id !== contactId);
  persist(db);
  return { changes: 1 };
}

// Verknüpft einen vorhandenen Kontakt mit einer Bewerbung (z. B. eine
// Recruiterin, die mehrere Stellen betreut).
function linkContactToApplication(db, contactId, applicationId) {
  ensureJsonDb(db);
  const contact = findById(db.state.contacts, contactId, "Contact");
  const app = findById(db.state.applications, applicationId, "Application");
  if (db.state.contactApplications.some(row => row.contact_id === contact.id && row.application_id === app.id)) {
    return { changes: 0 };
  }
  db.state.contactApplications.push({ contact_id: contact.id, application_id: app.id });
  persist(db);
  return { changes: 1 };
}

// Löst die Verknüpfung; der Kontakt selbst bleibt erhalten.
function unlinkContactFromApplication(db, contactId, applicationId) {
  ensureJsonDb(db);
  const cId = toPositiveNumber(contactId);
  const aId = toPositiveNumber(applicationId);
  if (!cId || !aId) throw new Error("Invalid id");
  const before = db.state.contactApplications.length;
  db.state.contactApplications = db.state.contactApplications.filter(row => !(row.contact_id === cId && row.application_id === aId));
  if (before === db.state.contactApplications.length) return { changes: 0 };
  persist(db);
  return { changes: 1 };
}

module.exports = {
  applicationSummary,
  contactView,
  listContacts,
  createContact,
  updateContact,
  deleteContact,
  linkContactToApplication,
  unlinkContactFromApplication,
};
