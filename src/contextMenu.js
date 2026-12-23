"use strict";

// Rechtsklick-Menü für Textfelder (N1). Reine Funktion ohne Electron-
// Abhängigkeit, damit die Node-Tests die Struktur prüfen können.

const MAX_SUGGESTIONS = 5;

// params: aus dem Ereignis "context-menu" der webContents.
// handlers: { replace(word), addToDictionary(word) }
// Außerhalb von Eingabefeldern bleibt die Vorlage leer (kein Menü).
function buildContextMenuTemplate({ params, handlers }) {
  const { isEditable, editFlags = {}, misspelledWord = "", dictionarySuggestions = [] } = params;
  if (!isEditable) return [];

  const spelling = [];
  if (misspelledWord) {
    const suggestions = dictionarySuggestions.slice(0, MAX_SUGGESTIONS);
    for (const word of suggestions) {
      // "&" würde im Menü als Zugriffstaste gelesen.
      spelling.push({ label: word.replaceAll("&", "&&"), click: () => handlers.replace(word) });
    }
    if (suggestions.length === 0) spelling.push({ label: "Keine Vorschläge", enabled: false });
    spelling.push({ label: "Zum Wörterbuch hinzufügen", click: () => handlers.addToDictionary(misspelledWord) }, { type: "separator" });
  }

  const edit = (role, label, flag) => ({ role, label, enabled: Boolean(editFlags[flag]) });
  return [
    ...spelling,
    edit("undo", "Rückgängig", "canUndo"),
    edit("redo", "Wiederholen", "canRedo"),
    { type: "separator" },
    edit("cut", "Ausschneiden", "canCut"),
    edit("copy", "Kopieren", "canCopy"),
    edit("paste", "Einfügen", "canPaste"),
    edit("selectAll", "Alles auswählen", "canSelectAll"),
  ];
}

module.exports = { MAX_SUGGESTIONS, buildContextMenuTemplate };
