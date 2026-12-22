"use strict";

// Eingabeprüfung: Dokument-Einträge.

const { DOCUMENT_KIND_VALUES } = require("../../storage/rows");
const { trimmedText, toPositiveNumber } = require("../../shared/input");

const MAX_DOCUMENT_NAME_LENGTH = 255;

function parseDocumentKind(value) {
  if (value === undefined || value === null || value === "") return "other";
  if (typeof value !== "string" || !DOCUMENT_KIND_VALUES.includes(value)) {
    throw new Error(`Invalid document kind. Allowed: ${DOCUMENT_KIND_VALUES.join(", ")}`);
  }
  return value;
}

function parseNewDocument(state, input) {
  const appId = toPositiveNumber(input.applicationId ?? input.application_id);
  if (!appId || !state.applications.some(row => row.id === appId)) throw new Error("Application not found");
  const kind = parseDocumentKind(input.kind);
  const originalName = trimmedText(input.originalName);
  if (!originalName) throw new Error("'originalName' is required");
  if (originalName.length > MAX_DOCUMENT_NAME_LENGTH) throw new Error("'originalName' is too long");
  return { appId, kind, originalName };
}

module.exports = { parseDocumentKind, parseNewDocument };
