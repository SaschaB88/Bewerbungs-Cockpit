"use strict";

// Kleine Helfer, die mehrere Fachbereiche brauchen.

const DAY_MS = 24 * 60 * 60 * 1000;

function hasOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function currentDate(db) {
  return typeof db.now === "function" ? db.now() : new Date();
}

function findById(rows, id, label) {
  const num = toPositiveNumber(id);
  if (!num) throw new Error("Invalid id");
  const row = rows.find(item => item.id === num);
  if (!row) throw new Error(`${label} not found`);
  return row;
}

function toPositiveNumber(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.trunc(num);
}

function compareByName(a, b) {
  return String(a || "").localeCompare(String(b || ""), "de-DE", { sensitivity: "base" });
}

module.exports = { DAY_MS, hasOwn, currentDate, findById, toPositiveNumber, compareByName };
