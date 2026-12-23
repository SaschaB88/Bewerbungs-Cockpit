"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { buildContextMenuTemplate, MAX_SUGGESTIONS } = require("../src/contextMenu");

const ALL = { canUndo: true, canRedo: true, canCut: true, canCopy: true, canPaste: true, canSelectAll: true };

function build(params) {
  const calls = [];
  const handlers = { replace: w => calls.push(["replace", w]), addToDictionary: w => calls.push(["add", w]) };
  return { calls, tpl: buildContextMenuTemplate({ params: { isEditable: true, editFlags: ALL, ...params }, handlers }) };
}
const labels = tpl => tpl.map(i => (i.type === "separator" ? "-" : i.label));

test("Kontextmenü: deutsche Bearbeiten-Einträge im Textfeld", () => {
  const { tpl } = build({});
  assert.deepEqual(labels(tpl), ["Rückgängig", "Wiederholen", "-", "Ausschneiden", "Kopieren", "Einfügen", "Alles auswählen"]);
  assert.deepEqual(
    tpl.filter(i => i.role).map(i => i.role),
    ["undo", "redo", "cut", "copy", "paste", "selectAll"],
  );
});

test("Kontextmenü: nicht mögliche Aktionen sind ausgegraut", () => {
  const { tpl } = build({ editFlags: { canPaste: true } });
  assert.deepEqual(
    tpl.filter(i => i.enabled).map(i => i.label),
    ["Einfügen"],
  );
});

test("Kontextmenü: außerhalb von Eingabefeldern gibt es keines", () => {
  assert.deepEqual(build({ isEditable: false }).tpl, []);
});

test("Kontextmenü: Rechtschreibvorschläge ersetzen das Wort, Wörterbuch merkt es sich", () => {
  const { tpl, calls } = build({ misspelledWord: "Bewerbunng", dictionarySuggestions: ["Bewerbung", "Bewerbungen"] });
  assert.deepEqual(labels(tpl).slice(0, 4), ["Bewerbung", "Bewerbungen", "Zum Wörterbuch hinzufügen", "-"]);
  tpl[1].click();
  tpl[2].click();
  assert.deepEqual(calls, [
    ["replace", "Bewerbungen"],
    ["add", "Bewerbunng"],
  ]);
});

test("Kontextmenü: ohne Vorschläge Hinweis statt Liste, lange Listen werden gekürzt", () => {
  assert.deepEqual(labels(build({ misspelledWord: "xqzt" }).tpl).slice(0, 2), ["Keine Vorschläge", "Zum Wörterbuch hinzufügen"]);
  const many = Array.from({ length: MAX_SUGGESTIONS + 3 }, (_, i) => `Wort${i}`);
  const { tpl } = build({ misspelledWord: "Wrt", dictionarySuggestions: many });
  assert.equal(tpl.filter(i => i.label?.startsWith("Wort")).length, MAX_SUGGESTIONS);
});

test("Kontextmenü: & in Vorschlägen bleibt sichtbar", () => {
  const { tpl, calls } = build({ misspelledWord: "R&Dd", dictionarySuggestions: ["R&D"] });
  assert.equal(tpl[0].label, "R&&D");
  tpl[0].click();
  assert.deepEqual(calls, [["replace", "R&D"]]);
});
