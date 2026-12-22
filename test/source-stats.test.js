"use strict";

const test = require("node:test");
const assert = require("node:assert");

const { computeSourceStats, NO_VALUE_LABEL, WEEKS, MONTHS } = require("../src/sourceStats");

// Mittwoch, 18.11.2026
const NOW = new Date(2026, 10, 18, 9, 30);

function app(id, status, extra = {}) {
  return { id, company: `Firma ${id}`, status, archived: false, result: null, applied_at: null, source: null, channel: null, status_history: [], ...extra };
}

test("Fundstellen werden ohne Beachtung von Groß-/Kleinschreibung und Leerzeichen zusammengefasst", () => {
  const stats = computeSourceStats(
    [app(1, "applied", { source: "LinkedIn" }), app(2, "applied", { source: "  linkedin " }), app(3, "applied", { source: "Indeed" })],
    NOW,
  );
  assert.deepStrictEqual(
    stats.bySource.map(r => [r.label, r.sent]),
    [
      ["LinkedIn", 2],
      ["Indeed", 1],
    ],
  );
});

test("Antwort und Gespräch je Fundstelle, geplante Bewerbungen zählen nicht", () => {
  const stats = computeSourceStats(
    [
      app(1, "applied", { source: "StepStone" }),
      app(2, "interview", { source: "StepStone" }),
      app(3, "rejected", {
        source: "StepStone",
        status_history: [
          { from: "interview", to: "rejected", at: "2026-11-10T10:00:00.000Z" },
          { from: "applied", to: "interview", at: "2026-11-05T10:00:00.000Z" },
        ],
      }),
      app(4, "planned", { source: "StepStone" }),
      app(5, "acknowledged", { source: "Zeitung" }),
    ],
    NOW,
  );
  const step = stats.bySource.find(r => r.label === "StepStone");
  assert.deepStrictEqual(
    { sent: step.sent, response: step.response, interview: step.interview, responseRate: step.responseRate, interviewRate: step.interviewRate },
    { sent: 3, response: 2, interview: 2, responseRate: 67, interviewRate: 67 },
  );
  assert.strictEqual(stats.sent, 4);
  const zeitung = stats.bySource.find(r => r.label === "Zeitung");
  assert.deepStrictEqual([zeitung.sent, zeitung.response, zeitung.interview], [1, 1, 0]);
});

test("Ohne Angabe steht am Ende, sonst nach Anzahl absteigend", () => {
  const stats = computeSourceStats(
    [
      app(1, "applied"),
      app(2, "applied"),
      app(3, "applied", { source: "Empfehlung" }),
      app(4, "applied", { source: "Indeed" }),
      app(5, "applied", { source: "Indeed" }),
    ],
    NOW,
  );
  assert.deepStrictEqual(
    stats.bySource.map(r => r.label),
    ["Indeed", "Empfehlung", NO_VALUE_LABEL],
  );
  assert.strictEqual(stats.bySource.at(-1).sent, 2);
});

test("Nach Art gruppiert mit deutschen Bezeichnungen", () => {
  const stats = computeSourceStats(
    [
      app(1, "applied", { channel: "email" }),
      app(2, "interview", { channel: "email" }),
      app(3, "applied", { channel: "online_portal" }),
      app(4, "applied", { channel: "unbekannt" }),
    ],
    NOW,
  );
  assert.deepStrictEqual(
    stats.byChannel.map(r => [r.label, r.sent]),
    [
      ["E-Mail", 2],
      ["Online-Portal", 1],
      [NO_VALUE_LABEL, 1],
    ],
  );
});

test("Verlauf pro Woche: 12 Wochen, älteste zuerst, Montag bis Sonntag", () => {
  const stats = computeSourceStats(
    [
      app(1, "applied", { applied_at: "2026-11-16" }), // Montag dieser Woche
      app(2, "applied", { applied_at: "2026-11-22" }), // Sonntag dieser Woche
      app(3, "applied", { applied_at: "2026-11-15" }), // Sonntag letzter Woche
      app(4, "planned", { applied_at: "2026-11-17" }), // geplant: nicht gezählt
      app(5, "applied", { applied_at: "2026-01-01" }), // vor dem Zeitraum
      app(6, "applied"), // ohne Datum
    ],
    NOW,
  );
  assert.strictEqual(stats.weekly.length, WEEKS);
  assert.strictEqual(stats.weekly.at(-1).from, "2026-11-16");
  assert.strictEqual(stats.weekly.at(-1).label, "ab 16.11.");
  assert.strictEqual(stats.weekly.at(-1).count, 2);
  assert.strictEqual(stats.weekly.at(-2).count, 1);
  assert.strictEqual(
    stats.weekly.reduce((n, w) => n + w.count, 0),
    3,
  );
});

test("Verlauf pro Monat: 12 Monate über den Jahreswechsel", () => {
  const stats = computeSourceStats(
    [
      app(1, "applied", { applied_at: "2026-11-01" }),
      app(2, "applied", { applied_at: "2026-11-30" }),
      app(3, "applied", { applied_at: "2025-12-31" }),
      app(4, "applied", { applied_at: "2025-12-01" }),
      app(5, "applied", { applied_at: "2025-11-30" }), // zu alt
    ],
    NOW,
  );
  assert.strictEqual(stats.monthly.length, MONTHS);
  assert.deepStrictEqual(stats.monthly[0], { key: "2025-12", label: "Dez 2025", from: "2025-12-01", to: "2025-12-31", count: 2 });
  assert.deepStrictEqual(stats.monthly.at(-1), { key: "2026-11", label: "Nov 2026", from: "2026-11-01", to: "2026-11-30", count: 2 });
});

test("Leere und ungültige Eingaben", () => {
  for (const input of [[], null, undefined]) {
    const stats = computeSourceStats(input, NOW);
    assert.strictEqual(stats.sent, 0);
    assert.deepStrictEqual(stats.bySource, []);
    assert.deepStrictEqual(stats.byChannel, []);
    assert.strictEqual(stats.weekly.length, WEEKS);
  }
});
