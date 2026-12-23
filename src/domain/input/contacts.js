"use strict";

// Eingabeprüfung: Kontakte. Liefert die geprüften Werte, ändert nichts.

const { isValidHttpUrl } = require("../../httpUrl.mjs");
const { hasOwn, hasAny, trimmedText, toPositiveNumber } = require("../../shared/input");
const { findCompany } = require("../companies");

const CONTACT_TEXT_FIELDS = Object.freeze(["email", "phone", "title", "linkedin"]);

// Bewerbungen eines Kontakts aus application_ids (Liste) oder dem früheren
// Einzelfeld applicationId. undefined, wenn die Eingabe keines davon enthält.
function parseContactApplicationIds(state, input) {
  let raw;
  if (hasAny(input, "application_ids", "applicationIds")) {
    raw = input.application_ids ?? input.applicationIds;
    if (raw === null || raw === undefined) raw = [];
    if (!Array.isArray(raw)) throw new Error("Invalid application_ids");
  } else if (hasAny(input, "applicationId", "application_id")) {
    const single = input.applicationId ?? input.application_id;
    if (!toPositiveNumber(single)) throw new Error("Invalid applicationId");
    raw = [single];
  } else {
    return undefined;
  }
  const known = new Set(state.applications.map(app => app.id));
  const ids = new Set();
  for (const value of raw) {
    const appId = toPositiveNumber(value);
    if (!appId) throw new Error("Invalid applicationId");
    if (!known.has(appId)) throw new Error("Application not found");
    ids.add(appId);
  }
  return [...ids];
}

// Firma eines Kontakts: null/"" = ohne Firma, undefined = nicht angegeben.
function parseContactCompanyId(state, input) {
  if (!hasAny(input, "company_id", "companyId")) return undefined;
  const raw = input.company_id ?? input.companyId;
  if (raw === null || raw === undefined || raw === "") return null;
  const company = findCompany(state, raw);
  if (!company) throw new Error("Company not found");
  return company.id;
}

function parseContactText(input, name) {
  return trimmedText(input[name]);
}

function assertLinkedIn(value) {
  if (value && !isValidHttpUrl(value)) throw new Error("LinkedIn must be a valid http(s) URL");
}

// Verknüpfungen und Felder eines neuen Kontakts.
function parseNewContact(state, input) {
  const applicationIds = parseContactApplicationIds(state, input) || [];
  let companyId = parseContactCompanyId(state, input);
  const name = parseContactText(input, "name");
  if (!name) throw new Error("'name' is required");
  const texts = {};
  for (const field of CONTACT_TEXT_FIELDS) texts[field] = parseContactText(input, field) || null;
  assertLinkedIn(texts.linkedin);
  // Ohne Angabe gehört der Kontakt zur Firma seiner (ersten) Bewerbung.
  if (companyId === undefined) {
    const first = applicationIds.length ? state.applications.find(app => app.id === applicationIds[0]) : null;
    companyId = first ? first.company_id : null;
  }
  return { applicationIds, fields: { company_id: companyId, name, ...texts } };
}

// Neue Werte der Felder, die die Änderung nennt. applicationIds ist undefined,
// wenn die Verknüpfungen bleiben.
function parseContactPatch(state, patch) {
  const applicationIds = parseContactApplicationIds(state, patch);
  const companyId = parseContactCompanyId(state, patch);
  const fields = {};
  if (hasOwn(patch, "name")) {
    fields.name = parseContactText(patch, "name");
    if (!fields.name) throw new Error("'name' cannot be empty");
  }
  for (const field of CONTACT_TEXT_FIELDS) {
    if (hasOwn(patch, field)) fields[field] = parseContactText(patch, field) || null;
  }
  assertLinkedIn(fields.linkedin);
  if (companyId !== undefined) fields.company_id = companyId;
  return { applicationIds, fields };
}

module.exports = { parseNewContact, parseContactPatch };
