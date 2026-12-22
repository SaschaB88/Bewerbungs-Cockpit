"use strict";

// Eingabeprüfung: Firmen.

const { isValidHttpUrl } = require("../../httpUrl.mjs");
const { COMPANY_TEXT_FIELDS } = require("../../storage/rows");
const { hasOwn, parseOptionalText } = require("../../shared/input");

const MAX_COMPANY_TEXT_LENGTH = 2000;

// Prüft die Textfelder einer Firma. Bei withDefaults (Neuanlage) bekommen
// fehlende Felder null, sonst kommen nur die übergebenen Felder zurück.
function parseCompanyFields(input, withDefaults) {
  const out = {};
  for (const name of COMPANY_TEXT_FIELDS) {
    if (!hasOwn(input, name)) {
      if (withDefaults) out[name] = null;
      continue;
    }
    const value = parseOptionalText(input[name], name, MAX_COMPANY_TEXT_LENGTH);
    if (name === "website" && value && !isValidHttpUrl(value)) {
      throw new Error("Website must be a valid http(s) URL");
    }
    out[name] = value;
  }
  return out;
}

function parseCompanyName(value) {
  const name = typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  if (!name) throw new Error("'name' is required");
  if (name.length > MAX_COMPANY_TEXT_LENGTH) throw new Error("'name' is too long");
  return name;
}

module.exports = { parseCompanyFields, parseCompanyName };
