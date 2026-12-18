"use strict";

const test = require("node:test");
const assert = require("node:assert");

const load = () => import("../src/applicationDraft.mjs");

test("Entwurf: speichern, lesen als Kopie, löschen", async () => {
  const d = await load();
  d.clearApplicationDraft();
  assert.strictEqual(d.getApplicationDraft(), null);
  const blank = { company: "", role: "" };
  d.saveApplicationDraft({ company: "Acme", role: "" }, blank);
  assert.strictEqual(d.hasApplicationDraft(), true);
  const copy = d.getApplicationDraft();
  copy.company = "geändert";
  assert.strictEqual(d.getApplicationDraft().company, "Acme");
  d.clearApplicationDraft();
  assert.strictEqual(d.hasApplicationDraft(), false);
});

test("Entwurf: ein leeres Formular entfernt den Entwurf", async () => {
  const d = await load();
  const blank = { company: "", role: "" };
  d.saveApplicationDraft({ company: "Acme", role: "" }, blank);
  d.saveApplicationDraft({ ...blank }, blank);
  assert.strictEqual(d.getApplicationDraft(), null);
});
