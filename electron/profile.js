"use strict";

// Datenordner je Betriebsart. Muss vor dem Single-Instance-Lock laufen.

const { app } = require("electron");
const path = require("node:path");

// Dev-Läufe (electron .) bekommen einen eigenen userData-Ordner, damit der
// Beispieleintrag nicht in der Datenbank der installierten App landet.
// Hintergrund: Dev und gepackte App nutzen sonst denselben Ordner (%APPDATA%\bewerbungs-cockpit).
function setupProfile() {
  const isDev = !app.isPackaged;
  // E2E-Tests (e2e/) setzen einen eigenen, leeren Ordner, damit sie nie die
  // echten Daten oder das Dev-Profil berühren. Nur ungepackt wirksam.
  const testUserData = isDev ? process.env.BEWERBUNGS_COCKPIT_USER_DATA : "";
  if (testUserData) app.setPath("userData", path.resolve(testUserData));
  else if (isDev) app.setPath("userData", `${app.getPath("userData")}-dev`);
  return { isDev };
}

module.exports = { setupProfile };
