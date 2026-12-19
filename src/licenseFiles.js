"use strict";

// Wo liegt die Datei mit den Drittanbieter-Lizenzen? Installiert (und im
// Portable-ZIP) neben der .exe, im Entwicklungslauf im build-Ordner, wo
// `npm run licenses` sie erzeugt. Reine Funktion, damit die Node-Tests sie
// ohne Electron prüfen können.

const path = require("node:path");

const LICENSES_FILE = "THIRD_PARTY_LICENSES.txt";

function licensesFilePath({ isPackaged, execPath, appRoot }) {
  return isPackaged
    ? path.join(path.dirname(execPath), LICENSES_FILE)
    : path.join(appRoot, "build", LICENSES_FILE);
}

module.exports = { LICENSES_FILE, licensesFilePath };
