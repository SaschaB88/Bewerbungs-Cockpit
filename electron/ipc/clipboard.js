"use strict";

// IPC: Text in die Zwischenablage (N5). Läuft im Main-Prozess, weil die
// Oberfläche keine Browser-Berechtigungen hat (electron/permissions.js).

const { clipboard } = require("electron");
const { CHANNELS } = require("../channels");

const MAX_CLIPBOARD_LENGTH = 20000;

function clipboardText(value) {
  if (typeof value !== "string" || !value || value.length > MAX_CLIPBOARD_LENGTH) throw new Error("Der Text konnte nicht kopiert werden.");
  // Ältere Windows-Programme erkennen nur CRLF als Zeilenumbruch.
  return process.platform === "win32" ? value.replace(/\r?\n/g, "\r\n") : value;
}

function registerClipboardHandlers(handle) {
  handle.any(CHANNELS.copyText, async text => {
    await clipboard.writeText(clipboardText(text));
    return { ok: true };
  });
}

module.exports = { registerClipboardHandlers, clipboardText, MAX_CLIPBOARD_LENGTH };
