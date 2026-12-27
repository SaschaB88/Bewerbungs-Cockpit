"use strict";

// Atomares Schreiben von Dateien.

const fs = require("node:fs");

/**
 * @param {string} from
 * @param {string} to
 */
function renameWithRetry(from, to) {
  // Unter Windows kann ein Virenscanner die Zieldatei kurz sperren (EPERM/EBUSY).
  let lastErr;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      fs.renameSync(from, to);
      return;
    } catch (err) {
      lastErr = err;
      const code = /** @type {NodeJS.ErrnoException} */ (err).code ?? "";
      if (!["EPERM", "EBUSY", "EACCES"].includes(code)) break;
      const until = Date.now() + 20 * (attempt + 1);
      while (Date.now() < until) {
        /* kurz warten */
      }
    }
  }
  throw lastErr;
}

// Schreibt atomar: erst in eine temporäre Datei neben dem Ziel, dann per rename
// darüber. Ein Abbruch mitten im Schreiben hinterlässt so nie eine halbe Datei.
//   sync:   vor dem Umbenennen auf den Datenträger schreiben (fsync)
//   verify: die temporäre Datei zurücklesen und vergleichen (payload: Buffer);
//           der Wert ist die Fehlermeldung bei einer Abweichung
//   retry:  das Umbenennen bei kurz gesperrter Zieldatei wiederholen
/**
 * @param {string} filePath
 * @param {string | Buffer} payload
 * @param {{ sync?: boolean, verify?: string | null, retry?: boolean }} [options]
 */
function writeFileAtomic(filePath, payload, { sync = false, verify = null, retry = false } = {}) {
  const tmpPath = `${filePath}.tmp-${process.pid}-${Date.now()}`;
  let fd;
  try {
    if (sync) {
      fd = fs.openSync(tmpPath, "w");
      fs.writeFileSync(fd, payload, "utf8");
      fs.fsyncSync(fd);
      fs.closeSync(fd);
      fd = undefined;
    } else {
      fs.writeFileSync(tmpPath, payload, "utf8");
    }
    if (verify && !fs.readFileSync(tmpPath).equals(/** @type {Buffer} */ (payload))) throw new Error(verify);
    if (retry) renameWithRetry(tmpPath, filePath);
    else fs.renameSync(tmpPath, filePath);
  } catch (err) {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        /* ignore */
      }
    }
    try {
      fs.rmSync(tmpPath, { force: true });
    } catch {
      /* ignore */
    }
    throw err;
  }
}

// Wie writeFileAtomic für große Dateien: fill schreibt stückweise in die
// temporäre Datei, check prüft sie vor dem Umbenennen.
/**
 * @param {string} filePath
 * @param {(fd: number) => void} fill
 * @param {(tmpPath: string) => void} check
 */
function writeFileAtomicStreamed(filePath, fill, check) {
  const tmpPath = `${filePath}.tmp-${process.pid}-${Date.now()}`;
  try {
    const fd = fs.openSync(tmpPath, "w");
    try {
      fill(fd);
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    check(tmpPath);
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    try {
      fs.rmSync(tmpPath, { force: true });
    } catch {
      /* ignore */
    }
    throw err;
  }
}

module.exports = { renameWithRetry, writeFileAtomic, writeFileAtomicStreamed };
