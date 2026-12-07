(function () {
  "use strict";

  var STATUS = { aktiv: "aktiv", wartet: "wartet auf dich", blockiert: "blockiert", erledigt: "erledigt" };
  var PRIO = { hoch: "hoch", mittel: "mittel", niedrig: "niedrig" };
  var FRESH_OK_MIN = 60; // bis hier grün
  var FRESH_WARN_MIN = 180; // bis hier gelb, danach rot

  var data = null;
  var filter = "alle";

  function $(id) { return document.getElementById(id); }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  function ageOf(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return null;
    return { d: d, minutes: (Date.now() - d.getTime()) / 60000 };
  }

  var standFormat = new Intl.DateTimeFormat("de-AT", {
    timeZone: "Europe/Vienna", dateStyle: "short", timeStyle: "short"
  });
  var loadError = "";

  // Verlauf: ein Schnappschuss pro Kalendertag (Wien) im Browser
  var viennaDay = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Vienna", year: "numeric", month: "2-digit", day: "2-digit"
  });
  function archiveKey() { return viennaDay.format(new Date()); } // YYYY-MM-DD

  function saveSnapshot() {
    try {
      var store = JSON.parse(localStorage.getItem("ab-hist") || "{}");
      store[archiveKey()] = {
        t: Date.now(),
        updatedAt: data.updatedAt,
        beispiel: data.beispiel === true,
        briefing: data
      };
      var keys = Object.keys(store).sort();
      while (keys.length > 90) delete store[keys.shift()];
      localStorage.setItem("ab-hist", JSON.stringify(store));
    } catch (e) {}
  }

  function renderFresh() {
    var box = $("freshness");
    var time = $("freshTime");
    var status = $("freshText");
    var stamp = data && ageOf(data.updatedAt);
    if (!stamp) {
      box.dataset.fresh = loadError ? "stale" : "loading";
      status.textContent = loadError || "wird geladen …";
      return;
    }
    var key = "ok";
    var note = "";
    if (loadError || stamp.minutes < 0 || stamp.minutes > FRESH_WARN_MIN) {
      key = "stale";
      note = loadError || (stamp.minutes < 0 ? "Zeitstempel liegt in der Zukunft" : "älter als 3 Std.");
    } else if (stamp.minutes > FRESH_OK_MIN) {
      key = "warn";
      note = "älter als 60 Min.";
    }
    box.dataset.fresh = key;
    time.hidden = false;
    time.dateTime = data.updatedAt;
    time.textContent = standFormat.format(stamp.d) + " Uhr";
    status.textContent = note;
    status.hidden = !note;
  }

  // Karte 1: Braucht deine Entscheidung
  function renderNeed() {
    var priority = { hoch: 0, mittel: 1, niedrig: 2 };
    var items = data.brauchtEntscheidung.slice().sort(function (a, b) {
      return priority[a.prioritaet] - priority[b.prioritaet];
    });
    var count = $("needCount");
    count.hidden = false;
    count.textContent = String(items.length);
    count.classList.toggle("is-zero", items.length === 0);
    count.setAttribute("aria-label", items.length === 1
      ? "1 Entscheidung offen"
      : items.length + " Entscheidungen offen");
    $("needEmpty").hidden = items.length > 0;
    var list = $("needList");
    list.innerHTML = "";
    items.forEach(function (it) {
      var li = el("li", "need-item");
      var top = el("div", "need-top");
      top.appendChild(el("span", "need-who", it.agent));
      if (it.prioritaet) {
        top.appendChild(el("span", "prio prio-" + it.prioritaet, "Priorität " + (PRIO[it.prioritaet] || it.prioritaet)));
      }
      li.appendChild(top);
      li.appendChild(el("p", "need-q", it.frage));
      if (it.frist) li.appendChild(el("span", "need-deadline", "bis " + it.frist));
      list.appendChild(li);
    });
  }

  // Karte 2: Heute erledigt
  function renderDone() {
    var items = data.erledigtHeute.slice().sort(function (a, b) {
      return b.uhrzeit.localeCompare(a.uhrzeit);
    });
    var list = $("doneList");
    list.innerHTML = "";
    if (!items.length) { list.appendChild(el("li", "empty", "Heute noch nichts erledigt.")); return; }
    items.forEach(function (it) {
      var li = el("li", "feed-item");
      if (it.uhrzeit) li.appendChild(el("span", "feed-time", it.uhrzeit));
      var body = el("div", "feed-body");
      body.appendChild(el("span", "feed-who", it.agent));
      body.appendChild(el("div", "feed-txt", it.ergebnis));
      li.appendChild(body);
      list.appendChild(li);
    });
  }

  // Karte 3: Läuft gerade / klemmt
  function renderRun() {
    var items = data.laeuft.slice().sort(function (a, b) {
      return Number(Boolean(b.blocker)) - Number(Boolean(a.blocker));
    });
    var list = $("runList");
    list.innerHTML = "";
    if (!items.length) { list.appendChild(el("li", "empty", "Nichts läuft gerade.")); return; }
    items.forEach(function (it) {
      var li = el("li", "feed-item");
      var body = el("div", "feed-body");
      body.appendChild(el("span", "feed-who", it.agent));
      body.appendChild(el("div", "feed-txt", it.aufgabe));
      var meta = el("div", "feed-meta");
      if (it.frist) meta.appendChild(el("span", "deadline", "Frist " + it.frist));
      if (it.blocker) meta.appendChild(el("span", "blocker", "Blocker: " + it.blocker));
      if (meta.childNodes.length) body.appendChild(meta);
      li.appendChild(body);
      list.appendChild(li);
    });
  }

  function matches(a) {
    if (filter === "braucht") return a.status === "wartet";
    if (filter === "laeuft") return a.status === "aktiv" || a.status === "blockiert";
    if (filter === "erledigt") return a.status === "erledigt";
    return true;
  }

  // Team: Kartenraster
  function renderTeam() {
    var grid = $("agentGrid");
    grid.innerHTML = "";
    var visible = data.agents.filter(matches);
    $("teamCount").textContent = visible.length + " von " + data.agents.length;
    if (!visible.length) {
      grid.appendChild(el("p", "empty", "Keine Agenten in dieser Ansicht."));
      return;
    }
    visible.forEach(function (a) {
      var card = el("article", "agent " + a.status);
      var top = el("div", "agent-top");
      top.appendChild(el("h3", "agent-name", a.name));
      top.appendChild(el("span", "agent-status", STATUS[a.status] || a.status));
      card.appendChild(top);
      if (a.aufgabe) card.appendChild(el("p", "agent-task", a.aufgabe));
      if (a.frist) card.appendChild(el("p", "agent-deadline",
        (a.status === "erledigt" ? "Fertig " : "Frist ") + a.frist));
      grid.appendChild(card);
    });
  }

  function renderAll() {
    $("sampleNotice").hidden = data.beispiel !== true;
    renderNeed();
    renderDone();
    renderRun();
    renderTeam();
  }

  var itemChecks = {
    text: function (value) { return typeof value === "string" && value.trim().length > 0; },
    priority: function (value) { return Object.hasOwn(PRIO, value); },
    clock: function (value) { return typeof value === "string" && /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(value); },
    nullable: function (value) { return value === null || itemChecks.text(value); },
    status: function (value) { return Object.hasOwn(STATUS, value); }
  };
  var fields = {
    "brauchtEntscheidung": {
      "agent": "text",
      "frage": "text",
      "prioritaet": "priority",
      "frist": "text"
    },
    "erledigtHeute": {
      "agent": "text",
      "ergebnis": "text",
      "uhrzeit": "clock"
    },
    "laeuft": {
      "agent": "text",
      "aufgabe": "text",
      "frist": "text",
      "blocker": "nullable"
    },
    "agents": {
      "name": "text",
      "status": "status",
      "aufgabe": "text",
      "frist": "text"
    }
  };

  function validBriefing(snapshot) {
    if (!snapshot || typeof snapshot.updatedAt !== "string" ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(snapshot.updatedAt) || !ageOf(snapshot.updatedAt)) return false;
    if (snapshot.beispiel !== undefined && typeof snapshot.beispiel !== "boolean") return false;
    return Object.entries(fields).every(function ([section, checks]) {
      return Array.isArray(snapshot[section]) && snapshot[section].every(function (item) {
        return item && Object.entries(checks).every(function ([field, check]) {
          return itemChecks[check](item[field]);
        });
      });
    });
  }

  var lastPayload;
  var loading = false;
  async function load() {
    if (loading) return;
    loading = true;
    try {
      loadError = "Briefing nicht erreichbar";
      var res = await fetch("briefing.json", { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      var payload = await res.text();
      loadError = "Briefing-Daten ungültig";
      if (payload !== lastPayload) {
        var next = JSON.parse(payload);
        if (!validBriefing(next)) throw new Error("Schema");
        data = next;
        renderAll();
        saveSnapshot();
        lastPayload = payload;
      }
      loadError = "";
    } catch (error) {
      // Bei einem Fehler bleibt der letzte lesbare Stand sichtbar.
    } finally {
      loading = false;
      renderFresh();
    }
  }

  document.querySelectorAll(".filter").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll(".filter").forEach(function (b) {
        b.classList.remove("is-active");
        b.setAttribute("aria-pressed", "false");
      });
      btn.classList.add("is-active");
      btn.setAttribute("aria-pressed", "true");
      filter = btn.getAttribute("data-filter");
      if (data) renderTeam();
    });
  });

  function applyTheme(dark) {
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    document.querySelector('meta[name="theme-color"]').content = dark ? "#141920" : "#f8fafc";
    $("themeToggle").setAttribute("aria-label", dark ? "Hellmodus einschalten" : "Dunkelmodus einschalten");
    $("themeIconMoon").style.display = dark ? "block" : "none";
    $("themeIconSun").style.display = dark ? "none" : "block";
    try { localStorage.setItem("ab-theme", dark ? "dark" : "light"); } catch (e) {}
  }

  $("themeToggle").addEventListener("click", function () {
    applyTheme(document.documentElement.getAttribute("data-theme") !== "dark");
  });
  applyTheme(document.documentElement.getAttribute("data-theme") === "dark");

  load();
  setInterval(load, 60000);
})();
