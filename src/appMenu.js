"use strict";

// Deutsches Anwendungsmenü (Review 2, B2-4). Reine Funktion ohne Electron-
// Abhängigkeit, damit die Node-Tests die Struktur prüfen können.
//
// Aktionen, die die Oberfläche betreffen, laufen über `send(action)` an den
// Renderer (Kanal "menu-action"). Strg+N und Strg+F löst der Renderer selbst
// aus (src/shortcuts.mjs); die Menüeinträge zeigen den Kurzbefehl nur an
// (registerAccelerator: false), damit er nicht doppelt greift.

const MENU_ACTIONS = Object.freeze(["new-application", "search", "open-data", "open-settings", "open-help", "theme:system", "theme:dark", "theme:light"]);

function isMenuAction(value) {
  return typeof value === "string" && MENU_ACTIONS.includes(value);
}

// handlers: { send(action), quit(), showAbout(), openDataFolder(), openLicenses(), reportBug() }
function buildMenuTemplate({ isDev = false, theme = "dark", handlers }) {
  const { send, quit, showAbout, openDataFolder, openLicenses, reportBug } = handlers;
  const display = (label, accelerator, click) => ({ label, accelerator, registerAccelerator: false, click });

  const view = [
    {
      label: "Design",
      submenu: [
        { label: "Wie System", type: "radio", checked: theme === "system", click: () => send("theme:system") },
        { label: "Dunkel", type: "radio", checked: theme === "dark", click: () => send("theme:dark") },
        { label: "Hell", type: "radio", checked: theme === "light", click: () => send("theme:light") },
      ],
    },
    { type: "separator" },
    { role: "zoomIn", label: "Vergrößern" },
    { role: "zoomOut", label: "Verkleinern" },
    { role: "resetZoom", label: "Originalgröße" },
    { type: "separator" },
    { role: "togglefullscreen", label: "Vollbild" },
  ];
  // Entwicklerwerkzeuge und Neuladen nur im Entwicklungslauf.
  if (isDev) {
    view.push({ type: "separator" }, { role: "reload", label: "Neu laden" }, { role: "toggleDevTools", label: "Entwicklerwerkzeuge" });
  }

  return [
    {
      label: "Datei",
      submenu: [
        display("Neue Bewerbung", "CommandOrControl+N", () => send("new-application")),
        { type: "separator" },
        { label: "Datensicherung …", click: () => send("open-data") },
        { label: "Einstellungen", click: () => send("open-settings") },
        { type: "separator" },
        { label: "Beenden", accelerator: "CommandOrControl+Q", click: quit },
      ],
    },
    {
      label: "Bearbeiten",
      submenu: [
        { role: "undo", label: "Rückgängig" },
        { role: "redo", label: "Wiederholen" },
        { type: "separator" },
        { role: "cut", label: "Ausschneiden" },
        { role: "copy", label: "Kopieren" },
        { role: "paste", label: "Einfügen" },
        { role: "selectAll", label: "Alles auswählen" },
        { type: "separator" },
        display("Bewerbungen durchsuchen", "CommandOrControl+F", () => send("search")),
      ],
    },
    { label: "Ansicht", submenu: view },
    {
      label: "Fenster",
      submenu: [
        { role: "minimize", label: "Minimieren" },
        { role: "close", label: "Schließen" },
      ],
    },
    {
      label: "Hilfe",
      submenu: [
        { label: "Kurzanleitung", accelerator: "F1", click: () => send("open-help") },
        { label: "Fehler melden …", click: reportBug },
        { type: "separator" },
        { label: "Datenordner öffnen", click: openDataFolder },
        { label: "Lizenzen anzeigen", click: openLicenses },
        { type: "separator" },
        { label: "Über Bewerbungs-Cockpit", click: showAbout },
      ],
    },
  ];
}

module.exports = { MENU_ACTIONS, isMenuAction, buildMenuTemplate };
