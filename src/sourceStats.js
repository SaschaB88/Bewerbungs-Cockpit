"use strict";

// Auswertung nach Fundstelle und Art der Bewerbung (Review F11).
//
// - Tabelle "Fundstelle → beworben / Antwort / Gespräch"
// - dieselbe Tabelle nach Art der Bewerbung (Feld channel)
// - Verlauf "Bewerbungen pro Woche / Monat"
//
// Gezählt wird wie im Dashboard: nur abgeschickte Bewerbungen (Status nicht
// "Geplant"), archivierte zählen mit. Ob es eine Antwort bzw. ein Gespräch
// gab, entscheidet dieselbe Logik wie bei den Quoten (dashboardStats.js).
// Fundstellen sind Freitext; "linkedin " und "LinkedIn" gelten als dieselbe.
//
// Rein (kein Electron), damit testbar.

const { localDayString, CHANNEL_OPTIONS } = require("./applicationFields");
const { isSent, percent, hasResponse, hasInterview, weekPeriod } = require("./dashboardStats");

const NO_VALUE_LABEL = "Keine Angabe";
const WEEKS = 12;
const MONTHS = 12;

const MONTH_NAMES = Object.freeze(["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"]);

function normalize(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ");
}

// Gruppiert abgeschickte Bewerbungen nach einem Schlüssel und zählt je Gruppe.
// Gruppen ohne Angabe stehen am Ende, sonst nach Anzahl absteigend.
function groupRows(sentApps, keyOf, labelOf) {
  const groups = new Map();
  for (const app of sentApps) {
    const label = labelOf(app);
    const key = label === NO_VALUE_LABEL ? "" : keyOf(label);
    let group = groups.get(key);
    if (!group) {
      group = { key, label, sent: 0, response: 0, interview: 0 };
      groups.set(key, group);
    }
    group.sent += 1;
    if (hasResponse(app)) group.response += 1;
    if (hasInterview(app)) group.interview += 1;
  }
  return [...groups.values()]
    .map(g => ({
      ...g,
      responseRate: percent(g.response, g.sent),
      interviewRate: percent(g.interview, g.sent),
    }))
    .sort((a, b) => {
      if (!a.key !== !b.key) return a.key ? -1 : 1;
      return b.sent - a.sent || a.label.localeCompare(b.label, "de");
    });
}

function bySource(sentApps) {
  return groupRows(
    sentApps,
    label => label.toLocaleLowerCase("de"),
    app => normalize(app.source) || NO_VALUE_LABEL,
  );
}

function byChannel(sentApps) {
  const labels = new Map(CHANNEL_OPTIONS.map(o => [o.value, o.label]));
  return groupRows(
    sentApps,
    label => label,
    app => labels.get(app.channel) || NO_VALUE_LABEL,
  );
}

function dayCounts(sentApps) {
  const counts = new Map();
  for (const app of sentApps) {
    if (!app.applied_at) continue;
    counts.set(app.applied_at, (counts.get(app.applied_at) || 0) + 1);
  }
  return counts;
}

function sumRange(counts, from, to) {
  let sum = 0;
  for (const [day, n] of counts) if (day >= from && day <= to) sum += n;
  return sum;
}

// Letzte `WEEKS` Wochen (Montag bis Sonntag), älteste zuerst.
function weeklySeries(counts, now) {
  const series = [];
  for (let i = WEEKS - 1; i >= 0; i--) {
    const { from, to } = weekPeriod(now, -i);
    const [, m, d] = from.split("-");
    series.push({ key: from, label: `ab ${d}.${m}.`, from, to, count: sumRange(counts, from, to) });
  }
  return series;
}

// Letzte `MONTHS` Kalendermonate, ältester zuerst.
function monthlySeries(counts, now) {
  const series = [];
  for (let i = MONTHS - 1; i >= 0; i--) {
    const first = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
    const from = localDayString(first);
    const to = localDayString(last);
    series.push({
      key: from.slice(0, 7),
      label: `${MONTH_NAMES[first.getMonth()]} ${first.getFullYear()}`,
      from,
      to,
      count: sumRange(counts, from, to),
    });
  }
  return series;
}

function computeSourceStats(applications, now = new Date()) {
  const sentApps = (Array.isArray(applications) ? applications : []).filter(isSent);
  const counts = dayCounts(sentApps);
  return {
    sent: sentApps.length,
    bySource: bySource(sentApps),
    byChannel: byChannel(sentApps),
    weekly: weeklySeries(counts, now),
    monthly: monthlySeries(counts, now),
  };
}

module.exports = {
  NO_VALUE_LABEL,
  WEEKS,
  MONTHS,
  computeSourceStats,
};
