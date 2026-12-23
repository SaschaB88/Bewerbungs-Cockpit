"use strict";

// Rechtsklick-Menü der Textfelder und die Rechtschreibprüfung dazu (N1).

const { Menu } = require("electron");
const { buildContextMenuTemplate } = require("../src/contextMenu");

// Ohne passendes Wörterbuch im Betriebssystem würde Electron eines aus dem Netz
// nachladen. Die App bleibt offline, deshalb zeigt die Adresse ins Leere. Die
// Rechtschreibprüfung von Windows ist davon nicht betroffen. Die Sprache bleibt
// bei der Voreinstellung (Systemsprache).
function blockDictionaryDownloads(session) {
  session.setSpellCheckerDictionaryDownloadURL("http://127.0.0.1:9/");
}

function installContextMenu(win) {
  const contents = win.webContents;
  contents.on("context-menu", (_event, params) => {
    const template = buildContextMenuTemplate({
      params,
      handlers: {
        replace: word => contents.replaceMisspelling(word),
        addToDictionary: word => contents.session.addWordToSpellCheckerDictionary(word),
      },
    });
    if (template.length === 0) return;
    // Per Tastatur geöffnet (Menütaste, Umschalt+F10) gehört das Menü ans Feld
    // und nicht an den Mauszeiger.
    const position = params.menuSourceType === "keyboard" ? { x: params.x, y: params.y } : {};
    Menu.buildFromTemplate(template).popup({ window: win, ...position });
  });
}

module.exports = { blockDictionaryDownloads, installContextMenu };
