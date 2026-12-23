"use strict";

// Fasst die Abdeckung beider Testläufe als Tabelle zusammen. In GitHub Actions
// landet sie in der Job Summary, sonst auf der Konsole.

const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const read = file => {
  try {
    return fs.readFileSync(path.join(root, "coverage", file), "utf8");
  } catch {
    return null;
  }
};

const percent = (hit, found) => (found ? `${((100 * hit) / found).toFixed(2)} %` : "–");

// Summen über alle Dateien eines lcov-Berichts.
function unitRow() {
  const lcov = read("unit.lcov");
  if (!lcov) return null;
  const sum = key => [...lcov.matchAll(new RegExp(`^${key}:(\\d+)`, "gm"))].reduce((total, m) => total + Number(m[1]), 0);
  return [percent(sum("LH"), sum("LF")), percent(sum("BRH"), sum("BRF")), percent(sum("FNH"), sum("FNF"))];
}

function uiRow() {
  const json = read("ui/coverage-summary.json");
  if (!json) return null;
  const { total } = JSON.parse(json);
  return [total.lines, total.branches, total.functions].map(entry => percent(entry.covered, entry.total));
}

const row = (name, values) => `| ${name} | ${(values || ["fehlt", "fehlt", "fehlt"]).join(" | ")} |`;

const summary = [
  "## Testabdeckung",
  "",
  "| Tests | Zeilen | Zweige | Funktionen |",
  "| --- | ---: | ---: | ---: |",
  row("Unit (src, electron, preload, scripts)", unitRow()),
  row("UI (renderer)", uiRow()),
  "",
].join("\n");

if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
console.log(summary);
