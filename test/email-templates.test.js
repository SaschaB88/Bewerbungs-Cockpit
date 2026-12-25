"use strict";

// E-Mail-Vorlagen (N5): Texte, Platzhalter und Zwischenablage.

const test = require("node:test");
const assert = require("node:assert");
const { clipboardText, MAX_CLIPBOARD_LENGTH } = require("../electron/ipc/clipboard");

const load = () => import("../src/emailTemplates.mjs");

test("jede Vorlage ist vollständig und hat eine eindeutige id", async () => {
  const { TEMPLATE_GROUPS, NAME_PLACEHOLDER } = await load();
  const all = TEMPLATE_GROUPS.flatMap(group => group.templates);
  assert.strictEqual(new Set(all.map(t => t.id)).size, all.length);
  for (const id of ["follow-up", "interview-thanks", "offer-decline"])
    assert.ok(
      all.some(t => t.id === id),
      id,
    );
  for (const t of all) {
    assert.ok(t.title && t.when && t.subject, t.id);
    assert.ok(!t.subject.includes("\n"), t.id);
    assert.ok(t.body.startsWith("Guten Tag "), t.id);
    assert.ok(t.body.endsWith(`Mit freundlichen Grüßen\n${NAME_PLACEHOLDER}`), t.id);
    // Klammern gehen auf: ohne die erkannten Platzhalter bleibt keine übrig.
    assert.ok(!/[[\]]/.test((t.subject + t.body).replace(/\[[^[\]\n]+\]/g, "")), t.id);
  }
});

test("fillName setzt den Namen wörtlich ein, sonst bleibt der Platzhalter", async () => {
  const { fillName } = await load();
  assert.strictEqual(fillName("Gruß\n[Dein Name]", " Kim $& Beispiel "), "Gruß\nKim $& Beispiel");
  assert.strictEqual(fillName("[Dein Name]", "  "), "[Dein Name]");
  assert.strictEqual(fillName("[Dein Name]", null), "[Dein Name]");
});

test("splitPlaceholders trennt Platzhalter vom übrigen Text", async () => {
  const { splitPlaceholders } = await load();
  assert.deepStrictEqual(splitPlaceholders("Als [Stelle] ab [Datum]"), [
    { text: "Als ", placeholder: false },
    { text: "[Stelle]", placeholder: true },
    { text: " ab ", placeholder: false },
    { text: "[Datum]", placeholder: true },
  ]);
});

test("Zwischenablage nimmt nur Text in vernünftiger Länge", () => {
  assert.strictEqual(clipboardText("a\nb"), process.platform === "win32" ? "a\r\nb" : "a\nb");
  for (const value of ["", null, 5, {}, "x".repeat(MAX_CLIPBOARD_LENGTH + 1)]) {
    assert.throws(() => clipboardText(value), /nicht kopiert/);
  }
});
