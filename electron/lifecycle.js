"use strict";

// isQuitting ist true, sobald die App wirklich beendet wird (Tray-Menü, Strg+Q,
// Abmeldung); nur dann schließt das Fenster auch bei "Schließen minimiert in den Tray".

const { app } = require("electron");

let quitting = false;

const isQuitting = () => quitting;

function markQuitting() {
  quitting = true;
}

function quitApp() {
  markQuitting();
  app.quit();
}

module.exports = { isQuitting, markQuitting, quitApp };
