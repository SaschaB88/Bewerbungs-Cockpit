"use strict";

// Links zur Rückmeldung (N10) und die Formulare, auf die sie zeigen.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { ISSUE_TEMPLATES, issueUrl, REPO_URL } = require("../src/feedback.mjs");

const root = path.join(__dirname, "..");
const templates = path.join(root, ".github", "ISSUE_TEMPLATE");

test("issueUrl übergibt nur Vorlage und Version", () => {
  const url = new URL(issueUrl("bug", "0.9.2"));
  assert.equal(url.origin + url.pathname, `${REPO_URL}/issues/new`);
  assert.deepEqual(Object.fromEntries(url.searchParams), { template: "fehler.yml", version: "0.9.2" });
  assert.deepEqual([...new URL(issueUrl("idea")).searchParams.keys()], ["template"]);
  assert.throws(() => issueUrl("sonstiges"));
});

test("die Links zeigen auf das Repository, aus dem auch die Updates kommen", () => {
  const [{ owner, repo }] = require("../package.json").build.publish;
  assert.equal(REPO_URL, `https://github.com/${owner}/${repo}`);
});

test("jede Vorlage hat ein Versionsfeld, warnt vor persönlichen Daten und verlangt die Bestätigung", () => {
  for (const file of Object.values(ISSUE_TEMPLATES)) {
    const text = fs.readFileSync(path.join(templates, file), "utf8").replace(/\r\n/g, "\n");
    assert.match(text, /^ {4}id: version$/m, file);
    assert.match(text, /öffentlich/, file);
    assert.match(text, /id: datenschutz[\s\S]+required: true/, file);
  }
});
