"use strict";

// Alle Status-Eigenschaften stehen in src/statusOptions.json. Diese Tests
// sichern die daraus abgeleiteten Listen ab.

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const definitions = require("../src/statusOptions.json");
const rules = require("../src/statusRules.mjs");
const { getStatusOptions } = require("../src/statusWorkflow");

const BOOLEANS = ["sent", "final", "awaitingResponse", "followUpHint", "isResponse", "outcome"];
const ATTRIBUTES = ["value", "label", "stage", "csvAliases", ...BOOLEANS].sort();

test("Jeder Status hat genau alle Eigenschaften mit gültigen Werten", () => {
  for (const status of definitions) {
    assert.deepStrictEqual(Object.keys(status).sort(), ATTRIBUTES, status.value);
    for (const name of BOOLEANS) assert.strictEqual(typeof status[name], "boolean", `${status.value}.${name}`);
    assert.ok(status.stage === null || rules.STAGES.includes(status.stage), `${status.value}.stage`);
    assert.ok(Array.isArray(status.csvAliases), `${status.value}.csvAliases`);
    for (const alias of status.csvAliases) assert.match(alias, /^[a-z]+$/, `${status.value}: ${alias}`);
  }
});

test("Schlüssel und CSV-Schreibweisen sind eindeutig", () => {
  const keys = definitions.map(s => s.value);
  assert.strictEqual(new Set(keys).size, keys.length);
  const aliases = definitions.flatMap(s => s.csvAliases);
  assert.strictEqual(new Set(aliases).size, aliases.length);
  assert.ok(keys.includes(rules.DEFAULT_STATUS));
});

test("Abgeleitete Statuslisten", () => {
  assert.deepStrictEqual(rules.UNSENT_STATUSES, ["planned"]);
  assert.deepStrictEqual(rules.FINAL_STATUSES, ["hired", "rejected", "withdrawn"]);
  assert.deepStrictEqual(rules.AWAITING_RESPONSE_STATUSES, ["applied", "acknowledged"]);
  assert.deepStrictEqual(rules.FOLLOW_UP_HINT_STATUSES, ["applied"]);
  assert.deepStrictEqual(rules.RESPONSE_STATUSES, ["acknowledged", "interview", "offer", "hired", "rejected"]);
  assert.deepStrictEqual(rules.OUTCOME_STATUSES, ["hired", "rejected", "withdrawn", "no_response"]);
  assert.deepStrictEqual(rules.statusesFromStage("interview"), ["interview", "offer", "hired"]);
  assert.deepStrictEqual(rules.statusesFromStage("offer"), ["offer", "hired"]);
  assert.deepStrictEqual(rules.statusesFromStage("hired"), ["hired"]);
  assert.throws(() => rules.statusesFromStage("sent"), /Unknown stage/);
  assert.strictEqual(rules.isSentStatus("planned"), false);
  assert.strictEqual(rules.isSentStatus("applied"), true);
  assert.strictEqual(rules.isSentStatus("unbekannt"), true);
});

test("Die Oberfläche bekommt nur Schlüssel und Bezeichnung", () => {
  assert.deepStrictEqual(
    getStatusOptions(),
    definitions.map(({ value, label }) => ({ value, label })),
  );
});

test("Jeder Status hat einen Farbpunkt im Stylesheet", () => {
  const css = fs.readFileSync(path.join(__dirname, "..", "renderer", "styles", "dialogs-status.css"), "utf8");
  for (const { value } of definitions) assert.ok(css.includes(`[class*="status-${value}"]`), value);
});
