"use strict";

// Unit-Tests (node --test) mit Abdeckung. Sinkt sie unter eine Schwelle, endet
// der Lauf mit einem Fehler. Gezählt werden nur Dateien, die ein Test lädt.
// Ergebnis für die Zusammenfassung in der CI: coverage/unit.lcov.

const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const THRESHOLDS = Object.freeze({ lines: 94, branches: 88, functions: 81 });
const FOLDERS = ["src", "electron", "preload", "scripts"];

const root = path.join(__dirname, "..");
// Den Zielordner legt node --test nicht selbst an.
fs.mkdirSync(path.join(root, "coverage"), { recursive: true });

const args = [
  "--test",
  "--experimental-test-coverage",
  ...FOLDERS.map(folder => `--test-coverage-include=${folder}/**`),
  ...Object.entries(THRESHOLDS).map(([name, value]) => `--test-coverage-${name}=${value}`),
  "--test-reporter=spec",
  "--test-reporter-destination=stdout",
  "--test-reporter=lcov",
  "--test-reporter-destination=coverage/unit.lcov",
];

const result = spawnSync(process.execPath, args, { cwd: root, stdio: "inherit" });
process.exitCode = result.status ?? 1;
