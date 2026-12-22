"use strict";

// IPC: Einstellungen in der Datenbankdatei.

const { getSettings, updateSettings } = require("../../src/domain");
const { CHANNELS } = require("../channels");

function registerSettingsHandlers(handle, { getDb, onThemeChanged }) {
  handle.db(CHANNELS.getSettings, () => getSettings(getDb()));
  handle.db(CHANNELS.updateSettings, patch => {
    const result = updateSettings(getDb(), patch || {});
    if (patch && Object.prototype.hasOwnProperty.call(patch, "theme")) onThemeChanged();
    return result;
  });
}

module.exports = { registerSettingsHandlers };
