"use strict";

// Kontakte und ihre Verknüpfungen mit Bewerbungen.

const { nextId } = require("../storage/integrity");
const { persist, ensureJsonDb } = require("../storage/database");
const { toPositiveNumber, requireId } = require("../shared/input");
const { findById, compareByName } = require("./common");
const { parseNewContact, parseContactPatch } = require("./input/contacts");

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

function setContactApplications(state, contactId, ids) {
  const before = linkedApplicationIds(state, contactId);
  const same = before.length === ids.length && before.every(id => ids.includes(id));
  if (same) return false;
  state.contactApplications = state.contactApplications.filter(row => row.contact_id !== contactId);
  for (const appId of ids) state.contactApplications.push({ contact_id: contactId, application_id: appId });
  return true;
}

function createContact(db, input = {}) {
  ensureJsonDb(db);
  const { applicationIds, fields } = parseNewContact(db.state, input);
  const id = nextId(db.state, "Contact");
  db.state.contacts.push({ id, ...fields, created_at: new Date().toISOString() });
  setContactApplications(db.state, id, applicationIds);
  persist(db);
  return { id, changes: 1 };
}

function updateContact(db, id, patch = {}) {
  ensureJsonDb(db);
  const contactId = requireId(id);
  const contact = db.state.contacts.find(row => row.id === contactId);
  if (!contact) return { changes: 0 };
  const { applicationIds, fields } = parseContactPatch(db.state, patch);
  let changed = false;
  for (const [field, value] of Object.entries(fields)) {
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
  const contactId = requireId(id);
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
