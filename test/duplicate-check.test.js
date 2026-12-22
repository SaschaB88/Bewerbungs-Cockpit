"use strict";

const test = require("node:test");
const assert = require("node:assert");

const load = () => import("../src/duplicateCheck.mjs");
const apps = [
  { id: 1, company_name: "Müller & Söhne", role: "Entwickler", applied_at: "2026-10-01" },
  { id: 2, company_name: "Müller & Söhne", role: "Entwickler", applied_at: "2026-11-01" },
  { id: 3, company_name: "Müller & Söhne", role: "", applied_at: null },
];

test("findet Dubletten lose (Umlaute, Groß-/Kleinschreibung), neueste zuerst", async () => {
  const { findDuplicateApplications } = await load();
  const hits = findDuplicateApplications(apps, "mueller und söhne".replace("und ", ""), " entwickler ");
  assert.deepStrictEqual(
    hits.map(a => a.id),
    [2, 1],
  );
});

test("Stelle muss übereinstimmen; leer entspricht Initiativbewerbung", async () => {
  const { findDuplicateApplications } = await load();
  assert.deepStrictEqual(findDuplicateApplications(apps, "Müller & Söhne", "Tester"), []);
  assert.deepStrictEqual(
    findDuplicateApplications(apps, "Müller & Söhne", "").map(a => a.id),
    [3],
  );
});

test("ohne Firma oder Liste keine Treffer", async () => {
  const { findDuplicateApplications } = await load();
  assert.deepStrictEqual(findDuplicateApplications(apps, "  ", ""), []);
  assert.deepStrictEqual(findDuplicateApplications(undefined, "X", ""), []);
});
