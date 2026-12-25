"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { buildMenuTemplate, isMenuAction, MENU_ACTIONS } = require("../src/appMenu");

function handlers() {
  const sent = [];
  return {
    sent,
    send: a => sent.push(a),
    quit: () => sent.push("quit"),
    showAbout: () => sent.push("about"),
    openDataFolder: () => sent.push("folder"),
    openLicenses: () => sent.push("licenses"),
    reportBug: () => sent.push("bug"),
  };
}
const top = (tpl, label) => tpl.find(m => m.label === label);
function walk(items, fn) {
  for (const it of items) {
    fn(it);
    if (it.submenu) walk(it.submenu, fn);
  }
}

test("Menü: deutsche Hauptpunkte in sinnvoller Reihenfolge", () => {
  const tpl = buildMenuTemplate({ isDev: false, handlers: handlers() });
  assert.deepEqual(
    tpl.map(m => m.label),
    ["Datei", "Bearbeiten", "Ansicht", "Fenster", "Hilfe"],
  );
});

test("Menü: kein Eintrag ist englisch beschriftet (jeder Eintrag mit Rolle hat ein Label)", () => {
  const tpl = buildMenuTemplate({ isDev: true, handlers: handlers() });
  walk(tpl, it => {
    if (it.type === "separator") return;
    assert.ok(it.label, `Eintrag ohne Label: ${JSON.stringify(it)}`);
  });
});

test("Menü: Entwicklerwerkzeuge und Neuladen nur im Entwicklungslauf", () => {
  const roles = isDev => {
    const out = [];
    walk(buildMenuTemplate({ isDev, handlers: handlers() }), it => it.role && out.push(it.role));
    return out;
  };
  assert.ok(!roles(false).includes("toggleDevTools"));
  assert.ok(!roles(false).includes("reload"));
  assert.ok(roles(true).includes("toggleDevTools"));
  assert.ok(roles(true).includes("reload"));
});

test("Menü: Datei enthält Neue Bewerbung, Datensicherung und Beenden mit Strg+Q", () => {
  const h = handlers();
  const file = top(buildMenuTemplate({ handlers: h }), "Datei").submenu;
  const byLabel = l => file.find(i => i.label === l);
  byLabel("Neue Bewerbung").click();
  byLabel("Datensicherung …").click();
  byLabel("Einstellungen").click();
  byLabel("Beenden").click();
  assert.deepEqual(h.sent, ["new-application", "open-data", "open-settings", "quit"]);
  assert.equal(byLabel("Beenden").accelerator, "CommandOrControl+Q");
});

test("Menü: Strg+N und Strg+F werden nur angezeigt, nicht doppelt registriert", () => {
  const tpl = buildMenuTemplate({ handlers: handlers() });
  const neu = top(tpl, "Datei").submenu.find(i => i.label === "Neue Bewerbung");
  const suche = top(tpl, "Bearbeiten").submenu.find(i => i.label === "Bewerbungen durchsuchen");
  for (const item of [neu, suche]) {
    assert.ok(item.accelerator);
    assert.equal(item.registerAccelerator, false);
  }
});

test("Menü: Bearbeiten bietet Standardrollen, Ansicht Design und Zoom", () => {
  const h = handlers();
  const tpl = buildMenuTemplate({ handlers: h });
  const edit = top(tpl, "Bearbeiten")
    .submenu.map(i => i.role)
    .filter(Boolean);
  assert.deepEqual(edit, ["undo", "redo", "cut", "copy", "paste", "selectAll"]);
  const view = top(tpl, "Ansicht").submenu;
  const design = view.find(i => i.label === "Design").submenu;
  design.forEach(i => i.click());
  assert.deepEqual(h.sent, ["theme:system", "theme:dark", "theme:light"]);
  const roles = view.map(i => i.role).filter(Boolean);
  for (const r of ["zoomIn", "zoomOut", "resetZoom"]) assert.ok(roles.includes(r), r);
});

test("Menü: Hilfe öffnet Kurzanleitung, Fehlerformular, Datenordner und Über-Dialog", () => {
  const h = handlers();
  const help = top(buildMenuTemplate({ handlers: h }), "Hilfe").submenu;
  const guide = help.find(i => i.label === "Kurzanleitung");
  assert.equal(guide.accelerator, "F1");
  guide.click();
  help.find(i => i.label === "Fehler melden …").click();
  help.find(i => i.label === "Datenordner öffnen").click();
  help.find(i => i.label === "Lizenzen anzeigen").click();
  help.find(i => i.label && i.label.startsWith("Über")).click();
  assert.deepEqual(h.sent, ["open-help", "bug", "folder", "licenses", "about"]);
});

test("Menü: alle gesendeten Aktionen sind in MENU_ACTIONS bekannt", () => {
  const h = handlers();
  walk(buildMenuTemplate({ isDev: true, handlers: h }), it => {
    if (it.click && it.role === undefined) it.click();
  });
  for (const a of h.sent.filter(x => !["quit", "about", "folder", "licenses", "bug"].includes(x))) assert.ok(isMenuAction(a), a);
  assert.equal(isMenuAction("theme:neon"), false);
  assert.equal(isMenuAction(5), false);
  assert.ok(MENU_ACTIONS.length >= 7);
});

test("Main-Prozess nutzt das Menü aus appMenu und kein englisches Standardmenü mehr", () => {
  const main = fs
    .readdirSync(path.join(__dirname, "..", "electron"), { recursive: true })
    .filter(file => file.endsWith(".js"))
    .map(file => fs.readFileSync(path.join(__dirname, "..", "electron", file), "utf8"))
    .join("\n");
  assert.match(main, /buildMenuTemplate\(/);
  assert.ok(!/role: "(editMenu|viewMenu|windowMenu)"/.test(main));
});

test("Menü: Design-Eintrag der aktuellen Wahl ist abgehakt (B2-5)", () => {
  const checked = theme =>
    top(buildMenuTemplate({ theme, handlers: handlers() }), "Ansicht")
      .submenu.find(i => i.label === "Design")
      .submenu.filter(i => i.checked)
      .map(i => i.label);
  assert.deepEqual(checked("light"), ["Hell"]);
  assert.deepEqual(checked("dark"), ["Dunkel"]);
  assert.deepEqual(checked("system"), ["Wie System"]);
  assert.deepEqual(checked(undefined), ["Dunkel"]);
});
