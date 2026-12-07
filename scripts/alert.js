"use strict";

const fs = require("fs");
const path = require("path");

const STATE_DIR = ".alert-state";
const STATE_FILE = path.join(STATE_DIR, "last.json");

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    return fallback;
  }
}

const briefing = readJson("briefing.json", null);
if (!briefing || !Array.isArray(briefing.agents)) {
  console.log("briefing.json nicht lesbar oder ungültig – nichts zu tun.");
  process.exit(0);
}

const token = process.env.TELEGRAM_BOT_TOKEN;
const chatId = process.env.TELEGRAM_CHAT_ID;
if (!token || !chatId) {
  console.log("TELEGRAM_BOT_TOKEN oder TELEGRAM_CHAT_ID nicht gesetzt – nichts zu tun.");
  process.exit(0);
}

const prev = readJson(STATE_FILE, null);
const firstRun = !prev;
const now = new Date();
const viennaDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Vienna",
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
}).format(now);

const prevDecisions = new Set((prev && prev.decisions) || []);
const prevBlockers = new Set((prev && prev.blockers) || []);
const prevDeadlines = new Set((prev && prev.deadlines) || []);

function dueToday(text) {
  if (!text) return false;
  if (/^(2[0-3]|[01][0-9]):[0-5][0-9]/.test(text)) return true;
  const iso = /(\d{4}-\d{2}-\d{2})/.exec(text);
  if (iso) return iso[1] === viennaDay;
  return false;
}

const lines = [];

(briefing.brauchtEntscheidung || []).forEach(function (d) {
  const key = "entscheidung|" + d.agent + "|" + d.frage;
  if (!prevDecisions.has(key)) {
    lines.push(
      "Entscheidung nötig · " + d.agent +
      (d.prioritaet ? " · " + d.prioritaet : "") +
      "\n" + d.frage +
      (d.frist ? "\nBis " + d.frist : "")
    );
    prevDecisions.add(key);
  }
});

(briefing.laeuft || []).forEach(function (l) {
  if (!l.blocker) return;
  const key = "blocker|" + l.agent + "|" + l.blocker;
  if (!prevBlockers.has(key)) {
    lines.push(
      "Blocker · " + l.agent +
      "\n" + l.blocker +
      (l.frist ? "\nFrist " + l.frist : "")
    );
  }
});

(briefing.brauchtEntscheidung || []).forEach(function (d) {
  if (!dueToday(d.frist)) return;
  const key = "frist|" + d.agent + "|" + d.frage + "|" + d.frist;
  if (!prevDecisions.has("entscheidung|" + d.agent + "|" + d.frage) && !prevDeadlines.has(key)) {
    lines.push(
      "Frist heute · " + d.agent +
      "\n" + d.frage +
      (d.frist ? "\nBis " + d.frist : "")
    );
  }
});

async function send(text) {
  const res = await fetch("https://api.telegram.org/bot" + token + "/sendMessage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: text })
  });
  const body = await res.json().catch(function () { return null; });
  if (!res.ok || !body || body.ok !== true) {
    console.error("Telegram sendMessage fehlgeschlagen: HTTP " + res.status);
    process.exit(1);
  }
  console.log("Nachricht gesendet.");
}

function saveState() {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify({
    decisions: (briefing.brauchtEntscheidung || []).map(function (d) {
      return "entscheidung|" + d.agent + "|" + d.frage;
    }),
    blockers: (briefing.laeuft || []).filter(function (l) { return l.blocker; }).map(function (l) {
      return "blocker|" + l.agent + "|" + l.blocker;
    }),
    deadlines: (briefing.brauchtEntscheidung || []).filter(function (d) { return dueToday(d.frist); }).map(function (d) {
      return "frist|" + d.agent + "|" + d.frage + "|" + d.frist;
    }),
    at: now.toISOString()
  }));
}

(async function main() {
  if (lines.length > 0) {
    await send("Agenten-Briefing\n\n" + lines.join("\n\n"));
  } else if (firstRun) {
    await send("Agenten-Briefing: Alarm aktiv. Ich melde mich nur, wenn etwas deine Entscheidung braucht, ein Blocker auftaucht oder eine Frist heute abläuft.");
  }
  saveState();
})().catch(function (error) {
  console.error(error && error.message ? error.message : error);
  process.exit(1);
});
