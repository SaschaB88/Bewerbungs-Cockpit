"use strict";

// Firmen.

const { isValidHttpUrl } = require("../httpUrl.mjs");
const { COMPANY_TEXT_FIELDS } = require("../storage/rows");
const { nextId, findCompanyByName, resolveCompanyByName } = require("../storage/integrity");
const { persist, ensureJsonDb } = require("../storage/database");
const { toPositiveNumber, compareByName } = require("./common");

const MAX_COMPANY_TEXT_LENGTH = 2000;

// Prüft die Textfelder einer Firma. Bei withDefaults (Neuanlage) bekommen
// fehlende Felder null, sonst kommen nur die übergebenen Felder zurück.
function parseCompanyFields(input, withDefaults) {
  const out = {};
  for (const name of COMPANY_TEXT_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(input, name)) {
      if (withDefaults) out[name] = null;
      continue;
    }
    const value = input[name];
    if (value !== null && value !== undefined && typeof value !== "string") {
      throw new Error(`Invalid value for '${name}'`);
    }
    const trimmed = typeof value === "string" ? value.trim() : "";
    if (trimmed.length > MAX_COMPANY_TEXT_LENGTH) throw new Error(`'${name}' is too long`);
    if (name === "website" && trimmed && !isValidHttpUrl(trimmed)) {
      throw new Error("Website must be a valid http(s) URL");
    }
    out[name] = trimmed || null;
  }
  return out;
}

function parseCompanyName(value) {
  const name = typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  if (!name) throw new Error("'name' is required");
  if (name.length > MAX_COMPANY_TEXT_LENGTH) throw new Error("'name' is too long");
  return name;
}

function findCompany(state, id) {
  const companyId = toPositiveNumber(id);
  return companyId ? state.companies.find(row => row.id === companyId) || null : null;
}

// Alle Firmen alphabetisch, mit Anzahl Bewerbungen und Kontakte sowie dem
// letzten Bewerbungsdatum.
function listCompanies(db) {
  ensureJsonDb(db);
  return db.state.companies
    .map(company => {
      const apps = db.state.applications.filter(app => app.company_id === company.id);
      const lastApplied =
        apps
          .map(app => app.applied_at)
          .filter(Boolean)
          .sort()
          .pop() || null;
      return {
        ...company,
        application_count: apps.length,
        contact_count: db.state.contacts.filter(contact => contact.company_id === company.id).length,
        last_applied_at: lastApplied,
      };
    })
    .sort((a, b) => compareByName(a.name, b.name) || a.id - b.id);
}

function createCompany(db, input = {}) {
  ensureJsonDb(db);
  const name = parseCompanyName(input.name);
  const fields = parseCompanyFields(input, true);
  if (findCompanyByName(db.state, name)) throw new Error(`Die Firma "${name}" gibt es bereits.`);
  const now = new Date().toISOString();
  const id = nextId(db.state, "Company");
  db.state.companies.push({ id, name, ...fields, created_at: now, updated_at: now });
  persist(db);
  return { id, changes: 1 };
}

// Ändert eine Firma. Ein neuer Name gilt auch für alle ihre Bewerbungen.
function updateCompany(db, id, patch = {}) {
  ensureJsonDb(db);
  const companyId = Number(id);
  if (!Number.isFinite(companyId) || companyId <= 0) throw new Error("Invalid id");
  const company = db.state.companies.find(row => row.id === companyId);
  if (!company) return { changes: 0 };
  let changed = false;
  if (Object.prototype.hasOwnProperty.call(patch, "name")) {
    const name = parseCompanyName(patch.name);
    const other = findCompanyByName(db.state, name);
    if (other && other.id !== company.id) throw new Error(`Die Firma "${name}" gibt es bereits.`);
    if (name !== company.name) {
      company.name = name;
      for (const app of db.state.applications) {
        if (app.company_id === company.id) app.company = name;
      }
      changed = true;
    }
  }
  const fields = parseCompanyFields(patch, false);
  for (const [name, value] of Object.entries(fields)) {
    if (value !== company[name]) {
      company[name] = value;
      changed = true;
    }
  }
  if (!changed) return { changes: 0 };
  company.updated_at = new Date().toISOString();
  persist(db);
  return { changes: 1 };
}

// Löscht eine Firma ohne Bewerbungen. Ihre Kontakte bleiben ohne Firma
// erhalten.
function deleteCompany(db, id) {
  ensureJsonDb(db);
  const companyId = Number(id);
  if (!Number.isFinite(companyId) || companyId <= 0) throw new Error("Invalid id");
  const company = db.state.companies.find(row => row.id === companyId);
  if (!company) return { changes: 0 };
  const appCount = db.state.applications.filter(app => app.company_id === companyId).length;
  if (appCount > 0) {
    throw new Error(`Die Firma "${company.name}" hat noch ${appCount === 1 ? "eine Bewerbung" : `${appCount} Bewerbungen`} und kann nicht gelöscht werden.`);
  }
  db.state.companies = db.state.companies.filter(row => row.id !== companyId);
  for (const contact of db.state.contacts) {
    if (contact.company_id === companyId) contact.company_id = null;
  }
  persist(db);
  return { changes: 1 };
}

// --- Kontakte ---------------------------------------------------------------

// Anschrift der Firma für Anzeige und Nachweis, wenn die Bewerbung selbst
// keine (abweichende) Anschrift hat.
function companyAddressFor(state, companyId) {
  const company = companyId ? state.companies.find(row => row.id === companyId) : null;
  return {
    street: company ? company.street : null,
    zip: company ? company.zip : null,
    city: company ? company.city : null,
  };
}

// Firma einer Bewerbung aus company_id (Auswahl) oder company (Name). Ein
// unbekannter Name legt die Firma an. Liefert null, wenn nichts angegeben ist.
function companyForApplicationInput(state, input) {
  const rawId = input.company_id ?? input.companyId;
  if (rawId !== undefined && rawId !== null && rawId !== "") {
    const companyId = toPositiveNumber(rawId);
    const company = companyId ? state.companies.find(row => row.id === companyId) : null;
    if (!company) throw new Error("Company not found");
    return company;
  }
  const name = typeof input.company === "string" ? input.company.replace(/\s+/g, " ").trim() : "";
  if (!name) return null;
  return resolveCompanyByName(state, name);
}

module.exports = { findCompany, listCompanies, createCompany, updateCompany, deleteCompany, companyAddressFor, companyForApplicationInput };
