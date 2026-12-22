"use strict";

// Eingabeprüfung: Tags.

// Tags je Bewerbung (Review Punkt 11). Gespeichert in tags/applicationTags,
// die es schon seit Schema-Version 1 gibt; daher keine neue Schema-Version.
const MAX_TAG_LENGTH = 40;

const MAX_TAGS_PER_APPLICATION = 20;

function tagKey(name) {
  return name.toLocaleLowerCase("de-DE");
}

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

module.exports = { MAX_TAG_LENGTH, MAX_TAGS_PER_APPLICATION, tagKey, parseTagNames };
