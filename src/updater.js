"use strict";

// Automatische Updates (Review 2, F14).
//
// Dünne Zustandsmaschine um electron-updater. Der Updater selbst wird von
// außen übergeben (getUpdater), damit die Logik ohne Electron und ohne Netz
// testbar bleibt. Es wird nur geprüft und geladen, nie etwas in userData
// angefasst: electron-updater legt seine Downloads in einem eigenen Ordner
// neben dem Programm ab, die Bewerbungsdaten bleiben unberührt.
//
// Ablauf: beim Start (und danach alle paar Stunden, falls die App im Tray
// weiterläuft) im Hintergrund prüfen und laden. Ist ein Update bereit, meldet
// die Oberfläche es mit "Jetzt neu starten"; ohne Klick wird es beim
// Beenden der App installiert (autoInstallOnAppQuit).
//
// Zustand (status):
//   unsupported  Entwicklungslauf, ZIP-Version (nicht installiert) oder fremdes System
//   idle         noch nicht geprüft
//   checking     Prüfung läuft
//   uptodate     aktuell
//   downloading  neue Version wird geladen (percent)
//   ready        Update geladen, wartet auf Neustart
//   error        Prüfung fehlgeschlagen (nur nach manueller Prüfung sichtbar)

const EventEmitter = require("node:events");

const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

// Grund, warum Updates nicht möglich sind (für die Oberfläche).
const UNSUPPORTED = Object.freeze({
  DEV: "dev",
  PLATFORM: "platform",
  NOT_INSTALLED: "not-installed",
});

function unsupportedReason({ isPackaged, platform, installed }) {
  if (!isPackaged) return UNSUPPORTED.DEV;
  if (platform !== "win32") return UNSUPPORTED.PLATFORM;
  if (!installed) return UNSUPPORTED.NOT_INSTALLED;
  return null;
}

function errorText(err) {
  const msg = err && err.message ? String(err.message) : String(err || "");
  // Die erste Zeile genügt; electron-updater hängt gern ganze Header an.
  return msg.split("\n")[0].slice(0, 300);
}

// options:
//   getUpdater()      liefert den electron-updater-autoUpdater (lazy, nur wenn nötig)
//   currentVersion    Version der laufenden App
//   isPackaged, platform, installed   siehe unsupportedReason
//   isEnabled()       Schalter "Beim Start nach Updates suchen" (device-settings)
//   beforeInstall()   Hook direkt vor quitAndInstall (z. B. Tray-Schließen umgehen)
//   log(msg)          Diagnose
function createUpdateManager(options) {
  const {
    getUpdater,
    currentVersion,
    isPackaged = false,
    platform = process.platform,
    installed = false,
    isEnabled = () => true,
    beforeInstall = () => {},
    log = () => {},
  } = options;

  const emitter = new EventEmitter();
  const unsupported = unsupportedReason({ isPackaged, platform, installed });
  let updater = null;
  let manualCheck = false;
  let timer = null;
  let state = {
    status: unsupported ? "unsupported" : "idle",
    reason: unsupported,
    currentVersion,
    version: null,
    percent: 0,
    error: null,
  };

  function setState(patch) {
    state = { ...state, ...patch };
    emitter.emit("change", { ...state });
  }

  function onError(err) {
    log(`Update-Fehler: ${errorText(err)}`);
    // Offline oder GitHub nicht erreichbar ist kein Grund zur Unruhe: nur nach
    // einer manuellen Prüfung anzeigen, sonst still zurück auf "idle".
    if (manualCheck) setState({ status: "error", error: errorText(err), percent: 0 });
    else setState({ status: "idle", error: null, percent: 0 });
    manualCheck = false;
  }

  function attach() {
    if (updater) return updater;
    updater = getUpdater();
    // Geladen wird nur mit Zustimmung (Schalter oder Klick auf "Jetzt prüfen");
    // ein geladenes Update darf beim Beenden installiert werden.
    updater.autoDownload = true;
    updater.autoInstallOnAppQuit = true;
    updater.allowPrerelease = false;
    updater.allowDowngrade = false;
    updater.on("checking-for-update", () => setState({ status: "checking", error: null }));
    updater.on("update-available", info => setState({ status: "downloading", version: info && info.version ? String(info.version) : null, percent: 0 }));
    updater.on("update-not-available", () => {
      setState({ status: "uptodate", version: null, percent: 0, error: null });
      manualCheck = false;
    });
    updater.on("download-progress", p => setState({ status: "downloading", percent: Math.max(0, Math.min(100, Math.round(Number(p && p.percent) || 0))) }));
    updater.on("update-downloaded", info => {
      setState({ status: "ready", version: info && info.version ? String(info.version) : state.version, percent: 100, error: null });
      manualCheck = false;
    });
    updater.on("error", onError);
    return updater;
  }

  // manual: Klick auf "Jetzt prüfen". Läuft auch bei ausgeschaltetem Schalter
  // und meldet Fehler sichtbar.
  async function check({ manual = false } = {}) {
    if (unsupported) return state;
    if (!manual && !isEnabled()) return state;
    if (state.status === "checking" || state.status === "downloading" || state.status === "ready") return state;
    manualCheck = Boolean(manual);
    try {
      attach();
      setState({ status: "checking", error: null });
      await updater.checkForUpdates();
    } catch (err) {
      // checkForUpdates meldet denselben Fehler meist auch über das error-Ereignis;
      // doppelt behandeln schadet nicht, solange der Zustand nicht "ready" ist.
      if (state.status === "checking" || state.status === "downloading") onError(err);
    }
    return state;
  }

  // Beim Start prüfen, danach in festen Abständen (App im Tray läuft tagelang).
  function start(intervalMs = CHECK_INTERVAL_MS) {
    if (unsupported) return;
    check({ manual: false });
    if (timer) clearInterval(timer);
    timer = setInterval(() => {
      check({ manual: false });
    }, intervalMs);
    if (typeof timer.unref === "function") timer.unref();
  }

  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
  }

  // Neustart und installieren. Nur sinnvoll im Zustand "ready".
  function install() {
    if (state.status !== "ready" || !updater) return false;
    beforeInstall();
    // isSilent = true: kein Installer-Fenster; isForceRunAfter = true: App startet danach wieder.
    updater.quitAndInstall(true, true);
    return true;
  }

  return {
    getState: () => ({ ...state }),
    onChange: fn => {
      emitter.on("change", fn);
      return () => emitter.off("change", fn);
    },
    check,
    start,
    stop,
    install,
  };
}

module.exports = { CHECK_INTERVAL_MS, UNSUPPORTED, unsupportedReason, errorText, createUpdateManager };
