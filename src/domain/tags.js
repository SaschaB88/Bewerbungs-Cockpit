"use strict";

// Tags je Bewerbung.

const { nextId } = require("../storage/integrity");
const { ensureJsonDb } = require("../storage/database");

// Tags je Bewerbung (Review Punkt 11). Gespeichert in tags/applicationTags,
// die es schon seit Schema-Version 1 gibt; daher keine neue Schema-Version.
const MAX_TAG_LENGTH = 40;

const MAX_TAGS_PER_APPLICATION = 20;

// Tag-Eingabe: Array von Namen oder Text mit Komma/Semikolon als Trenner.
// Leerraum wird zusammengefasst, Doppelte (ohne Groß-/Kleinschreibung)
// entfernt, die erste Schreibweise bleibt.
function parseTagNames(value) {
  if (value === null || value === undefined || value === "") return [];
  let parts;
  if (Array.isArray(value)) parts = value;
  else if (typeof value === "string") parts = value.split(/[,;]/);
  else throw new Error("Invalid tags");
  const out = [];
  const seen = new Set();
  for (const part of parts) {
    if (typeof part !== "string") throw new Error("Invalid tags");
    const name = part.replace(/\s+/g, " ").trim();
    if (!name) continue;
    if (name.length > MAX_TAG_LENGTH) {
      throw new Error(`Ein Tag darf höchstens ${MAX_TAG_LENGTH} Zeichen lang sein.`);
    }
    const key = tagKey(name);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  if (out.length > MAX_TAGS_PER_APPLICATION) {
    throw new Error(`Höchstens ${MAX_TAGS_PER_APPLICATION} Tags je Bewerbung.`);
  }
  return out;
}

function tagKey(name) {
  return name.toLocaleLowerCase("de-DE");
}

function compareTagNames(a, b) {
  return a.localeCompare(b, "de-DE", { sensitivity: "base" });
}

function tagNamesFor(state, appId) {
  const names = [];
  for (const link of state.applicationTags) {
    if (link.application_id !== appId) continue;
    const tag = state.tags.find(row => row.id === link.tag_id);
    if (tag && tag.name) names.push(tag.name);
  }
  return names.sort(compareTagNames);
}

// Setzt die Tags einer Bewerbung. Vorhandene Tags werden ohne Rücksicht auf
// Groß-/Kleinschreibung wiederverwendet, damit "Remote" und "remote" ein Tag
// bleiben. Liefert true, wenn sich etwas geändert hat.
function replaceApplicationTags(state, appId, names) {
  const before = tagNamesFor(state, appId);
  const sameSet = before.length === names.length && before.every(name => names.some(n => tagKey(n) === tagKey(name)));
  if (sameSet) return false;
  state.applicationTags = state.applicationTags.filter(row => row.application_id !== appId);
  for (const name of names) {
    let tag = state.tags.find(row => tagKey(row.name) === tagKey(name));
    if (!tag) {
      tag = { id: nextId(state, "Tag"), name };
      state.tags.push(tag);
    }
    state.applicationTags.push({ application_id: appId, tag_id: tag.id });
  }
  removeUnusedTags(state);
  return true;
}

// Tags ohne Bewerbung verschwinden, damit Filter und Vorschläge nur
// verwendete Tags zeigen.
function removeUnusedTags(state) {
  const used = new Set(state.applicationTags.map(row => row.tag_id));
  state.tags = state.tags.filter(row => used.has(row.id));
}

// Alle verwendeten Tags mit Anzahl der Bewerbungen, alphabetisch.
function listTags(db) {
  ensureJsonDb(db);
  return db.state.tags
    .map(tag => ({
      id: tag.id,
      name: tag.name,
      count: db.state.applicationTags.filter(row => row.tag_id === tag.id).length,
    }))
    .filter(tag => tag.name && tag.count > 0)
    .sort((a, b) => compareTagNames(a.name, b.name));
}

// --- Firmen (Review Punkt 13) ----------------------------------------------

module.exports = { MAX_TAG_LENGTH, MAX_TAGS_PER_APPLICATION, parseTagNames, tagKey, tagNamesFor, replaceApplicationTags, removeUnusedTags, listTags };
