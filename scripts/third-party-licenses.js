"use strict";

// Sammelt die Lizenztexte aller Pakete, die in der ausgelieferten App stecken,
// und schreibt sie in eine Datei (THIRD_PARTY_LICENSES.txt). Hintergrund: MIT,
// BSD, ISC und Apache-2.0 verlangen, dass der Lizenztext mit der Software
// weitergegeben wird. Im Installer liegen die Pakete nur gebündelt (app.asar
// bzw. im Renderer-Bundle), die Lizenzdateien wären dort nicht auffindbar.
//
// Aufruf: node scripts/third-party-licenses.js   (läuft vor electron-builder)

const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const OUTPUT = path.join(ROOT, "build", "THIRD_PARTY_LICENSES.txt");

// Pakete, die zwar in devDependencies stehen, aber ausgeliefert werden:
// Electron liefert electron-builder mit. Seinen Lizenztext (und den von
// Chromium) legt electron-builder bereits als LICENSE.electron.txt und
// LICENSES.chromium.html neben die .exe; wir nehmen ihn trotzdem hier auf.
// Ebenso die Schrift Inter: Vite kopiert ihre Dateien ins Renderer-Bundle.
const BUNDLED_DEV_PACKAGES = ["electron", "@fontsource-variable/inter"];

const LICENSE_FILE = /^(licen[sc]e|licen[sc]e[-._].+|copying|notice)(\.(txt|md|markdown))?$/i;

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

// Sucht ein Paket wie Node: im eigenen node_modules, dann aufwärts.
function findPackageDir(name, fromDir) {
  let dir = fromDir;
  for (;;) {
    const candidate = path.join(dir, "node_modules", name);
    if (fs.existsSync(path.join(candidate, "package.json"))) return candidate;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function licenseName(pkg) {
  if (typeof pkg.license === "string") return pkg.license;
  if (pkg.license && pkg.license.type) return pkg.license.type;
  if (Array.isArray(pkg.licenses)) return pkg.licenses.map((l) => l.type || l).join(" OR ");
  return "UNKNOWN";
}

function licenseTexts(dir) {
  return fs.readdirSync(dir)
    .filter((f) => LICENSE_FILE.test(f) && fs.statSync(path.join(dir, f)).isFile())
    .sort()
    .map((f) => ({ file: f, text: fs.readFileSync(path.join(dir, f), "utf8").replace(/\r\n/g, "\n").trim() }));
}

// Alle Laufzeit-Abhängigkeiten (dependencies, optionalDependencies) rekursiv.
function collectPackages(root = ROOT) {
  const rootPkg = readJson(path.join(root, "package.json"));
  const found = new Map();
  const queue = [
    ...Object.keys(rootPkg.dependencies || {}),
    ...BUNDLED_DEV_PACKAGES,
  ].map((name) => ({ name, from: root, optional: false }));
  const noRecursion = new Set(BUNDLED_DEV_PACKAGES);

  while (queue.length) {
    const { name, from, optional } = queue.shift();
    const dir = findPackageDir(name, from);
    if (!dir) {
      if (optional) continue;
      throw new Error(`Paket nicht installiert: ${name} (npm ci ausführen)`);
    }
    const pkg = readJson(path.join(dir, "package.json"));
    const key = `${pkg.name}@${pkg.version}`;
    if (found.has(key)) continue;
    found.set(key, {
      name: pkg.name,
      version: pkg.version,
      license: licenseName(pkg),
      author: typeof pkg.author === "string" ? pkg.author : (pkg.author && pkg.author.name) || "",
      homepage: pkg.homepage || (pkg.repository && (pkg.repository.url || pkg.repository)) || "",
      texts: licenseTexts(dir),
    });
    // Von Electron wird nur die Binärdatei ausgeliefert, nicht das npm-Paket
    // mit seinen Hilfspaketen (@electron/get, undici ...).
    if (noRecursion.has(name)) continue;
    for (const dep of Object.keys(pkg.dependencies || {})) queue.push({ name: dep, from: dir, optional: false });
    for (const dep of Object.keys(pkg.optionalDependencies || {})) queue.push({ name: dep, from: dir, optional: true });
  }
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));
}

function renderLicenses(packages, { productName, version }) {
  const line = "=".repeat(78);
  const out = [
    `Drittanbieter-Lizenzen von ${productName} ${version}`,
    "",
    `${productName} selbst steht unter der GPL-3.0 (siehe Datei LICENSE).`,
    "Die App enthält außerdem die folgenden Open-Source-Pakete. Ihre Lizenztexte",
    "stehen unten. Die Datei wird beim Build automatisch erzeugt",
    "(scripts/third-party-licenses.js), bitte nicht von Hand ändern.",
    "",
    "Zusätzlich liegen im Programmordner:",
    "  LICENSE.electron.txt     Lizenz von Electron",
    "  LICENSES.chromium.html   Lizenzen von Chromium und dessen Bestandteilen",
    "",
    "Pakete:",
    ...packages.map((p) => `  ${p.name} ${p.version} (${p.license})`),
    "",
  ];
  for (const p of packages) {
    out.push(line, `${p.name} ${p.version}`, `Lizenz: ${p.license}`);
    if (p.homepage) out.push(`Quelle: ${p.homepage}`);
    out.push("");
    if (p.texts.length === 0) {
      out.push(`(Dieses Paket bringt keine Lizenzdatei mit. Angabe laut package.json: ${p.license}${p.author ? `, Autor: ${p.author}` : ""}.)`, "");
    }
    for (const t of p.texts) out.push(t.text, "");
  }
  return out.join("\n");
}

function generate({ root = ROOT, output = OUTPUT } = {}) {
  const rootPkg = readJson(path.join(root, "package.json"));
  const packages = collectPackages(root);
  const text = renderLicenses(packages, {
    productName: (rootPkg.build && rootPkg.build.productName) || rootPkg.name,
    version: rootPkg.version,
  });
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, text, "utf8");
  return { output, packages };
}

if (require.main === module) {
  const { output, packages } = generate();
  console.log(`${packages.length} Pakete -> ${path.relative(ROOT, output)}`);
  for (const p of packages) {
    if (p.texts.length === 0) console.warn(`Hinweis: ${p.name} ${p.version} hat keine Lizenzdatei (${p.license})`);
  }
}

module.exports = { collectPackages, renderLicenses, generate, OUTPUT };
