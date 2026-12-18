"use strict";

// Tray-Symbol als PNG, ohne Bilddatei im Paket: ein abgerundetes blaues Quadrat
// mit weißem Haken. Rein (nur zlib), damit testbar; electron macht daraus ein
// nativeImage.

const zlib = require("node:zlib");

const SIZE = 32;

function crc32(buf) {
  let c;
  let crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function buildTrayIconPng() {
  const radius = 7;
  const rows = [];
  for (let y = 0; y < SIZE; y++) {
    const row = Buffer.alloc(1 + SIZE * 4); // Filter-Byte 0 + RGBA
    for (let x = 0; x < SIZE; x++) {
      // Abgerundetes Quadrat
      const cx = Math.min(Math.max(x, radius), SIZE - 1 - radius);
      const cy = Math.min(Math.max(y, radius), SIZE - 1 - radius);
      const inside = Math.hypot(x - cx, y - cy) <= radius;
      let rgba = [0, 0, 0, 0];
      if (inside) {
        const onCheck = distToSegment(x, y, 8, 17, 14, 23) < 1.9 || distToSegment(x, y, 14, 23, 24, 10) < 1.9;
        rgba = onCheck ? [255, 255, 255, 255] : [37, 99, 235, 255];
      }
      row.set(rgba, 1 + x * 4);
    }
    rows.push(row);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(SIZE, 0);
  ihdr.writeUInt32BE(SIZE, 4);
  ihdr[8] = 8; // Bittiefe
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(Buffer.concat(rows))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

module.exports = { buildTrayIconPng, SIZE };
