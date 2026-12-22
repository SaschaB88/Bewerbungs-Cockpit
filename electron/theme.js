"use strict";

// Design aus den Einstellungen (B2-5): bestimmt Fensterhintergrund und
// nativeTheme, damit ein heller Start nicht dunkel aufblitzt.

const { nativeTheme } = require("electron");
const { windowBackgroundColor, explicitThemePreference, DEFAULT_THEME } = require("../src/theme.mjs");
const { getSettings } = require("../src/domain");

function createTheme(getDb) {
  const preference = () => {
    try {
      const db = getDb();
      return (db ? explicitThemePreference(getSettings(db).theme) : null) || DEFAULT_THEME;
    } catch {
      return DEFAULT_THEME;
    }
  };
  // Setzt auch nativeTheme.
  const windowBackground = () => {
    const pref = preference();
    nativeTheme.themeSource = pref;
    return windowBackgroundColor(pref, nativeTheme.shouldUseDarkColors);
  };
  return { preference, windowBackground };
}

module.exports = { createTheme };
