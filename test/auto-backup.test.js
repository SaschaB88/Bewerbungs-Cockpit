"use strict";

// Automatische Sicherung in einen eigenen Ordner (Review 2, F4).

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { openDatabase, createApplication } = require("../src/domain");
const { documentsRoot } = require("../src/documentStore");
const { attachDocuments, documentFilePath } = require("../src/documentService");
const { readBackupFile, writeBackupFile, createBackup } = require("../src/backup");
const auto = require("../src/autoBackup");

function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bc-auto-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const userData = path.join(dir, "userData");
  const target = path.join(dir, "ziel");
  fs.mkdirSync(userData, { recursive: true });
  fs.mkdirSync(target, { recursive: true });
  const db = openDatabase({ path: path.join(userData, "apptracker.json") });
  createApplication(db, { company: "Acme", role: "Dev", status: "applied", applied_at: "2026-01-05" });
  const config = { ...auto.defaultConfig(), enabled: true, folder: target };
  return { dir, userData, target, db, root: documentsRoot(userData), config };
}

const at = iso => new Date(iso);

test("normalizeConfig: ungültige Werte fallen auf Standard zurück", () => {
  const c = auto.normalizeConfig({ enabled: "ja", folder: "relativ/pfad", interval: "stündlich", keep: 0, lastSuccessAt: "kein Datum" });
  assert.deepStrictEqual(
    { enabled: c.enabled, folder: c.folder, interval: c.interval, keep: c.keep, lastSuccessAt: c.lastSuccessAt },
    { enabled: false, folder: null, interval: "daily", keep: auto.DEFAULT_KEEP, lastSuccessAt: null },
  );
  assert.deepStrictEqual(auto.normalizeConfig(null), auto.defaultConfig());
  assert.strictEqual(auto.normalizeConfig({ keep: "5" }).keep, 5);
});

test("Konfiguration wird in userData gespeichert und wieder geladen; kaputte Datei ergibt Standard", t => {
  const env = setup(t);
  auto.saveConfig(env.userData, { ...env.config, interval: "weekly", keep: 3 });
  const loaded = auto.loadConfig(env.userData);
  assert.strictEqual(loaded.interval, "weekly");
  assert.strictEqual(loaded.keep, 3);
  assert.strictEqual(loaded.folder, env.target);
  fs.writeFileSync(path.join(env.userData, auto.CONFIG_FILE), "{kaputt");
  assert.deepStrictEqual(auto.loadConfig(env.userData), auto.defaultConfig());
});

test("applySettingsPatch prüft Werte, ändert nie den Ordner und verlangt einen Ordner zum Einschalten", () => {
  const base = { ...auto.defaultConfig(), folder: path.resolve("ordner") };
  assert.throws(() => auto.applySettingsPatch(auto.defaultConfig(), { enabled: true }), /Zielordner/);
  assert.throws(() => auto.applySettingsPatch(base, { interval: "monatlich" }));
  assert.throws(() => auto.applySettingsPatch(base, { keep: 0 }));
  assert.throws(() => auto.applySettingsPatch(base, { keep: 100 }));
  assert.throws(() => auto.applySettingsPatch(base, { enabled: "true" }));
  const next = auto.applySettingsPatch(base, { enabled: true, interval: "weekly", keep: "4", folder: "/anderer/pfad" });
  assert.strictEqual(next.enabled, true);
  assert.strictEqual(next.interval, "weekly");
  assert.strictEqual(next.keep, 4);
  assert.strictEqual(next.folder, base.folder);
});

test("isDue: täglich, wöchentlich, ausgeschaltet, ohne Ordner", () => {
  const cfg = { ...auto.defaultConfig(), enabled: true, folder: path.resolve("x") };
  assert.strictEqual(auto.isDue({ ...cfg, enabled: false }, at("2026-03-10T10:00:00")), false);
  assert.strictEqual(auto.isDue({ ...cfg, folder: null }, at("2026-03-10T10:00:00")), false);
  assert.strictEqual(auto.isDue(cfg, at("2026-03-10T10:00:00")), true, "noch nie gesichert");

  const daily = { ...cfg, lastSuccessAt: at("2026-03-10T08:00:00").toISOString() };
  assert.strictEqual(auto.isDue(daily, at("2026-03-10T23:59:00")), false, "am selben Tag");
  assert.strictEqual(auto.isDue(daily, at("2026-03-11T00:01:00")), true, "Tageswechsel");

  const weekly = { ...daily, interval: "weekly" };
  assert.strictEqual(auto.isDue(weekly, at("2026-03-16T12:00:00")), false, "6 Tage");
  assert.strictEqual(auto.isDue(weekly, at("2026-03-17T00:01:00")), true, "7 Tage");

  assert.strictEqual(auto.isDue(daily, at("2026-03-01T10:00:00")), true, "Uhr zurückgestellt");
});

test("performAutoBackup schreibt eine lesbare Sicherung und merkt sich den Erfolg", t => {
  const env = setup(t);
  const now = at("2026-03-10T09:30:00");
  const res = auto.performAutoBackup({ db: env.db, documentsDir: env.root, userDataDir: env.userData, config: env.config, now });
  assert.strictEqual(res.ok, true);
  assert.strictEqual(path.basename(res.file), "Bewerbungs-Cockpit-Auto_2026-03-10.zip");
  const parsed = readBackupFile(res.file);
  assert.strictEqual(parsed.summary.counts.applications, 1);
  assert.deepStrictEqual(fs.readdirSync(env.target), ["Bewerbungs-Cockpit-Auto_2026-03-10.zip"], "keine Temp-Dateien übrig");

  const saved = auto.loadConfig(env.userData);
  assert.strictEqual(saved.lastSuccessAt, now.toISOString());
  assert.strictEqual(saved.lastError, null);
  assert.strictEqual(auto.describeAutoBackup(saved).existing, 1);
});

test("runIfDue sichert nur, wenn fällig", t => {
  const env = setup(t);
  const opts = { db: env.db, documentsDir: env.root, userDataDir: env.userData, config: env.config };
  const first = auto.runIfDue({ ...opts, now: at("2026-03-10T09:00:00") });
  assert.strictEqual(first.ok, true);
  const again = auto.runIfDue({ ...opts, config: first.config, now: at("2026-03-10T18:00:00") });
  assert.strictEqual(again, null);
  const next = auto.runIfDue({ ...opts, config: first.config, now: at("2026-03-11T09:00:00") });
  assert.strictEqual(next.ok, true);
  assert.strictEqual(fs.readdirSync(env.target).length, 2);
});

test("Rotation behält die jüngsten Stände und rührt fremde Dateien nicht an", t => {
  const env = setup(t);
  const foreign = [
    "Bewerbungs-Cockpit-Sicherung_2020-01-01.json", // manuelle Sicherung
    "Bewerbungs-Cockpit-Auto_2020-01-01.json.bak",
    "Bewerbungs-Cockpit-Auto_2020-1-1.json",
    "notizen.txt",
  ];
  for (const name of foreign) fs.writeFileSync(path.join(env.target, name), "x");
  fs.mkdirSync(path.join(env.target, "Bewerbungs-Cockpit-Auto_2019-01-01.json")); // Ordner mit passendem Namen

  const config = { ...env.config, keep: 2 };
  let current = config;
  for (const day of ["01", "02", "03", "04"]) {
    const res = auto.performAutoBackup({
      db: env.db,
      documentsDir: env.root,
      userDataDir: env.userData,
      config: current,
      now: at(`2026-03-${day}T10:00:00`),
    });
    assert.strictEqual(res.ok, true);
    current = res.config;
  }
  assert.deepStrictEqual(auto.listAutoBackups(env.target), ["Bewerbungs-Cockpit-Auto_2026-03-04.zip", "Bewerbungs-Cockpit-Auto_2026-03-03.zip"]);
  for (const name of foreign) assert.ok(fs.existsSync(path.join(env.target, name)), `${name} muss bleiben`);
  assert.ok(fs.statSync(path.join(env.target, "Bewerbungs-Cockpit-Auto_2019-01-01.json")).isDirectory());
});

test("Zielordner nicht erreichbar: Fehler wird gespeichert, nichts wird gelöscht, nächster Lauf klappt", t => {
  const env = setup(t);
  const ok = auto.performAutoBackup({ db: env.db, documentsDir: env.root, userDataDir: env.userData, config: env.config, now: at("2026-03-01T10:00:00") });
  assert.strictEqual(ok.ok, true);

  const gone = path.join(env.dir, "usb-stick");
  fs.renameSync(env.target, gone); // Laufwerk "abgezogen"
  const failed = auto.performAutoBackup({ db: env.db, documentsDir: env.root, userDataDir: env.userData, config: ok.config, now: at("2026-03-02T10:00:00") });
  assert.strictEqual(failed.ok, false);
  assert.match(failed.error, /nicht erreichbar/);
  const saved = auto.loadConfig(env.userData);
  assert.match(saved.lastError, /nicht erreichbar/);
  assert.strictEqual(saved.lastSuccessAt, ok.config.lastSuccessAt, "letzter Erfolg bleibt erhalten");
  assert.strictEqual(saved.lastAttemptAt, at("2026-03-02T10:00:00").toISOString());
  assert.strictEqual(auto.isDue(saved, at("2026-03-02T11:00:00")), true, "bleibt fällig, wird erneut versucht");
  assert.deepStrictEqual(auto.listAutoBackups(gone), ["Bewerbungs-Cockpit-Auto_2026-03-01.zip"]);

  fs.renameSync(gone, env.target);
  const retry = auto.performAutoBackup({ db: env.db, documentsDir: env.root, userDataDir: env.userData, config: saved, now: at("2026-03-02T11:00:00") });
  assert.strictEqual(retry.ok, true);
  assert.strictEqual(auto.loadConfig(env.userData).lastError, null);
});

test("checkFolder lehnt Dateien, relative Pfade und fehlende Ordner ab", t => {
  const env = setup(t);
  const file = path.join(env.dir, "datei.txt");
  fs.writeFileSync(file, "x");
  assert.throws(() => auto.checkFolder(file), /kein Ordner/);
  assert.throws(() => auto.checkFolder("relativ"), /ungültig/);
  assert.throws(() => auto.checkFolder(path.join(env.dir, "gibt-es-nicht")), /nicht erreichbar/);
  assert.doesNotThrow(() => auto.checkFolder(env.target));
  assert.deepStrictEqual(fs.readdirSync(env.target), [], "Schreibtest räumt auf");
});

// Hängt ein Dokument an die vorhandene Bewerbung und liefert seinen Pfad.
function attach(env) {
  const source = path.join(env.dir, "cv.pdf");
  fs.writeFileSync(source, "PDF");
  const doc = attachDocuments(env.db, env.root, { applicationId: 1, kind: "cv" }, [source]).added[0];
  return documentFilePath(env.db, env.root, doc.id);
}

const run = (env, config, day, hour = "10") =>
  auto.performAutoBackup({
    db: env.db,
    documentsDir: env.root,
    userDataDir: env.userData,
    config,
    now: at(`2026-03-${day}T${hour}:00:00`),
  });

test("Fehlende Dokumente: Warnung, ältere vollständige Stände bleiben", t => {
  const env = setup(t);
  const file = attach(env);
  const config = { ...env.config, keep: 1 };
  const complete = run(env, config, "01");
  assert.strictEqual(complete.warning, null);

  fs.rmSync(file);
  const second = run(env, complete.config, "02");
  assert.strictEqual(second.ok, true);
  assert.match(second.warning, /cv\.pdf/);
  assert.deepStrictEqual(second.removed, []);
  assert.strictEqual(auto.listAutoBackups(env.target).length, 2);
  assert.strictEqual(auto.describeAutoBackup(auto.loadConfig(env.userData)).lastWarning, second.warning);

  // Sobald alles wieder da ist: keine Warnung, es wird wieder aufgeräumt.
  fs.writeFileSync(file, "PDF");
  const third = run(env, second.config, "03");
  assert.strictEqual(third.warning, null);
  assert.strictEqual(auto.loadConfig(env.userData).lastWarning, null);
  assert.strictEqual(auto.listAutoBackups(env.target).length, 1);
});

test("Unvollständiger Lauf am selben Tag überschreibt den vollständigen Stand nicht", t => {
  const env = setup(t);
  const file = attach(env);
  const complete = run(env, env.config, "01");
  fs.rmSync(file);
  const second = run(env, complete.config, "01", "12");
  assert.strictEqual(path.basename(second.file), "Bewerbungs-Cockpit-Auto_2026-03-01_unvollstaendig.zip");
  assert.strictEqual(readBackupFile(complete.file).files.length, 1);
});

test("Liegen gebliebene .tmp-Dateien werden aufgeräumt, fremde und frische bleiben", t => {
  const env = setup(t);
  const old = "Bewerbungs-Cockpit-Auto_2026-02-01.json.tmp-123-456";
  const fresh = "Bewerbungs-Cockpit-Auto_2026-02-02.json.tmp-123-456";
  const foreign = "notizen.json.tmp-1-2";
  for (const name of [old, fresh, foreign]) fs.writeFileSync(path.join(env.target, name), "x");
  const longAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
  for (const name of [old, foreign]) fs.utimesSync(path.join(env.target, name), longAgo, longAgo);
  assert.strictEqual(run(env, env.config, "01").ok, true);
  assert.ok(!fs.existsSync(path.join(env.target, old)));
  assert.ok(fs.existsSync(path.join(env.target, fresh)), "könnte gerade geschrieben werden");
  assert.ok(fs.existsSync(path.join(env.target, foreign)));
});

test("writeBackupFile synchronisiert und prüft durch Rücklesen", t => {
  const env = setup(t);
  const target = path.join(env.target, "sicherung.json");
  fs.writeFileSync(target, "vorher");
  const sync = t.mock.method(fs, "fsyncSync");
  writeBackupFile(target, createBackup(env.db, env.root));
  assert.strictEqual(sync.mock.callCount(), 1);

  fs.writeFileSync(target, "vorher");
  const write = fs.writeSync;
  // Simuliert ein Laufwerk, das nur die Hälfte speichert, aber alles meldet.
  t.mock.method(fs, "writeSync", (fd, data, offset, length) => {
    write.call(fs, fd, data, offset, Math.floor(length / 2));
    return length;
  });
  assert.throws(() => writeBackupFile(target, createBackup(env.db, env.root)), /nicht vollständig/);
  assert.strictEqual(fs.readFileSync(target, "utf8"), "vorher");
  assert.deepStrictEqual(fs.readdirSync(env.target), ["sicherung.json"]);
});

test("Frühere .json-Stände zählen beim Aufräumen mit", t => {
  const env = setup(t);
  for (const day of ["01", "02"]) fs.writeFileSync(path.join(env.target, `Bewerbungs-Cockpit-Auto_2026-02-${day}.json`), "x");
  assert.strictEqual(run(env, { ...env.config, keep: 2 }, "01").ok, true);
  assert.deepStrictEqual(auto.listAutoBackups(env.target), ["Bewerbungs-Cockpit-Auto_2026-03-01.zip", "Bewerbungs-Cockpit-Auto_2026-02-02.json"]);
});
