"use strict";

// Main process for Electron. This file is used when running via Electron.
// It won't run in our tests or fallback path.

const { app, BrowserWindow, ipcMain, dialog, shell, Notification, Tray, Menu, nativeImage, nativeTheme } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { dashboardData, renderDashboard, PRODUCT_NAME } = require("../src/dashboard");
const { buildMenuTemplate } = require("../src/appMenu");
const { windowBackgroundColor, explicitThemePreference, DEFAULT_THEME } = require("../src/theme.mjs");
const { safeExternalUrl, safeContactLink } = require("../src/htmlSafety");
const { describeApplicationDeleteImpact } = require("../src/deleteImpact");
const { computeMonthlyGoal, monthlyGoalText } = require("../src/monthlyGoal");
const { computeDashboardStats, dashboardStatsView } = require("../src/dashboardStats");
const { computeSourceStats } = require("../src/sourceStats");
const { proofMonthStatus, compareWithLastSubmission } = require("../src/proofHistory");
const { buildProofReport, renderProofCsv, renderProofHtml, proofFileName, PDF_FOOTER_TEMPLATE } = require("../src/proofExport");
const { openDatabase, getStats, seedSampleData, createApplication, listApplications, getApplicationDeleteImpact, recordProofSubmission, listProofSubmissions, updateApplication, bulkUpdateApplications, updateStatusHistoryEntry, listContacts, createContact, updateContact, deleteContact, linkContactToApplication, unlinkContactFromApplication, listCompanies, createCompany, updateCompany, deleteCompany, listActivities, createActivity, updateActivity, deleteActivity, getApplicationFull, listTags, getStatusOptions, getActivityTypeOptions, getApplicationFieldOptions, getSettings, updateSettings, getDocumentKinds, updateDocument, listTrash, restoreApplication, TRASH_RETENTION_DAYS } = require("../src/db");
const { documentsRoot, ALLOWED_EXTENSIONS } = require("../src/documentStore");
const { attachDocuments, documentFilePath, removeDocument, removeApplication, purgeTrash, deleteFromTrash, clearTrash, withFileStatus } = require("../src/documentService");
const { annotateNoResponseSuggestions } = require("../src/statusWorkflow");
const { collectReminders, groupReminders, dueForNotification, notificationContent, buildIcs, icsFileName } = require("../src/reminders");
const { applyReminderAction } = require("../src/reminderActions");
const { createBackup, backupFileName, writeBackupFile, readBackupFile, restoreBackup } = require("../src/backup");
const autoBackup = require("../src/autoBackup");
const deviceSettings = require("../src/deviceSettings");
const { buildTrayIconPng } = require("../src/trayIcon");
const { decodeCsvBuffer, buildImportPreview, importApplications, MAX_CSV_BYTES } = require("../src/csvImport");
const { APP_ID } = require("../src/appId");
const { licensesFilePath } = require("../src/licenseFiles");
const { createUpdateManager } = require("../src/updater");
const crypto = require("node:crypto");

let dbHandle = null;
// Ablage für Dokumente pro Bewerbung (Review Punkt 14): <userData>/documents
let documentsDir = null;

// Erinnerungen (Review Punkt 9): beim Start und danach stündlich prüfen.
const REMINDER_CHECK_MS = 60 * 60 * 1000;
// Bereits gemeldete Erinnerungen dieser Sitzung (Schlüssel aus reminders.js).
const notifiedReminderKeys = new Set();

// Automatische Sicherung (F4): beim Start und danach stündlich prüfen, ob sie
// fällig ist (deckt auch den Tageswechsel bei laufender App ab).
const AUTO_BACKUP_CHECK_MS = 60 * 60 * 1000;
let autoBackupErrorNotified = false;

// Autostart und Tray (F10): gerätebezogene Einstellungen in userData.
// isQuitting ist true, sobald die App wirklich beendet wird (Tray-Menü, Strg+Q,
// Abmeldung); nur dann schließt das Fenster auch bei "Schließen minimiert in den Tray".
let isQuitting = false;
let tray = null;

function loadDeviceSettings() {
  return deviceSettings.loadConfig(app.getPath("userData"));
}

// Automatische Updates (F14). Der Manager wird in whenReady angelegt.
let updateManager = null;

// Wurde die App mit dem NSIS-Installer installiert? Dann liegt neben der exe
// "Uninstall <Produktname>.exe". Aus dem entpackten ZIP gestartet gibt es das
// nicht; ein Update würde dort eine zweite Kopie installieren statt die
// vorhandene zu ersetzen, deshalb bleibt die Aktualisierung dort aus.
function installedWithInstaller() {
  try {
    return fs.existsSync(path.join(path.dirname(process.execPath), `Uninstall ${PRODUCT_NAME}.exe`));
  } catch {
    return false;
  }
}

function showMainWindow() {
  const win = mainWindowRef;
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function quitApp() {
  isQuitting = true;
  app.quit();
}

// Symbole liegen in electron/icons (tray.png 16 px, tray@2x.png 32 px, icon.png
// 512 px). Fehlt die Datei, greift das eingebaute Ersatz-Symbol.
const ICON_DIR = path.join(__dirname, "icons");
const WINDOW_ICON = path.join(ICON_DIR, "icon.png");

function loadTrayImage() {
  const image = nativeImage.createFromPath(path.join(ICON_DIR, "tray.png"));
  return image.isEmpty() ? nativeImage.createFromBuffer(buildTrayIconPng()) : image;
}

function ensureTray() {
  if (tray && !tray.isDestroyed()) return;
  try {
    tray = new Tray(loadTrayImage());
    tray.setToolTip(PRODUCT_NAME);
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: `${PRODUCT_NAME} öffnen`, click: showMainWindow },
      { type: "separator" },
      { label: "Beenden", click: quitApp },
    ]));
    tray.on("click", showMainWindow);
  } catch (err) {
    tray = null;
    console.error("Tray-Symbol konnte nicht angelegt werden:", err && err.message ? err.message : err);
  }
}

function removeTrayIfUnneeded() {
  // Ein verstecktes Fenster (Start im Hintergrund) bleibt nur über das Tray erreichbar.
  const windowHidden = !mainWindowRef || mainWindowRef.isDestroyed() || !mainWindowRef.isVisible();
  if (tray && !tray.isDestroyed() && !windowHidden && !deviceSettings.needsTray(loadDeviceSettings(), false)) {
    tray.destroy();
    tray = null;
  }
}

// Trägt die App im Autostart ein bzw. aus. Nur in der gepackten App und nur
// unter Windows/macOS: Im Entwicklungslauf würde sonst electron.exe eingetragen.
function applyLoginItem(enabled) {
  if (!app.isPackaged || !deviceSettings.autostartSupported()) return;
  app.setLoginItemSettings(deviceSettings.loginItemSettings(enabled, process.execPath));
}

function runAutoBackupIfDue(win) {
  if (!dbHandle || !documentsDir) return;
  try {
    const userData = app.getPath("userData");
    const res = autoBackup.runIfDue({ db: dbHandle, documentsDir, userDataDir: userData, config: autoBackup.loadConfig(userData) });
    if (!res) return;
    if (res.ok) {
      autoBackupErrorNotified = false;
    } else if (!autoBackupErrorNotified && Notification.isSupported()) {
      // Pro Sitzung nur einmal melden; die Datensicherung-Seite zeigt den Fehler dauerhaft.
      autoBackupErrorNotified = true;
      const n = new Notification({ title: `${PRODUCT_NAME}: Automatische Sicherung fehlgeschlagen`, body: res.error });
      n.on("click", () => {
        if (win && !win.isDestroyed()) {
          if (win.isMinimized()) win.restore();
          win.show();
          win.focus();
        }
      });
      n.show();
    }
  } catch (err) {
    console.error("Automatische Sicherung:", err && err.message ? err.message : err);
  }
}

function currentReminders() {
  if (!dbHandle) return [];
  const settings = getSettings(dbHandle);
  return collectReminders(listApplications(dbHandle), listActivities(dbHandle), new Date(), {
    followUpDays: settings.follow_up_days,
    upcomingDays: settings.upcoming_days,
  });
}

// Zeigt eine Desktop-Benachrichtigung für überfällige und heute fällige
// Erinnerungen, jede höchstens einmal pro Sitzung. Klick holt das Fenster nach vorn.
function notifyReminders(win) {
  try {
    if (!Notification.isSupported()) return;
    if (dbHandle && getSettings(dbHandle).reminders_enabled === false) return;
    const due = dueForNotification(currentReminders(), notifiedReminderKeys);
    const content = notificationContent(due);
    if (!content) return;
    for (const item of due) notifiedReminderKeys.add(item.key);
    const notification = new Notification({ title: content.title, body: content.body });
    notification.on("click", () => {
      if (win && !win.isDestroyed()) {
        if (win.isMinimized()) win.restore();
        win.show();
        win.focus();
      }
    });
    notification.show();
  } catch (err) {
    console.error("Erinnerung konnte nicht angezeigt werden:", err && err.message ? err.message : err);
  }
}

// Dev-Läufe (electron .) bekommen einen eigenen userData-Ordner, damit der
// Beispieleintrag nicht in der Datenbank der installierten App landet.
// Hintergrund: Dev und gepackte App nutzen sonst denselben Ordner (%APPDATA%\bewerbungs-cockpit).
const isDev = !app.isPackaged;
// E2E-Tests (e2e/) setzen einen eigenen, leeren Ordner, damit sie nie die
// echten Daten oder das Dev-Profil berühren. Nur ungepackt wirksam.
const testUserData = isDev ? process.env.BEWERBUNGS_COCKPIT_USER_DATA : "";
if (testUserData) {
  app.setPath("userData", path.resolve(testUserData));
} else if (isDev) {
  app.setPath("userData", `${app.getPath("userData")}-dev`);
}

// Single-Instance-Lock (Review B1-1): Zwei Instanzen würden je ihren eigenen
// Stand im Speicher halten und sich gegenseitig überschreiben. Der Lock gilt
// pro userData-Ordner, daher erst nach dem setPath oben anfordern (so können
// Dev-, Test- und installierte App weiterhin parallel laufen).
const gotSingleInstanceLock = app.requestSingleInstanceLock();
let mainWindowRef = null;

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    showMainWindow();
  });
}

// Design aus den Einstellungen (B2-5): bestimmt Fensterhintergrund und
// nativeTheme, damit ein heller Start nicht dunkel aufblitzt. null = nie gewählt.
function currentThemePreference() {
  try {
    return dbHandle ? explicitThemePreference(getSettings(dbHandle).theme) : null;
  } catch {
    return null;
  }
}

function applyThemePreference() {
  const pref = currentThemePreference() || DEFAULT_THEME;
  nativeTheme.themeSource = pref;
  return pref;
}

function currentWindowBackground() {
  return windowBackgroundColor(applyThemePreference(), nativeTheme.shouldUseDarkColors);
}

// Deutsches Menü (B2-4). Strg+Q bleibt ein Menü-Kurzbefehl, damit Beenden
// auch bei "Schließen minimiert in den Tray" per Tastatur möglich ist. Wird
// bei Design-Wechsel neu aufgebaut, damit das Häkchen im Menü stimmt (B2-5).
function installAppMenu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate(buildMenuTemplate({
    isDev,
    theme: currentThemePreference() || DEFAULT_THEME,
    handlers: {
      send: (action) => {
        const win = mainWindowRef;
        if (!win || win.isDestroyed() || win.webContents.isDestroyed()) return;
        showMainWindow();
        win.webContents.send("menu-action", action);
      },
      quit: quitApp,
      openDataFolder: async () => {
        const error = await shell.openPath(app.getPath("userData"));
        if (error) console.error("Datenordner konnte nicht geöffnet werden:", error);
      },
      openLicenses,
      showAbout: () => {
        dialog.showMessageBox(mainWindowRef && !mainWindowRef.isDestroyed() ? mainWindowRef : undefined, {
          type: "info",
          title: `Über ${PRODUCT_NAME}`,
          message: PRODUCT_NAME,
          detail: `Version ${app.getVersion()}\n\nBewerbungen lokal verwalten und Nachweise für das Amt erstellen. Alle Daten bleiben auf diesem Gerät.\n\n© 2026 Sascha Bermel\n© 2026 SaschaB88\n\nLizenz: GPL-3.0`,
          buttons: ["OK", "Lizenzen anzeigen"],
          defaultId: 0,
          cancelId: 0,
        }).then(({ response }) => {
          if (response === 1) return openLicenses();
        }).catch(() => {});
      },
    },
  })));
}

// Öffnet die Datei mit den Lizenzen der enthaltenen Open-Source-Pakete.
async function openLicenses() {
  const file = licensesFilePath({ isPackaged: app.isPackaged, execPath: process.execPath, appRoot: path.join(__dirname, "..") });
  const error = fs.existsSync(file) ? await shell.openPath(file) : "Datei nicht gefunden";
  if (!error) return;
  console.error("Lizenzdatei konnte nicht geöffnet werden:", error);
  dialog.showMessageBox(mainWindowRef && !mainWindowRef.isDestroyed() ? mainWindowRef : undefined, {
    type: "warning",
    title: "Lizenzen",
    message: "Die Lizenzdatei wurde nicht gefunden.",
    detail: `Erwartet wird: ${file}\n\nIm Entwicklungslauf wird sie mit „npm run licenses“ erzeugt.`,
    buttons: ["OK"],
  }).catch(() => {});
}

function createWindow({ hidden = false } = {}) {
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 1100,
    minHeight: 720,
    center: true,
    show: !hidden,
    backgroundColor: currentWindowBackground(),
    icon: WINDOW_ICON,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, "../preload/index.js"),
    },
    title: PRODUCT_NAME,
  });

  // Tastaturfokus zentral: Bekommt das Fenster den Fokus zurück (nach einem
  // Datei- oder Speichern-Dialog, einer Benachrichtigung oder Alt+Tab), geht
  // er auch an die Seite. Unter Windows bleibt er sonst manchmal beim
  // Fenster hängen, und Eingabefelder nehmen keine Tasten mehr an (Electron-
  // Bug, früher ausgelöst durch window.confirm). Ersetzt die alten
  // Workarounds pro Button im Renderer.
  win.on("focus", () => {
    if (!win.webContents.isDevToolsFocused()) win.webContents.focus();
  });

  // "Schließen minimiert in den Tray" (F10): Das Fenster wird nur versteckt,
  // die App läuft weiter. Echtes Beenden geht über das Tray-Menü oder Strg+Q.
  win.on("close", (event) => {
    if (!deviceSettings.shouldHideOnClose(loadDeviceSettings(), isQuitting)) return;
    event.preventDefault();
    ensureTray();
    win.hide();
  });
  win.on("query-session-end", () => { isQuitting = true; });

  // If React build exists, load it; otherwise use fallback HTML
  const distIndex = path.resolve(__dirname, "../dist/index.html");
  try {
    require("node:fs").accessSync(distIndex);
    win.loadFile(distIndex);
  } catch {
    let stats = null;
    try { stats = dbHandle ? getStats(dbHandle) : null; } catch {}
    const html = renderDashboard(dashboardData(stats));
    const dataUrl = "data:text/html;charset=UTF-8," + encodeURIComponent(html);
    win.loadURL(dataUrl);
  }
  return win;
}

// Informiert den Nutzer, wenn die Datenbankdatei beim Start nicht lesbar war.
function notifyDatabaseRecovery(win) {
  const recovery = dbHandle && dbHandle.recovery;
  if (!recovery) return;
  const lines = recovery.newerSchema
    ? [
        `${recovery.error}.`,
        "",
        "Die Daten werden angezeigt, Änderungen können aber nicht gespeichert werden, damit nichts verloren geht. Bitte die App aktualisieren.",
      ]
    : [`Die Datei apptracker.json konnte nicht gelesen werden (${recovery.error}).`];
  if (recovery.corruptCopyPath) {
    lines.push("", "Die beschädigte Datei wurde gesichert unter:", recovery.corruptCopyPath);
  }
  if (recovery.newerSchema) {
    // Hinweis steht bereits oben.
  } else if (recovery.restoredFrom) {
    lines.push("", "Die Daten wurden aus dem letzten gültigen Backup wiederhergestellt:", recovery.restoredFrom);
  } else if (recovery.readOnly) {
    lines.push("", "Die Datei konnte nicht gesichert werden. Speichern ist deaktiviert, damit nichts überschrieben wird.");
  } else {
    lines.push("", "Es wurde kein gültiges Backup gefunden. Die App startet mit einer leeren Datenbank.");
  }
  const options = {
    type: "warning",
    title: PRODUCT_NAME,
    message: "Probleme beim Laden der Bewerbungsdaten",
    detail: lines.join("\n"),
    buttons: ["OK"],
  };
  const show = () => dialog.showMessageBox(win, options).catch(() => {});
  if (win.webContents.isLoading()) win.webContents.once("did-finish-load", show);
  else show();
}

// Links mit target="_blank" und Navigationen sollen nie neue App-Fenster mit
// fremden Inhalten erzeugen. http(s)-Links öffnen im Standardbrowser, alles
// andere (javascript:, file:, data: ...) wird verworfen.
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

app.whenReady().then(() => {
  // Zweite Instanz: nichts initialisieren, die App beendet sich bereits.
  if (!gotSingleInstanceLock) return;
  // Init DB under Electron userData
  try {
    const userDbPath = path.join(app.getPath("userData"), "apptracker.json");
    dbHandle = openDatabase({ path: userDbPath });
    // Gespeichert wird trotzdem; der Nutzer soll aber wissen, dass ein Backup fehlt.
    dbHandle.onBackupError = (message) => {
      dialog.showMessageBox({
        type: "warning",
        title: PRODUCT_NAME,
        message: "Die automatische Sicherungskopie konnte nicht angelegt werden",
        detail: `Deine Änderungen werden trotzdem gespeichert.\n\n${message}`,
        buttons: ["OK"],
      }).catch(() => {});
    };
    documentsDir = documentsRoot(app.getPath("userData"));
    // Beispieldaten nur in der Entwicklung; die ausgelieferte App startet leer.
    if (isDev) seedSampleData(dbHandle);
    // Papierkorb: Einträge nach 30 Tagen endgültig entfernen (F8). Ein Fehler
    // (z. B. schreibgeschützte Datei) darf den Start nicht verhindern.
    try {
      const purged = purgeTrash(dbHandle, documentsDir);
      if (purged.fileError) console.error("Papierkorb: Dokumentordner konnte nicht gelöscht werden:", purged.fileError);
    } catch (err) {
      console.error("Papierkorb konnte nicht aufgeräumt werden:", err && err.message ? err.message : err);
    }
  } catch (err) {
    // Ohne Datenbank gäbe es nur eine leere Oberfläche, die wie „keine Daten“
    // aussieht, und Eingaben gingen verloren. Darum Fehler zeigen und beenden.
    console.error("DB init error:", err.message || err);
    dialog.showErrorBox(
      PRODUCT_NAME,
      "Die Bewerbungsdaten konnten nicht geöffnet werden.\n\n" +
        (err && err.message ? err.message : String(err)) +
        "\n\nDie Datei wurde nicht verändert. Bitte die App neu starten; hilft das nicht, liegt in " +
        app.getPath("userData") +
        " ein Backup (apptracker.json.bak1)."
    );
    app.quit();
    return;
  }

  ipcMain.handle("get-stats", async () => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    const stats = await getStats(dbHandle);
    return stats;
  });

  ipcMain.handle("create-application", async (_evt, payload) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    const res = await createApplication(dbHandle, payload || {});
    return res;
  });

  ipcMain.handle("get-status-options", async () => getStatusOptions());

  ipcMain.handle("get-activity-type-options", async () => getActivityTypeOptions());

  ipcMain.handle("get-application-field-options", async () => getApplicationFieldOptions());

  ipcMain.handle("list-applications", async () => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    const rows = await listApplications(dbHandle);
    // Hinweis "Keine Rückmeldung?" für Bewerbungen, die seit Wochen auf
    // eine Antwort warten.
    return annotateNoResponseSuggestions(rows, listActivities(dbHandle), new Date(), getSettings(dbHandle).no_response_days);
  });

  ipcMain.handle("list-contacts", async () => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    return await listContacts(dbHandle);
  });

  ipcMain.handle("create-contact", async (_evt, payload) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    const res = await createContact(dbHandle, payload || {});
    return res;
  });

  ipcMain.handle("update-contact", async (_evt, payload) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    if (!payload || typeof payload.id === "undefined") throw new Error("Missing id");
    const { id, ...patch } = payload;
    const res = await updateContact(dbHandle, id, patch);
    return res;
  });

  ipcMain.handle("delete-contact", async (_evt, id) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    const res = await deleteContact(dbHandle, id);
    return res;
  });

  // Kontakt <-> Bewerbung (n:m, Review Punkt 13)
  ipcMain.handle("link-contact", async (_evt, payload) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    return linkContactToApplication(dbHandle, payload && payload.contactId, payload && payload.applicationId);
  });

  ipcMain.handle("unlink-contact", async (_evt, payload) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    return unlinkContactFromApplication(dbHandle, payload && payload.contactId, payload && payload.applicationId);
  });

  // Firmen (Review Punkt 13)
  ipcMain.handle("list-companies", async () => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    return listCompanies(dbHandle);
  });

  ipcMain.handle("create-company", async (_evt, payload) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    return createCompany(dbHandle, payload || {});
  });

  ipcMain.handle("update-company", async (_evt, payload) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    if (!payload || typeof payload.id === "undefined") throw new Error("Missing id");
    const { id, ...patch } = payload;
    return updateCompany(dbHandle, id, patch);
  });

  ipcMain.handle("delete-company", async (_evt, id) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    return deleteCompany(dbHandle, id);
  });

  ipcMain.handle("list-activities", async () => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    return await listActivities(dbHandle);
  });

  ipcMain.handle("create-activity", async (_evt, payload) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    const res = await createActivity(dbHandle, payload || {});
    return res;
  });

  ipcMain.handle("update-activity", async (_evt, payload) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    if (!payload || typeof payload.id === "undefined") throw new Error("Missing id");
    const { id, ...patch } = payload;
    const res = await updateActivity(dbHandle, id, patch);
    return res;
  });

  ipcMain.handle("delete-activity", async (_evt, id) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    const res = await deleteActivity(dbHandle, id);
    return res;
  });

  ipcMain.handle("get-application-delete-impact", async (_evt, id) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    const impact = await getApplicationDeleteImpact(dbHandle, id);
    if (!impact) return null;
    return { ...impact, message: describeApplicationDeleteImpact(impact) };
  });

  ipcMain.handle("delete-application", async (_evt, id) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    // Verschiebt die Bewerbung in den Papierkorb (F8); die Dokumente bleiben
    // bis zum endgültigen Löschen erhalten.
    const res = removeApplication(dbHandle, documentsDir, id);
    if (res.fileError) console.error("Dokumentordner konnte nicht gelöscht werden:", res.fileError);
    return res;
  });

  // Papierkorb (F8): Liste, Wiederherstellen, endgültig löschen, leeren.
  ipcMain.handle("list-trash", async () => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    return { retentionDays: TRASH_RETENTION_DAYS, items: listTrash(dbHandle) };
  });

  ipcMain.handle("restore-application", async (_evt, id) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    return restoreApplication(dbHandle, id);
  });

  ipcMain.handle("delete-trash-entry", async (_evt, id) => {
    if (!dbHandle || !documentsDir) throw new Error("Datenbank nicht initialisiert");
    const res = deleteFromTrash(dbHandle, documentsDir, id);
    if (res.fileError) console.error("Dokumentordner konnte nicht gelöscht werden:", res.fileError);
    return res;
  });

  ipcMain.handle("empty-trash", async () => {
    if (!dbHandle || !documentsDir) throw new Error("Datenbank nicht initialisiert");
    const res = clearTrash(dbHandle, documentsDir);
    if (res.fileError) console.error("Dokumentordner konnte nicht gelöscht werden:", res.fileError);
    return res;
  });

  ipcMain.handle("update-application", async (_evt, payload) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    if (!payload || typeof payload.id === 'undefined') throw new Error("Missing id");
    const { id, ...patch } = payload;
    const res = await updateApplication(dbHandle, id, patch);
    return res;
  });

  // Sammelaktionen der Liste (F9): { ids, change } in einer Transaktion.
  ipcMain.handle("bulk-update-applications", async (_evt, payload) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    if (!payload) throw new Error("Missing payload");
    return bulkUpdateApplications(dbHandle, payload.ids, payload.change);
  });

  // Datum eines Statushistorie-Eintrags korrigieren (F2).
  ipcMain.handle("update-status-history-entry", async (_evt, payload) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    if (!payload || typeof payload.id === 'undefined') throw new Error("Missing id");
    return await updateStatusHistoryEntry(dbHandle, payload.id, payload.index, payload.at);
  });

  // Verwendete Tags mit Anzahl (Review Punkt 11) für Filter und Vorschläge.
  ipcMain.handle("list-tags", async () => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    return listTags(dbHandle);
  });

  ipcMain.handle("get-application-full", async (_evt, id) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    const res = await getApplicationFull(dbHandle, id);
    if (res) res.documents = withFileStatus(dbHandle, documentsDir, res.documents);
    return res;
  });

  // Dokumente pro Bewerbung (Review Punkt 14). Der Renderer schickt nur IDs;
  // Quelldateien wählt der Nutzer im Dialog des Main-Prozesses, Zielpfade
  // entstehen in src/documentStore.js und werden dort geprüft.
  ipcMain.handle("get-document-kinds", async () => getDocumentKinds());

  ipcMain.handle("attach-documents", async (evt, payload) => {
    if (!dbHandle || !documentsDir) throw new Error("Datenbank nicht initialisiert");
    const applicationId = Number(payload && payload.applicationId);
    if (!getApplicationFull(dbHandle, applicationId)) throw new Error("Bewerbung nicht gefunden");
    const win = BrowserWindow.fromWebContents(evt.sender);
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: "Dokumente anhängen",
      defaultPath: app.getPath("documents"),
      properties: ["openFile", "multiSelections"],
      filters: [{ name: "Dokumente und Bilder", extensions: ALLOWED_EXTENSIONS.slice() }],
    });
    if (canceled || !filePaths || !filePaths.length) return { ok: false, reason: "canceled" };
    const res = attachDocuments(dbHandle, documentsDir, { applicationId, kind: payload && payload.kind }, filePaths);
    return { ok: res.added.length > 0, added: res.added, errors: res.errors };
  });

  ipcMain.handle("open-document", async (_evt, id) => {
    if (!dbHandle || !documentsDir) throw new Error("Datenbank nicht initialisiert");
    const full = documentFilePath(dbHandle, documentsDir, id);
    const error = await shell.openPath(full);
    if (error) throw new Error(`Die Datei konnte nicht geöffnet werden: ${error}`);
    return { ok: true };
  });

  ipcMain.handle("show-document-in-folder", async (_evt, id) => {
    if (!dbHandle || !documentsDir) throw new Error("Datenbank nicht initialisiert");
    shell.showItemInFolder(documentFilePath(dbHandle, documentsDir, id));
    return { ok: true };
  });

  ipcMain.handle("update-document", async (_evt, payload) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    if (!payload || typeof payload.id === "undefined") throw new Error("Missing id");
    return updateDocument(dbHandle, payload.id, { kind: payload.kind });
  });

  ipcMain.handle("delete-document", async (_evt, id) => {
    if (!dbHandle || !documentsDir) throw new Error("Datenbank nicht initialisiert");
    const res = removeDocument(dbHandle, documentsDir, id);
    if (res.fileError) console.error("Dokument konnte nicht gelöscht werden:", res.fileError);
    return res;
  });

  ipcMain.handle("get-settings", async () => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    return getSettings(dbHandle);
  });

  ipcMain.handle("update-settings", async (_evt, patch) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    const result = updateSettings(dbHandle, patch || {});
    if (patch && Object.prototype.hasOwnProperty.call(patch, "theme")) {
      // Fensterhintergrund, nativeTheme und Menühäkchen nachziehen (B2-5).
      const color = currentWindowBackground();
      for (const w of BrowserWindow.getAllWindows()) w.setBackgroundColor(color);
      installAppMenu();
    }
    return result;
  });

  // Kennzahlen fürs Dashboard (Review Punkt 10).
  ipcMain.handle("get-dashboard-stats", async () => {
    const applications = dbHandle ? listApplications(dbHandle) : [];
    // "sources": Auswertung nach Fundstelle und Art (Review F11)
    return { ...dashboardStatsView(computeDashboardStats(applications)), sources: computeSourceStats(applications) };
  });

  // Monatsziel fürs Dashboard: Fortschritt im laufenden Kalendermonat.
  ipcMain.handle("get-monthly-goal", async () => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    const progress = computeMonthlyGoal(listApplications(dbHandle), getSettings(dbHandle).monthly_goal);
    return { ...progress, text: monthlyGoalText(progress) };
  });

  // Vorschau für die Nachweis-Seite: dieselben Zeilen wie im Export.
  ipcMain.handle("get-proof-preview", async (_evt, period) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    const report = buildProofReport(listApplications(dbHandle), period, getSettings(dbHandle));
    // Gab es für genau diesen Zeitraum schon einen Nachweis? Dann zeigt die
    // Seite, was sich seither geändert hat.
    const previous = compareWithLastSubmission(
      listProofSubmissions(dbHandle),
      report.period,
      report.applications.map(a => a.id),
    );
    return { ...report, previous };
  });

  // Bisherige Nachweise (F3) und Monate, für die noch einer fehlt.
  ipcMain.handle("list-proof-submissions", async () => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    return listProofSubmissions(dbHandle).map(({ application_ids, entries, ...rest }) => rest);
  });

  ipcMain.handle("get-proof-status", async () => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    return proofMonthStatus(listApplications(dbHandle), listProofSubmissions(dbHandle));
  });

  ipcMain.handle("export-proof", async (evt, payload) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    const format = payload && payload.format;
    if (format !== "pdf" && format !== "csv") throw new Error("Unbekanntes Exportformat");
    const report = buildProofReport(listApplications(dbHandle), payload, getSettings(dbHandle));
    if (!report.rows.length) return { ok: false, reason: "empty" };
    const win = BrowserWindow.fromWebContents(evt.sender);
    const filters = format === "pdf"
      ? [{ name: "PDF-Dokument", extensions: ["pdf"] }]
      : [{ name: "CSV (Excel)", extensions: ["csv"] }];
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      title: "Nachweis speichern",
      defaultPath: path.join(app.getPath("documents"), proofFileName(report.period, format)),
      filters,
    });
    if (canceled || !filePath) return { ok: false, reason: "canceled" };
    if (format === "csv") {
      fs.writeFileSync(filePath, renderProofCsv(report), "utf8");
    } else {
      fs.writeFileSync(filePath, await renderPdf(renderProofHtml(report)));
    }
    // Export festhalten (F3). Scheitert das Speichern der Historie, ist die
    // Datei trotzdem geschrieben: der Export gilt als gelungen, die Seite
    // weist auf die fehlende Historie hin.
    let recorded = true;
    try {
      recordProofSubmission(dbHandle, { period: report.period, format, applications: report.applications });
    } catch (err) {
      recorded = false;
      console.error("Nachweis-Historie konnte nicht gespeichert werden:", err);
    }
    return { ok: true, path: filePath, count: report.rows.length, recorded };
  });


  // Block "Als Nächstes" im Dashboard.
  ipcMain.handle("get-reminders", async () => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    return { ...groupReminders(currentReminders()), upcomingDays: getSettings(dbHandle).upcoming_days };
  });

  // Erinnerung abhaken oder verschieben (Review 2, F1).
  ipcMain.handle("act-on-reminder", async (_evt, payload) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    const { applicationId, action } = payload || {};
    return applyReminderAction(dbHandle, applicationId, action);
  });

  // Termin (Aktivität mit Datum) als .ics-Datei speichern, z. B. für ein
  // Vorstellungsgespräch im Kalender.
  ipcMain.handle("export-activity-ics", async (evt, activityId) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    const id = Number(activityId);
    const activity = listActivities(dbHandle).find(a => a.id === id);
    if (!activity) throw new Error("Aktivität nicht gefunden");
    if (!activity.date) throw new Error("Die Aktivität hat kein Datum");
    const full = getApplicationFull(dbHandle, activity.application_id);
    const application = full ? full.application : null;
    const ics = buildIcs(activity, application, new Date(), getSettings(dbHandle).event_minutes);
    const win = BrowserWindow.fromWebContents(evt.sender);
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      title: "Termin als Kalenderdatei speichern",
      defaultPath: path.join(app.getPath("documents"), icsFileName(activity, application)),
      filters: [{ name: "Kalenderdatei", extensions: ["ics"] }],
    });
    if (canceled || !filePath) return { ok: false, reason: "canceled" };
    fs.writeFileSync(filePath, ics, "utf8");
    return { ok: true, path: filePath };
  });

  // Datensicherung (Review: Backup, Import und Export). Dateien wählt der
  // Nutzer im Dialog des Main-Prozesses; geprüfte Sicherungen und
  // CSV-Vorschauen bleiben hier und werden nur per Token bestätigt, der
  // Renderer schickt nie Pfade oder Daten zurück.
  const pending = { restore: null, csv: null };
  const newToken = () => crypto.randomBytes(16).toString("hex");
  const takePending = (kind, token) => {
    const entry = pending[kind];
    if (!entry || typeof token !== "string" || entry.token !== token) {
      throw new Error("Die Auswahl ist abgelaufen. Bitte die Datei erneut wählen.");
    }
    pending[kind] = null;
    return entry;
  };

  ipcMain.handle("export-backup", async (evt) => {
    if (!dbHandle || !documentsDir) throw new Error("Datenbank nicht initialisiert");
    const win = BrowserWindow.fromWebContents(evt.sender);
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      title: "Sicherung speichern",
      defaultPath: path.join(app.getPath("documents"), backupFileName()),
      filters: [{ name: "Sicherung (JSON)", extensions: ["json"] }],
    });
    if (canceled || !filePath) return { ok: false, reason: "canceled" };
    const res = writeBackupFile(filePath, createBackup(dbHandle, documentsDir));
    return { ok: true, ...res };
  });

  ipcMain.handle("choose-restore-file", async (evt) => {
    if (!dbHandle || !documentsDir) throw new Error("Datenbank nicht initialisiert");
    pending.restore = null;
    const win = BrowserWindow.fromWebContents(evt.sender);
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: "Sicherung wiederherstellen",
      defaultPath: app.getPath("documents"),
      properties: ["openFile"],
      // .daily-/.weekly-Dateien haben keine feste Endung: über "Alle Dateien".
      filters: [
        { name: "Sicherung oder Datenbankkopie", extensions: ["json", "bak1", "bak2", "bak3", "bak4", "bak5"] },
        { name: "Alle Dateien", extensions: ["*"] },
      ],
    });
    if (canceled || !filePaths || !filePaths.length) return { ok: false, reason: "canceled" };
    const parsed = readBackupFile(filePaths[0]);
    const token = newToken();
    pending.restore = { token, parsed };
    return { ok: true, token, fileName: path.basename(filePaths[0]), summary: parsed.summary };
  });

  ipcMain.handle("restore-backup", async (_evt, token) => {
    if (!dbHandle || !documentsDir) throw new Error("Datenbank nicht initialisiert");
    const { parsed } = takePending("restore", token);
    return { ok: true, ...restoreBackup(dbHandle, documentsDir, parsed) };
  });

  // Automatische Sicherung in einen eigenen Ordner (F4). Der Renderer schickt
  // nie einen Pfad: der Ordner wird im Dialog des Main-Prozesses gewählt.
  ipcMain.handle("get-auto-backup", async () => {
    return autoBackup.describeAutoBackup(autoBackup.loadConfig(app.getPath("userData")));
  });

  ipcMain.handle("update-auto-backup", async (_evt, patch) => {
    const userData = app.getPath("userData");
    const next = autoBackup.applySettingsPatch(autoBackup.loadConfig(userData), patch);
    if (next.enabled) autoBackup.checkFolder(next.folder);
    autoBackup.saveConfig(userData, next);
    return autoBackup.describeAutoBackup(next);
  });

  ipcMain.handle("choose-auto-backup-folder", async (evt) => {
    const userData = app.getPath("userData");
    const current = autoBackup.loadConfig(userData);
    const win = BrowserWindow.fromWebContents(evt.sender);
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: "Zielordner für automatische Sicherungen",
      defaultPath: current.folder || app.getPath("documents"),
      properties: ["openDirectory", "createDirectory"],
    });
    if (canceled || !filePaths || !filePaths.length) return { ok: false, reason: "canceled" };
    autoBackup.checkFolder(filePaths[0]);
    autoBackupErrorNotified = false;
    autoBackup.saveConfig(userData, { ...current, folder: path.resolve(filePaths[0]), lastError: null });
    return { ok: true, ...autoBackup.describeAutoBackup(autoBackup.loadConfig(userData)) };
  });

  ipcMain.handle("run-auto-backup", async () => {
    if (!dbHandle || !documentsDir) throw new Error("Datenbank nicht initialisiert");
    const userData = app.getPath("userData");
    const config = autoBackup.loadConfig(userData);
    if (!config.folder) throw new Error("Bitte zuerst einen Zielordner wählen.");
    const res = autoBackup.performAutoBackup({ db: dbHandle, documentsDir, userDataDir: userData, config });
    return { ok: res.ok, error: res.error || null, ...autoBackup.describeAutoBackup(res.config) };
  });

  // Autostart und Tray (F10)
  // Automatische Updates (F14)
  ipcMain.handle("get-update-state", async () => updateManager.getState());
  ipcMain.handle("check-for-updates", async () => updateManager.check({ manual: true }));
  ipcMain.handle("install-update", async () => ({ ok: updateManager.install() }));

  ipcMain.handle("get-device-settings", async () => {
    return deviceSettings.describeDeviceSettings(loadDeviceSettings());
  });

  ipcMain.handle("is-window-visible", async (evt) => {
    const win = BrowserWindow.fromWebContents(evt.sender);
    return Boolean(win && !win.isDestroyed() && win.isVisible());
  });

  ipcMain.handle("update-device-settings", async (_evt, patch) => {
    const userData = app.getPath("userData");
    const next = deviceSettings.applySettingsPatch(loadDeviceSettings(), patch);
    // Erst den Autostart-Eintrag setzen; schlägt das fehl, bleibt die Datei unverändert.
    if (Object.prototype.hasOwnProperty.call(patch, "autostart")) applyLoginItem(next.autostart);
    deviceSettings.saveConfig(userData, next);
    if (next.closeToTray) ensureTray();
    removeTrayIfUnneeded();
    // Update-Schalter eben eingeschaltet: gleich prüfen, nicht erst beim nächsten Start.
    if (patch.autoUpdate === true && updateManager) updateManager.check();
    return deviceSettings.describeDeviceSettings(next);
  });

  ipcMain.handle("cancel-pending-import", async () => {
    pending.restore = null;
    pending.csv = null;
    return { ok: true };
  });

  ipcMain.handle("choose-import-csv", async (evt) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    pending.csv = null;
    const win = BrowserWindow.fromWebContents(evt.sender);
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: "Bewerbungen aus CSV importieren",
      defaultPath: app.getPath("documents"),
      properties: ["openFile"],
      filters: [{ name: "CSV (Excel)", extensions: ["csv", "txt"] }],
    });
    if (canceled || !filePaths || !filePaths.length) return { ok: false, reason: "canceled" };
    const stat = fs.statSync(filePaths[0]);
    if (stat.size > MAX_CSV_BYTES) throw new Error("Die CSV-Datei ist zu groß.");
    const text = decodeCsvBuffer(fs.readFileSync(filePaths[0]));
    const preview = buildImportPreview(text, dbHandle);
    const token = newToken();
    pending.csv = { token, text };
    return {
      ok: true,
      token,
      fileName: path.basename(filePaths[0]),
      columns: preview.columns,
      counts: preview.counts,
      rows: preview.rows.map(r => ({
        line: r.line,
        company: r.input.company || "",
        role: r.input.role || "",
        applied_at: r.input.applied_at || null,
        status: r.input.status,
        errors: r.errors,
        warnings: r.warnings,
        duplicate: r.duplicate,
      })),
    };
  });

  ipcMain.handle("import-csv", async (_evt, token) => {
    if (!dbHandle) throw new Error("Datenbank nicht initialisiert");
    const { text } = takePending("csv", token);
    // Neu prüfen: Seit der Vorschau kann sich die Datenbank geändert haben.
    const res = importApplications(dbHandle, buildImportPreview(text, dbHandle));
    return { ok: true, imported: res.imported };
  });

  // Windows zeigt Benachrichtigungen nur mit gesetzter AppUserModelId an.
  if (process.platform === "win32") {
    app.setAppUserModelId(isDev ? process.execPath : APP_ID);
  }

  installAppMenu();

  // Start im Hintergrund (Autostart mit --hidden): Fenster bleibt versteckt,
  // das Tray-Symbol ist der Weg zurück.
  const startupSettings = loadDeviceSettings();
  const hiddenStart = deviceSettings.startedHidden(process.argv, startupSettings);
  if (startupSettings.autostart) {
    // Pfad der Programmdatei nachziehen (z. B. nach Update in einen neuen Ordner).
    try { applyLoginItem(true); } catch (err) { console.error("Autostart:", err && err.message ? err.message : err); }
  }
  if (deviceSettings.needsTray(startupSettings, hiddenStart)) ensureTray();

  const mainWindow = createWindow({ hidden: hiddenStart });
  mainWindowRef = mainWindow;
  mainWindow.on("closed", () => { if (mainWindowRef === mainWindow) mainWindowRef = null; });
  // Meldet der Oberfläche, wenn das Fenster sichtbar wird (Willkommens-Dialog nach Start im Hintergrund).
  mainWindow.on("show", () => {
    if (!mainWindow.isDestroyed() && !mainWindow.webContents.isDestroyed()) mainWindow.webContents.send("window-shown");
  });
  notifyDatabaseRecovery(mainWindow);

  // Updates (F14): im Hintergrund prüfen und laden, nie im Entwicklungslauf.
  // electron-updater wird erst hier geladen, damit Dev und Tests ihn nicht brauchen.
  updateManager = createUpdateManager({
    getUpdater: () => require("electron-updater").autoUpdater,
    currentVersion: app.getVersion(),
    isPackaged: app.isPackaged,
    installed: installedWithInstaller(),
    isEnabled: () => loadDeviceSettings().autoUpdate,
    // Beim Neustart zum Installieren darf "Schließen minimiert in den Tray" nicht greifen.
    beforeInstall: () => { isQuitting = true; },
    log: (msg) => console.error(msg),
  });
  updateManager.onChange((state) => {
    if (!mainWindow.isDestroyed() && !mainWindow.webContents.isDestroyed()) mainWindow.webContents.send("update-state", state);
  });
  mainWindow.webContents.once("did-finish-load", () => updateManager.start());

  // Erinnerungen nach dem Laden des Fensters und danach stündlich. Der Timer
  // hält die App nicht am Leben (unref).
  mainWindow.webContents.once("did-finish-load", () => notifyReminders(mainWindow));
  mainWindow.webContents.once("did-finish-load", () => runAutoBackupIfDue(mainWindow));
  const autoBackupTimer = setInterval(() => runAutoBackupIfDue(mainWindow), AUTO_BACKUP_CHECK_MS);
  if (typeof autoBackupTimer.unref === "function") autoBackupTimer.unref();
  const reminderTimer = setInterval(() => notifyReminders(mainWindow), REMINDER_CHECK_MS);
  if (typeof reminderTimer.unref === "function") reminderTimer.unref();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) mainWindowRef = createWindow();
    else showMainWindow();
  });
});

app.on("before-quit", () => { isQuitting = true; });

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

module.exports = { createWindow };

// Rendert HTML in einem unsichtbaren Fenster ohne Preload und ohne JavaScript
// und druckt es als A4-PDF im Querformat.
async function renderPdf(html) {
  const win = new BrowserWindow({
    show: false,
    width: 1123,
    height: 794,
    backgroundColor: "#ffffff",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      javascript: false,
    },
  });
  try {
    await win.loadURL("data:text/html;charset=UTF-8," + encodeURIComponent(html));
    return await win.webContents.printToPDF({
      landscape: true,
      pageSize: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: true,
      headerTemplate: "<span></span>",
      footerTemplate: PDF_FOOTER_TEMPLATE,
    });
  } finally {
    win.destroy();
  }
}
