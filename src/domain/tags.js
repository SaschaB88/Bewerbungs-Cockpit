"use strict";

// Tags je Bewerbung.

const { nextId } = require("../storage/integrity");
const { ensureJsonDb } = require("../storage/database");
const { indexById, groupBy } = require("./common");
const { tagKey } = require("./input/tags");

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

// tagNamesFor für alle Bewerbungen auf einmal: Map Bewerbungs-ID -> Namen.
function tagNamesByApplication(state) {
  const tags = indexById(state.tags);
  const byApp = new Map();
  for (const link of state.applicationTags) {
    const tag = tags.get(link.tag_id);
    if (!tag || !tag.name) continue;
    const names = byApp.get(link.application_id);
    if (names) names.push(tag.name);
    else byApp.set(link.application_id, [tag.name]);
  }
  for (const names of byApp.values()) names.sort(compareTagNames);
  return byApp;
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
  const links = groupBy(db.state.applicationTags, "tag_id");
  return db.state.tags
    .map(tag => ({
      id: tag.id,
      name: tag.name,
      count: (links.get(tag.id) || []).length,
    }))
    .filter(tag => tag.name && tag.count > 0)
    .sort((a, b) => compareTagNames(a.name, b.name));
}

// --- Firmen (Review Punkt 13) ----------------------------------------------

module.exports = { compareTagNames, tagNamesFor, tagNamesByApplication, replaceApplicationTags, removeUnusedTags, listTags };
