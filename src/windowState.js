"use strict";

// Fenstergröße und -position (Review B2-3). Gilt nur für diesen Rechner und
// steht in device-settings.json unter "window", also nicht in Sicherungen.
//
// Rein (kein Electron), damit testbar: Bildschirme und Fenster werden übergeben.

// 900 px passen auch auf 1366×768 bei 125 % Skalierung (effektiv ca. 1093×580
// ohne Taskleiste).
const MIN_SIZE = Object.freeze({ width: 900, height: 540 });
const DEFAULT_SIZE = Object.freeze({ width: 1280, height: 860 });
// So viel vom Fenster muss auf einem Bildschirm liegen, damit die gespeicherte
// Position noch gilt; sonst wäre es z. B. nach Abstecken eines Monitors weg.
const MIN_VISIBLE = Object.freeze({ width: 100, height: 40 });
const SAVE_DELAY_MS = 500;

// Gespeicherten Wert prüfen; Unbrauchbares ergibt null (Standardgröße).
function normalizeWindowState(raw) {
  if (!raw || typeof raw !== "object") return null;
  const { x, y, width, height, maximized } = raw;
  if (![width, height].every(n => Number.isFinite(n) && n > 0)) return null;
  const state = { width: Math.round(width), height: Math.round(height), maximized: maximized === true };
  if (Number.isFinite(x) && Number.isFinite(y)) {
    state.x = Math.round(x);
    state.y = Math.round(y);
  }
  return state;
}

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const overlap = (aStart, aLength, bStart, bLength) => Math.max(0, Math.min(aStart + aLength, bStart + bLength) - Math.max(aStart, bStart));

// Bildschirm, auf dem das gespeicherte Fenster am weitesten sichtbar ist.
function displayFor(state, workAreas) {
  if (!state || state.x === undefined) return null;
  let best = null;
  let bestSize = 0;
  for (const area of workAreas) {
    const width = overlap(state.x, state.width, area.x, area.width);
    const height = overlap(state.y, state.height, area.y, area.height);
    if (width >= MIN_VISIBLE.width && height >= MIN_VISIBLE.height && width * height > bestSize) {
      best = area;
      bestSize = width * height;
    }
  }
  return best;
}

// Optionen für new BrowserWindow: auf den sichtbaren Bereich begrenzt.
// workAreas[0] ist der Hauptbildschirm.
function windowGeometry(saved, workAreas) {
  const state = normalizeWindowState(saved);
  const found = displayFor(state, workAreas);
  const area = found || workAreas[0];
  // Kleiner als die Mindestgröße darf nur ein Bildschirm das Fenster machen.
  const minWidth = area ? Math.min(MIN_SIZE.width, area.width) : MIN_SIZE.width;
  const minHeight = area ? Math.min(MIN_SIZE.height, area.height) : MIN_SIZE.height;
  const wanted = state || DEFAULT_SIZE;
  const width = clamp(wanted.width, minWidth, area ? area.width : Infinity);
  const height = clamp(wanted.height, minHeight, area ? area.height : Infinity);
  const geometry = { width, height, minWidth, minHeight };
  if (!found) return { ...geometry, center: true };
  return { ...geometry, x: clamp(state.x, area.x, area.x + area.width - width), y: clamp(state.y, area.y, area.y + area.height - height) };
}

// Maximiert wiederherstellen und jede Änderung speichern. maximize() zeigt ein
// Fenster an, deshalb bei verstecktem Start erst beim ersten Anzeigen.
function trackWindowState(win, { saved, hidden, save, delay = SAVE_DELAY_MS }) {
  let maximized = Boolean(normalizeWindowState(saved)?.maximized);
  let timer = null;

  if (maximized) {
    if (hidden) win.once("show", () => win.maximize());
    else win.maximize();
  }

  const flush = () => {
    clearTimeout(timer);
    if (win.isDestroyed()) return;
    // Die normale Größe auch dann, wenn das Fenster maximiert oder minimiert ist.
    save({ ...win.getNormalBounds(), maximized });
  };
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(flush, delay);
  };

  win.on("resize", schedule);
  win.on("move", schedule);
  win.on("maximize", () => {
    maximized = true;
    schedule();
  });
  win.on("unmaximize", () => {
    maximized = false;
    schedule();
  });
  win.on("close", flush);
  win.on("query-session-end", flush);
  win.on("closed", () => clearTimeout(timer));
}

module.exports = { MIN_SIZE, DEFAULT_SIZE, normalizeWindowState, windowGeometry, trackWindowState };
