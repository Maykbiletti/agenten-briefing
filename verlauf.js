(function () {
  "use strict";

  var STATUS = { aktiv: "aktiv", wartet: "wartet auf dich", blockiert: "blockiert", erledigt: "erledigt" };
  var PRIO = { hoch: "hoch", mittel: "mittel", niedrig: "niedrig" };

  function $(id) { return document.getElementById(id); }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  var dayFormat = new Intl.DateTimeFormat("de-AT", {
    timeZone: "Europe/Vienna", weekday: "long", day: "2-digit", month: "long", year: "numeric"
  });
  var standFormat = new Intl.DateTimeFormat("de-AT", {
    timeZone: "Europe/Vienna", dateStyle: "short", timeStyle: "short"
  });

  function parseDate(key) {
    var d = new Date(key + "T12:00:00+01:00");
    return isNaN(d.getTime()) ? null : d;
  }

  var entries = [];

  function loadDeviceEntries() {
    try {
      var store = JSON.parse(localStorage.getItem("ab-hist") || "{}");
      return Object.keys(store).map(function (k) {
        var v = store[k];
        if (!v || !v.briefing) return null;
        return { date: k, source: "gerät", updatedAt: v.updatedAt, beispiel: v.beispiel === true, briefing: v.briefing };
      }).filter(Boolean);
    } catch (e) { return []; }
  }

  async function loadRepoEntries() {
    try {
      var res = await fetch("archive/index.json", { cache: "no-store" });
      if (!res.ok) return [];
      var idx = await res.json();
      if (!Array.isArray(idx)) return [];
      return idx
        .filter(function (e) { return e && typeof e.date === "string" && typeof e.file === "string"; })
        .map(function (e) {
          return { date: e.date, source: "repo", file: e.file, updatedAt: null, beispiel: false, briefing: null };
        });
    } catch (e) { return []; }
  }

  function summarize(b) {
    return {
      done: (b.erledigtHeute || []).length,
      need: (b.brauchtEntscheidung || []).length,
      run: (b.laeuft || []).length,
      team: (b.agents || []).length,
      finished: (b.agents || []).filter(function (a) { return a.status === "erledigt"; }).length
    };
  }

  function renderList() {
    var list = $("archList");
    list.innerHTML = "";
    $("archEmpty").hidden = entries.length > 0;
    $("archCount").textContent = entries.length
      ? entries.length + (entries.length === 1 ? " Tag" : " Tage") : "";
    if (!entries.length) return;
    entries.forEach(function (e) {
      var d = parseDate(e.date);
      if (!d) return;
      var card = el("button", "arch-item", null);
      card.type = "button";
      var top = el("div", "arch-item-top");
      top.appendChild(el("span", "arch-item-date", dayFormat.format(d)));
      top.appendChild(el("span", "arch-item-badge arch-item-badge-" + e.source,
        e.source === "repo" ? "Tagesarchiv" : "Dieses Gerät"));
      card.appendChild(top);
      var meta = el("div", "arch-item-meta");
      if (e.updatedAt) {
        meta.appendChild(el("span", null, "Stand " + standFormat.format(new Date(e.updatedAt)) + " Uhr"));
      } else {
        meta.appendChild(el("span", null, "Tagesarchiv im Repository"));
      }
      if (e.briefing) {
        var s = summarize(e.briefing);
        meta.appendChild(el("span", null,
          s.done + " erledigt · " + s.need + " Entscheidung" + (s.need === 1 ? "" : "en") +
          " · " + s.run + " läuft · " + s.finished + "/" + s.team + " fertig"));
      }
      card.appendChild(meta);
      card.appendChild(el("span", "arch-item-open", "Stand öffnen →"));
      card.addEventListener("click", function () { openDay(e); });
      list.appendChild(card);
    });
  }

  function buildNeedCard(b) {
    var card = el("article", "focus-card focus-card-decision");
    var head = el("div", "focus-head");
    head.appendChild(el("h2", "focus-title", "Brauchte deine Entscheidung"));
    var items = b.brauchtEntscheidung || [];
    head.appendChild(el("span", "focus-count" + (items.length ? "" : " is-zero"), String(items.length)));
    card.appendChild(head);
    if (!items.length) { card.appendChild(el("p", "focus-empty", "Nichts offen.")); return card; }
    var list = el("ul", "need-list");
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
    card.appendChild(list);
    return card;
  }

  function buildDoneCard(b) {
    var card = el("article", "focus-card focus-card-done");
    var head = el("div", "focus-head");
    head.appendChild(el("h2", "focus-title", "Heute erledigt"));
    card.appendChild(head);
    var items = (b.erledigtHeute || []).slice().sort(function (x, y) {
      return (y.uhrzeit || "").localeCompare(x.uhrzeit || "");
    });
    if (!items.length) { card.appendChild(el("p", "empty", "An diesem Tag nichts erledigt.")); return card; }
    var list = el("ul", "feed");
    items.forEach(function (it) {
      var li = el("li", "feed-item");
      if (it.uhrzeit) li.appendChild(el("span", "feed-time", it.uhrzeit));
      var body = el("div", "feed-body");
      body.appendChild(el("span", "feed-who", it.agent));
      body.appendChild(el("div", "feed-txt", it.ergebnis));
      li.appendChild(body);
      list.appendChild(li);
    });
    card.appendChild(list);
    return card;
  }

  function buildRunCard(b) {
    var card = el("article", "focus-card focus-card-running");
    var head = el("div", "focus-head");
    head.appendChild(el("h2", "focus-title", "Läuft gerade / klemmte"));
    card.appendChild(head);
    var items = (b.laeuft || []).slice().sort(function (x, y) {
      return Number(Boolean(y.blocker)) - Number(Boolean(x.blocker));
    });
    if (!items.length) { card.appendChild(el("p", "empty", "Nichts lief an diesem Tag.")); return card; }
    var list = el("ul", "feed");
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
    card.appendChild(list);
    return card;
  }

  function renderDay(b, e) {
    $("sampleNotice").hidden = b.beispiel !== true;
    var d = parseDate(e.date);
    $("dayTitle").textContent = d ? dayFormat.format(d) : e.date;
    var metaText = e.updatedAt ? "Stand " + standFormat.format(new Date(e.updatedAt)) + " Uhr" : "Tagesarchiv";
    if (e.source === "repo") metaText += " · aus dem Repository";
    $("dayMeta").textContent = metaText;

    var box = $("dayContent");
    box.innerHTML = "";

    var focus = el("section", "focus day-focus");
    focus.appendChild(buildNeedCard(b));
    focus.appendChild(buildDoneCard(b));
    focus.appendChild(buildRunCard(b));
    box.appendChild(focus);

    var roster = el("section", "roster");
    var head = el("div", "roster-head");
    head.appendChild(el("h2", "sec-title", "Team"));
    var s = summarize(b);
    head.appendChild(el("span", "roster-count", s.finished + " von " + s.team + " erledigt"));
    roster.appendChild(head);
    var grid = el("div", "roster-grid");
    (b.agents || []).forEach(function (a) {
      var card = el("article", "agent " + a.status);
      var top = el("div", "agent-top");
      top.appendChild(el("h3", "agent-name", a.name));
      top.appendChild(el("span", "agent-status", STATUS[a.status] || a.status));
      card.appendChild(top);
      if (a.aufgabe) card.appendChild(el("p", "agent-task", a.aufgabe));
      if (a.frist) {
        card.appendChild(el("p", "agent-deadline",
          (a.status === "erledigt" ? "Fertig " : "Frist ") + a.frist));
      }
      grid.appendChild(card);
    });
    roster.appendChild(grid);
    box.appendChild(roster);
  }

  async function openDay(e) {
    var b = e.briefing;
    if (!b && e.file) {
      try {
        var res = await fetch("archive/" + e.file, { cache: "no-store" });
        if (!res.ok) throw new Error("HTTP " + res.status);
        b = await res.json();
        e.briefing = b;
        e.updatedAt = b.updatedAt || null;
        e.beispiel = b.beispiel === true;
      } catch (err) {
        $("dayMeta").textContent = "Tagesarchiv konnte nicht geladen werden.";
        return;
      }
    }
    if (!b) return;
    $("archSection").hidden = true;
    $("dayView").hidden = false;
    renderDay(b, e);
    window.scrollTo(0, 0);
  }

  $("dayBack").addEventListener("click", function () {
    $("dayView").hidden = true;
    $("archSection").hidden = false;
    window.scrollTo(0, 0);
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

  (async function init() {
    var device = loadDeviceEntries();
    var repo = await loadRepoEntries();
    var repoDates = {};
    repo.forEach(function (r) { repoDates[r.date] = true; });
    entries = device.filter(function (e) { return !repoDates[e.date]; }).concat(repo);
    entries.sort(function (a, b) { return b.date.localeCompare(a.date); });
    renderList();
  })();
})();
