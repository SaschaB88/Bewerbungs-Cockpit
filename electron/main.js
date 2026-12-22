"use strict";

// Main process for Electron. This file is used when running via Electron.
// It won't run in our tests or fallback path.

const { app, BrowserWindow, ipcMain, dialog, shell, Notification, Tray, Menu, nativeImage, nativeTheme } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { dashboardData, renderDashboard, PRODUCT_NAME } = require("../src/dashboard");
const { buildMenuTemplate } = require("../src/appMenu");
const { registerIpcHandlers } = require("./ipc");
const { createSenderCheck } = require("./ipc/handle");
const { windowBackgroundColor, explicitThemePreference, DEFAULT_THEME } = require("../src/theme.mjs");
const { safeExternalUrl, safeContactLink } = require("../src/htmlSafety");
const { openDatabase, getStats, seedSampleData, listApplications, listActivities, getSettings } = require("../src/domain");
const { documentsRoot } = require("../src/documentStore");
const { purgeTrash } = require("../src/documentService");
const { collectReminders, dueForNotification, notificationContent } = require("../src/reminders");
const { recoveryMessage } = require("../src/recoveryMessage");
const autoBackup = require("../src/autoBackup");
const deviceSettings = require("../src/deviceSettings");
const { buildTrayIconPng } = require("../src/trayIcon");
const { APP_ID } = require("../src/appId");
const { licensesFilePath } = require("../src/licenseFiles");
const { createUpdateManager } = require("../src/updater");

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
let autoBackupWarningNotified = false;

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
// Die gebaute Oberfläche (npm run build:renderer).
const DIST_INDEX = path.resolve(__dirname, "../dist/index.html");

function loadTrayImage() {
  const image = nativeImage.createFromPath(path.join(ICON_DIR, "tray.png"));
  return image.isEmpty() ? nativeImage.createFromBuffer(buildTrayIconPng()) : image;
}

function ensureTray() {
  if (tray && !tray.isDestroyed()) return;
  try {
    tray = new Tray(loadTrayImage());
    tray.setToolTip(PRODUCT_NAME);
    tray.setContextMenu(
      Menu.buildFromTemplate([{ label: `${PRODUCT_NAME} öffnen`, click: showMainWindow }, { type: "separator" }, { label: "Beenden", click: quitApp }]),
    );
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
    // Pro Sitzung nur einmal melden; die Einstellungen zeigen Fehler und Warnung dauerhaft.
    const notify = (title, body) => {
      const n = new Notification({ title: `${PRODUCT_NAME}: ${title}`, body });
      n.on("click", () => {
        if (win && !win.isDestroyed()) {
          if (win.isMinimized()) win.restore();
          win.show();
          win.focus();
        }
      });
      n.show();
    };
    if (res.ok) {
      autoBackupErrorNotified = false;
      if (!res.warning) {
        autoBackupWarningNotified = false;
      } else if (!autoBackupWarningNotified && Notification.isSupported()) {
        autoBackupWarningNotified = true;
        notify("Automatische Sicherung unvollständig", res.warning);
      }
    } else if (!autoBackupErrorNotified && Notification.isSupported()) {
      autoBackupErrorNotified = true;
      notify("Automatische Sicherung fehlgeschlagen", res.error);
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
  Menu.setApplicationMenu(
    Menu.buildFromTemplate(
      buildMenuTemplate({
        isDev,
        theme: currentThemePreference() || DEFAULT_THEME,
        handlers: {
          send: action => {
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
            dialog
              .showMessageBox(mainWindowRef && !mainWindowRef.isDestroyed() ? mainWindowRef : undefined, {
                type: "info",
                title: `Über ${PRODUCT_NAME}`,
                message: PRODUCT_NAME,
                detail: `Version ${app.getVersion()}\n\nBewerbungen lokal verwalten und Nachweise für das Amt erstellen. Alle Daten bleiben auf diesem Gerät.\n\n© 2026 Sascha Bermel\n© 2026 SaschaB88\n\nLizenz: GPL-3.0`,
                buttons: ["OK", "Lizenzen anzeigen"],
                defaultId: 0,
                cancelId: 0,
              })
              .then(({ response }) => {
                if (response === 1) return openLicenses();
              })
              .catch(() => {});
          },
        },
      }),
    ),
  );
}

// Öffnet die Datei mit den Lizenzen der enthaltenen Open-Source-Pakete.
async function openLicenses() {
  const file = licensesFilePath({ isPackaged: app.isPackaged, execPath: process.execPath, appRoot: path.join(__dirname, "..") });
  const error = fs.existsSync(file) ? await shell.openPath(file) : "Datei nicht gefunden";
  if (!error) return;
  console.error("Lizenzdatei konnte nicht geöffnet werden:", error);
  dialog
    .showMessageBox(mainWindowRef && !mainWindowRef.isDestroyed() ? mainWindowRef : undefined, {
      type: "warning",
      title: "Lizenzen",
      message: "Die Lizenzdatei wurde nicht gefunden.",
      detail: `Erwartet wird: ${file}\n\nIm Entwicklungslauf wird sie mit „npm run licenses“ erzeugt.`,
      buttons: ["OK"],
    })
    .catch(() => {});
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
  win.on("close", event => {
    if (!deviceSettings.shouldHideOnClose(loadDeviceSettings(), isQuitting)) return;
    event.preventDefault();
    ensureTray();
    win.hide();
  });
  win.on("query-session-end", () => {
    isQuitting = true;
  });

  // If React build exists, load it; otherwise use fallback HTML
  try {
    fs.accessSync(DIST_INDEX);
    win.loadFile(DIST_INDEX);
  } catch {
    let stats = null;
    try {
      stats = dbHandle ? getStats(dbHandle) : null;
    } catch {}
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
  const options = {
    type: "warning",
    title: PRODUCT_NAME,
    message: "Probleme beim Laden der Bewerbungsdaten",
    detail: recoveryMessage(recovery),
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
    dbHandle.onBackupError = message => {
      dialog
        .showMessageBox({
          type: "warning",
          title: PRODUCT_NAME,
          message: "Die automatische Sicherungskopie konnte nicht angelegt werden",
          detail: `Deine Änderungen werden trotzdem gespeichert.\n\n${message}`,
          buttons: ["OK"],
        })
        .catch(() => {});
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
        " ein Backup (apptracker.json.bak1).",
    );
    app.quit();
    return;
  }

  registerIpcHandlers({
    ipcMain,
    // Nur die eigene, gebaute Oberfläche darf den Main-Prozess aufrufen.
    isTrustedSender: createSenderCheck(DIST_INDEX),
    getDb: () => dbHandle,
    getDocumentsDir: () => documentsDir,
    currentReminders,
    // Fensterhintergrund, nativeTheme und Menühäkchen nachziehen (B2-5).
    onThemeChanged: () => {
      const color = currentWindowBackground();
      for (const w of BrowserWindow.getAllWindows()) w.setBackgroundColor(color);
      installAppMenu();
    },
    onAutoBackupFolderChosen: () => {
      autoBackupErrorNotified = false;
    },
    loadDeviceSettings,
    applyLoginItem,
    ensureTray,
    removeTrayIfUnneeded,
    getUpdateManager: () => updateManager,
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
    try {
      applyLoginItem(true);
    } catch (err) {
      console.error("Autostart:", err && err.message ? err.message : err);
    }
  }
  if (deviceSettings.needsTray(startupSettings, hiddenStart)) ensureTray();

  const mainWindow = createWindow({ hidden: hiddenStart });
  mainWindowRef = mainWindow;
  mainWindow.on("closed", () => {
    if (mainWindowRef === mainWindow) mainWindowRef = null;
  });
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
    beforeInstall: () => {
      isQuitting = true;
    },
    log: msg => console.error(msg),
  });
  updateManager.onChange(state => {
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

app.on("before-quit", () => {
  isQuitting = true;
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

module.exports = { createWindow };
