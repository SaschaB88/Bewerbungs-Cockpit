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

function compareByName(a, b) {
  return String(a || "").localeCompare(String(b || ""), "de-DE", { sensitivity: "base" });
}

module.exports = { DAY_MS, currentDate, findById, toPositiveNumber, compareByName };
