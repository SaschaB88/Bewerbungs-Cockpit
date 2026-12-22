"use strict";

// renderer/api/ (R3-1): jede Methode der Preload-Brücke genau einmal.

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");

test("die API-Schicht deckt die Preload-Brücke vollständig und ohne Doppelte ab", () => {
  const preload = fs.readFileSync(path.join(root, "preload", "index.js"), "utf8");
  const bridge = [...preload.matchAll(/^ {2}(\w+): (?:async )?\(?[\w, ]*\)? =>/gm)].map(m => m[1]);
  const dir = path.join(root, "renderer", "api");
  const layer = fs
    .readdirSync(dir)
    .filter(file => file !== "bridge.js")
    .flatMap(file => [...fs.readFileSync(path.join(dir, file), "utf8").matchAll(/'(\w+)'/g)].map(m => m[1]));
  assert.ok(bridge.length > 60);
  assert.deepStrictEqual(layer.sort(), bridge.sort());
});
