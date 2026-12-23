"use strict";

// Kleine Helfer, die mehrere Fachbereiche brauchen.

const { toPositiveNumber } = require("../shared/input");

const DAY_MS = 24 * 60 * 60 * 1000;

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

// Einmal aufgebaute Nachschlagetabellen, wenn je Listeneintrag gesucht würde.
// indexById: Bei doppelten IDs gilt wie bei find() der erste Treffer.
function indexById(rows) {
  const map = new Map();
  for (const row of rows) {
    if (!map.has(row.id)) map.set(row.id, row);
  }
  return map;
}

// Wie filter() je Schlüssel: alle Treffer in ihrer ursprünglichen Reihenfolge.
function groupBy(rows, key) {
  const map = new Map();
  for (const row of rows) {
    const list = map.get(row[key]);
    if (list) list.push(row);
    else map.set(row[key], [row]);
  }
  return map;
}

function compareByName(a, b) {
  return String(a || "").localeCompare(String(b || ""), "de-DE", { sensitivity: "base" });
}

module.exports = { DAY_MS, currentDate, findById, toPositiveNumber, indexById, groupBy, compareByName };
