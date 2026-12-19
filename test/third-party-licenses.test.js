"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { collectPackages, generate } = require("../scripts/third-party-licenses");
const { licensesFilePath, LICENSES_FILE } = require("../src/licenseFiles");

const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8"));

test("Lizenzen: alle Produktions-Abhängigkeiten samt Unterpaketen sind enthalten", () => {
  const names = collectPackages().map((p) => p.name);
  for (const dep of Object.keys(pkg.dependencies)) assert.ok(names.includes(dep), dep);
  assert.ok(names.includes("scheduler"), "Unterpaket von react-dom");
  assert.ok(names.includes("builder-util-runtime"), "Unterpaket von electron-updater");
  assert.ok(names.includes("electron"), "Electron wird mit ausgeliefert");
});

test("Lizenzen: reine Entwicklungswerkzeuge sind nicht enthalten", () => {
  const names = collectPackages().map((p) => p.name);
  for (const dev of ["vite", "vitest", "electron-builder", "@playwright/test", "jsdom"]) {
    assert.ok(!names.includes(dev), dev);
  }
});

test("Lizenzen: erzeugte Datei enthält Paketliste und Lizenztexte", () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "lizenzen-")), "L.txt");
  try {
    generate({ output: out });
    const text = fs.readFileSync(out, "utf8");
    assert.match(text, /^Drittanbieter-Lizenzen von Bewerbungs-Cockpit/);
    assert.match(text, /react 19\.\S+ \(MIT\)/);
    assert.match(text, /react-dom 19\.\S+ \(MIT\)/);
    assert.match(text, /Permission is hereby granted, free of charge/);
    assert.match(text, /LICENSES\.chromium\.html/);
  } finally {
    fs.rmSync(path.dirname(out), { recursive: true, force: true });
  }
});

test("Lizenzen: electron-builder packt LICENSE und Lizenzdatei neben die .exe", () => {
  const extra = pkg.build.extraFiles;
  assert.ok(extra.includes("LICENSE"));
  const entry = extra.find((e) => e && e.to === LICENSES_FILE);
  assert.ok(entry, "THIRD_PARTY_LICENSES.txt fehlt in extraFiles");
  assert.equal(entry.from, `build/${LICENSES_FILE}`);
});

test("Lizenzen: die Datei wird vor jedem electron-builder-Lauf erzeugt", () => {
  assert.match(pkg.scripts["prebuild:electron"], /third-party-licenses/);
});

test("Lizenzen: Pfad der Datei installiert und im Entwicklungslauf", () => {
  const packaged = licensesFilePath({ isPackaged: true, execPath: path.join("C:", "App", "Cockpit.exe"), appRoot: "X" });
  assert.equal(packaged, path.join("C:", "App", LICENSES_FILE));
  const dev = licensesFilePath({ isPackaged: false, execPath: "x", appRoot: path.join("D:", "repo") });
  assert.equal(dev, path.join("D:", "repo", "build", LICENSES_FILE));
});
