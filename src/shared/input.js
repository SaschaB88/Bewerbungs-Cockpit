"use strict";

// Kleine Bausteine der Eingabeprüfung, ohne Fachwissen.

function hasOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

// Enthält die Eingabe mindestens eines der Felder (z. B. snake_case und camelCase)?
function hasAny(obj, ...keys) {
  return keys.some(key => hasOwn(obj, key));
}

// Getrimmter Text; alles, was kein Text ist, gilt als leer.
function trimmedText(value) {
  return typeof value === "string" ? value.trim() : "";
}

// Getrimmter Text oder null bei leerer Angabe. Andere Typen als Text werden
// abgelehnt.
function parseOptionalText(value, name, maxLength) {
  if (value !== null && value !== undefined && typeof value !== "string") {
    throw new Error(`Invalid value for '${name}'`);
  }
  const trimmed = trimmedText(value);
  if (trimmed.length > maxLength) throw new Error(`'${name}' is too long`);
  return trimmed || null;
}

// Ganze Zahl > 0, sonst 0.
function toPositiveNumber(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.trunc(num);
}

// ID eines vorhandenen Datensatzes aus Formular/IPC.
function requireId(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) throw new Error("Invalid id");
  return num;
}

module.exports = { hasOwn, hasAny, trimmedText, parseOptionalText, toPositiveNumber, requireId };
