"use strict";

// Eingabeprüfung je Entität (R1-4): src/domain/input/ prüft, ändert aber nichts.

const test = require("node:test");
const assert = require("node:assert");
const { localDayString } = require("../src/applicationFields");

const { openDatabase, createApplication, createActivity, createContact } = require("../src/domain");
const { parseOptionalText, requireId } = require("../src/shared/input");
const { parseApplicationPatch, parseBulkChange } = require("../src/domain/input/applications");
const { parseActivityPatch } = require("../src/domain/input/activities");
const { parseContactPatch } = require("../src/domain/input/contacts");

function setup() {
  const db = openDatabase({ memory: true });
  createApplication(db, { company: "Muster GmbH", role: "Dev" });
  createActivity(db, { applicationId: 1, type: "other", type_detail: "Messe" });
  createContact(db, { name: "Erika" });
  return db;
}

test("requireId und parseOptionalText", () => {
  assert.strictEqual(requireId("3"), 3);
  for (const value of [0, -1, "x", undefined]) assert.throws(() => requireId(value), /^Error: Invalid id$/);
  assert.strictEqual(parseOptionalText("  a  ", "feld", 5), "a");
  assert.strictEqual(parseOptionalText("   ", "feld", 5), null);
  assert.strictEqual(parseOptionalText(undefined, "feld", 5), null);
  assert.throws(() => parseOptionalText(7, "feld", 5), /Invalid value for 'feld'/);
  assert.throws(() => parseOptionalText("abcdef", "feld", 5), /'feld' is too long/);
});

test("Bewerbung: nur genannte Felder, Status nur bei Wechsel, nichts wird geändert", () => {
  const db = setup();
  const app = db.state.applications[0];
  const before = JSON.stringify(db.state);
  const same = parseApplicationPatch(db.state, app, { status: app.status });
  assert.deepStrictEqual(same, { company: undefined, fields: {} });
  const next = parseApplicationPatch(db.state, app, { role: "  ", status: "rejected" });
  assert.deepStrictEqual(next.fields, { role: null, closed_at: localDayString() });
  assert.strictEqual(next.status.value, "rejected");
  assert.strictEqual(JSON.stringify(db.state), before);
});

test("Sammelaktion: genau eine Änderung, doppelte IDs nur einmal", () => {
  assert.deepStrictEqual(parseBulkChange([1, "1", 2], { archived: true }), { unique: [1, 2], kind: "archived", tagName: null });
  assert.throws(() => parseBulkChange([1], { archived: true, status: "applied" }), /Exactly one bulk action/);
  assert.throws(() => parseBulkChange([], { archived: true }), /No applications selected/);
});

test("Aktivität: ein Typwechsel leert die eigene Bezeichnung", () => {
  const db = setup();
  const activity = db.state.activities[0];
  assert.deepStrictEqual(parseActivityPatch(db.state, activity, {}), { type_detail: "Messe" });
  assert.deepStrictEqual(parseActivityPatch(db.state, activity, { type: "interview" }), { type: "interview", type_detail: null });
});

test("Kontakt: ohne Angabe bleiben die Verknüpfungen", () => {
  const db = setup();
  assert.deepStrictEqual(parseContactPatch(db.state, { email: " a@b.de " }), { applicationIds: undefined, fields: { email: "a@b.de" } });
  assert.throws(() => parseContactPatch(db.state, { name: " " }), /'name' cannot be empty/);
});
