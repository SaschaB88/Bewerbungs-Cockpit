"use strict";

// Kleines ZIP (ohne ZIP64) für die Sicherung. Geschrieben und gelesen wird
// immer nur ein Eintrag auf einmal, damit der Speicherbedarf nicht mit der
// Größe der Datei wächst. Gelesen werden auch komprimierte Einträge, falls eine
// Sicherung mit einem anderen Programm neu gepackt wurde.

const fs = require("node:fs");
const zlib = require("node:zlib");

const LOCAL_SIGNATURE = 0x04034b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const END_SIGNATURE = 0x06054b50;
const LOCAL_SIZE = 30;
const CENTRAL_SIZE = 46;
const END_SIZE = 22;
const UTF8_FLAG = 0x0800;
const STORE = 0;
const DEFLATE = 8;
// Grenzen ohne ZIP64.
const MAX_ZIP_BYTES = 0xffffffff;
const MAX_ENTRIES = 0xffff - 1;

const TOO_BIG = "Die Sicherung wäre größer als 4 GB. Bitte große Dokumente entfernen.";
const DAMAGED = "Die Datei ist beschädigt und kann nicht gelesen werden.";

/** @param {Date} date */
function dosDateTime(date) {
  const year = Math.min(2107, Math.max(1980, date.getFullYear()));
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

/**
 * @param {number} fd
 * @param {Buffer} buffer
 */
function writeAll(fd, buffer) {
  let done = 0;
  while (done < buffer.length) done += fs.writeSync(fd, buffer, done, buffer.length - done);
}

/**
 * Schreibt Einträge nacheinander in die offene Datei fd; finish() hängt das
 * Inhaltsverzeichnis an.
 * @param {number} fd
 * @param {Date} [now]
 */
function zipWriter(fd, now = new Date()) {
  const stamp = dosDateTime(now);
  /** @type {Buffer[]} */
  const central = [];
  let offset = 0;

  /** @param {Buffer} buffer */
  const append = buffer => {
    if (offset + buffer.length > MAX_ZIP_BYTES) throw new Error(TOO_BIG);
    writeAll(fd, buffer);
    offset += buffer.length;
  };

  return {
    /**
     * @param {string} name
     * @param {Buffer} content
     * @param {{ compress?: boolean }} [options]
     */
    add(name, content, { compress = false } = {}) {
      if (central.length >= MAX_ENTRIES) throw new Error("Die Sicherung hat zu viele Dateien.");
      const nameBytes = Buffer.from(name, "utf8");
      const data = compress ? zlib.deflateRawSync(content) : content;
      // Die Felder ab "Version" sind in beiden Köpfen gleich aufgebaut.
      const common = Buffer.alloc(26);
      common.writeUInt16LE(20, 0);
      common.writeUInt16LE(UTF8_FLAG, 2);
      common.writeUInt16LE(compress ? DEFLATE : STORE, 4);
      common.writeUInt16LE(stamp.time, 6);
      common.writeUInt16LE(stamp.date, 8);
      common.writeUInt32LE(zlib.crc32(content), 10);
      common.writeUInt32LE(data.length, 14);
      common.writeUInt32LE(content.length, 18);
      common.writeUInt16LE(nameBytes.length, 22);

      const entry = Buffer.alloc(CENTRAL_SIZE);
      entry.writeUInt32LE(CENTRAL_SIGNATURE, 0);
      entry.writeUInt16LE(20, 4);
      common.copy(entry, 6);
      entry.writeUInt32LE(offset, 42);
      central.push(Buffer.concat([entry, nameBytes]));

      const local = Buffer.alloc(4);
      local.writeUInt32LE(LOCAL_SIGNATURE, 0);
      append(Buffer.concat([local, common, nameBytes]));
      append(data);
    },
    finish() {
      const start = offset;
      const directory = Buffer.concat(central);
      append(directory);
      const end = Buffer.alloc(END_SIZE);
      end.writeUInt32LE(END_SIGNATURE, 0);
      end.writeUInt16LE(central.length, 8);
      end.writeUInt16LE(central.length, 10);
      end.writeUInt32LE(directory.length, 12);
      end.writeUInt32LE(start, 16);
      append(end);
    },
  };
}

/**
 * @param {number} fd
 * @param {number} position
 * @param {number} length
 */
function readAt(fd, position, length) {
  const buffer = Buffer.alloc(length);
  let done = 0;
  while (done < length) {
    const count = fs.readSync(fd, buffer, done, length - done, position + done);
    if (!count) throw new Error(DAMAGED);
    done += count;
  }
  return buffer;
}

/**
 * @template T
 * @param {string} filePath
 * @param {(fd: number) => T} fn
 */
function withFile(filePath, fn) {
  const fd = fs.openSync(filePath, "r");
  try {
    return fn(fd);
  } finally {
    fs.closeSync(fd);
  }
}

/** @param {string} filePath */
function isZipFile(filePath) {
  const head = Buffer.alloc(4);
  return withFile(filePath, fd => fs.readSync(fd, head, 0, 4, 0) === 4 && head.readUInt32LE(0) === LOCAL_SIGNATURE);
}

/** @param {number} fd */
function readDirectory(fd) {
  const size = fs.fstatSync(fd).size;
  if (size < END_SIZE) throw new Error(DAMAGED);
  // Das Ende kann hinter einem Kommentar (höchstens 64 KB) liegen.
  const tail = readAt(fd, Math.max(0, size - END_SIZE - 0xffff), Math.min(size, END_SIZE + 0xffff));
  let at = tail.length - END_SIZE;
  while (at >= 0 && tail.readUInt32LE(at) !== END_SIGNATURE) at--;
  if (at < 0) throw new Error(DAMAGED);
  const count = tail.readUInt16LE(at + 10);
  const directory = readAt(fd, tail.readUInt32LE(at + 16), tail.readUInt32LE(at + 12));
  const entries = new Map();
  let pos = 0;
  for (let i = 0; i < count; i++) {
    if (pos + CENTRAL_SIZE > directory.length || directory.readUInt32LE(pos) !== CENTRAL_SIGNATURE) throw new Error(DAMAGED);
    const nameLength = directory.readUInt16LE(pos + 28);
    const name = directory.toString("utf8", pos + CENTRAL_SIZE, pos + CENTRAL_SIZE + nameLength);
    entries.set(name, {
      method: directory.readUInt16LE(pos + 10),
      crc: directory.readUInt32LE(pos + 16),
      compressedSize: directory.readUInt32LE(pos + 20),
      size: directory.readUInt32LE(pos + 24),
      offset: directory.readUInt32LE(pos + 42),
    });
    pos += CENTRAL_SIZE + nameLength + directory.readUInt16LE(pos + 30) + directory.readUInt16LE(pos + 32);
  }
  return entries;
}

/**
 * Liest das Inhaltsverzeichnis. read() liest und prüft einen einzelnen Eintrag;
 * die Datei ist dazwischen nicht offen.
 * @param {string} filePath
 */
function openZip(filePath) {
  const entries = withFile(filePath, readDirectory);
  return {
    names: [...entries.keys()],
    /**
     * @param {string} name
     * @param {number} maxBytes
     * @returns {Buffer | null} null, wenn es den Eintrag nicht gibt
     */
    read(name, maxBytes) {
      const entry = entries.get(name);
      if (!entry) return null;
      if (entry.size > maxBytes || entry.compressedSize > maxBytes + 1024) throw new Error(`Der Eintrag „${name}“ ist zu groß.`);
      if (entry.method !== STORE && entry.method !== DEFLATE) throw new Error("Die Datei nutzt ein nicht unterstütztes Packverfahren.");
      const data = withFile(filePath, fd => {
        const local = readAt(fd, entry.offset, LOCAL_SIZE);
        if (local.readUInt32LE(0) !== LOCAL_SIGNATURE) throw new Error(DAMAGED);
        const start = entry.offset + LOCAL_SIZE + local.readUInt16LE(26) + local.readUInt16LE(28);
        return readAt(fd, start, entry.compressedSize);
      });
      let content = data;
      if (entry.method === DEFLATE) {
        try {
          content = zlib.inflateRawSync(data, { maxOutputLength: Math.max(1, maxBytes) });
        } catch {
          throw new Error(DAMAGED);
        }
      }
      if (content.length !== entry.size || zlib.crc32(content) !== entry.crc) throw new Error(DAMAGED);
      return content;
    },
  };
}

module.exports = { zipWriter, openZip, isZipFile };
