"use strict";

// Links mit target="_blank" und Navigationen sollen nie neue App-Fenster mit
// fremden Inhalten erzeugen. http(s)-Links öffnen im Standardbrowser, alles
// andere (javascript:, file:, data: ...) wird verworfen.

const { app, shell } = require("electron");
const { safeExternalUrl, safeContactLink } = require("../src/htmlSafety");

function guardNavigation() {
  app.on("web-contents-created", (_evt, contents) => {
    contents.setWindowOpenHandler(({ url }) => {
      const safe = safeExternalUrl(url);
      if (safe) shell.openExternal(safe).catch(() => {});
      return { action: "deny" };
    });
    contents.on("will-navigate", (event, url) => {
      event.preventDefault();
      const safe = safeExternalUrl(url) || safeContactLink(url);
      if (safe) shell.openExternal(safe).catch(() => {});
    });
  });
}

module.exports = { guardNavigation };
