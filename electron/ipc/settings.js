"use strict";

// IPC: Einstellungen in der Datenbankdatei.

const { getSettings, updateSettings } = require("../../src/domain");

function registerSettingsHandlers(handle, { getDb, onThemeChanged }) {
  handle.db("get-settings", () => getSettings(getDb()));
  handle.db("update-settings", patch => {
    const result = updateSettings(getDb(), patch || {});
    if (patch && Object.prototype.hasOwnProperty.call(patch, "theme")) onThemeChanged();
    return result;
  });
}

module.exports = { registerSettingsHandlers };
