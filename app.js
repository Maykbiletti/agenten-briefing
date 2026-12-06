(function () {
  "use strict";

  var STATUS_LABEL = { aktiv: "aktiv", wartet: "wartet auf dich", blockiert: "blockiert", erledigt: "erledigt" };
  var PRIORITY_LABEL = { hoch: "hoch", mittel: "mittel", niedrig: "niedrig" };

  var lastData = null;
  var currentFilter = "alle";

  function $(id) { return document.getElementById(id); }

  function make(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function parseStand(iso) {
    var d = new Date(iso);
    return isNaN(d.getTime()) ? null : d;
  }

  function freshness(d) {
    var minutes = Math.floor((Date.now() - d.getTime()) / 60000);
    if (minutes <= 60) return "ok";
    if (minutes <= 180) return "warn";
    return "stale";
  }

  function renderStand(data) {
    var d = parseStand(data.updatedAt);
    var stand = $("stand");
    var text = $("standText");
    if (!d) {
      stand.setAttribute("data-fresh", "stale");
      text.textContent = "Stand unbekannt – updatedAt in briefing.json prüfen.";
      return;
    }
    var date = d.toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" });
    var time = d.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
    var f = freshness(d);
    stand.setAttribute("data-fresh", f);
    var label = f === "ok" ? "aktuell" : (f === "warn" ? "älter als 1 Std." : "älter als 3 Std.");
    text.textContent = "Stand: " + date + ", " + time + " Uhr · " + label;
  }

  function renderList(listEl, countEl, items, buildItem, emptyText) {
    listEl.innerHTML = "";
    countEl.textContent = String(items.length);
    if (!items.length) {
      listEl.appendChild(make("li", "empty", emptyText));
      return;
    }
    items.forEach(function (it) { listEl.appendChild(buildItem(it)); });
  }

  function buildNeed(it) {
    var li = make("li");
    li.appendChild(make("div", "item-agent", it.agent));
    li.appendChild(make("p", "item-text", it.frage));
    var meta = make("div", "item-meta");
    if (it.prioritaet) {
      meta.appendChild(make("span", "tag " + it.prioritaet, "Priorität: " + (PRIORITY_LABEL[it.prioritaet] || it.prioritaet)));
    }
    if (it.frist) meta.appendChild(make("span", "tag frist", "bis " + it.frist));
    li.appendChild(meta);
    return li;
  }

  function buildDone(it) {
    var li = make("li");
    li.appendChild(make("div", "item-agent", it.agent));
    li.appendChild(make("p", "item-text", it.ergebnis));
    if (it.uhrzeit) {
      var meta = make("div", "item-meta");
      meta.appendChild(make("span", "tag frist", "um " + it.uhrzeit + " Uhr"));
      li.appendChild(meta);
    }
    return li;
  }

  function buildRun(it) {
    var li = make("li");
    li.appendChild(make("div", "item-agent", it.agent));
    li.appendChild(make("p", "item-text", it.aufgabe));
    var meta = make("div", "item-meta");
    if (it.frist) meta.appendChild(make("span", "tag frist", "Frist: " + it.frist));
    if (it.blocker) meta.appendChild(make("span", "tag blocker", "Blocker: " + it.blocker));
    li.appendChild(meta);
    return li;
  }

  function filterMatches(a) {
    if (currentFilter === "braucht") return a.status === "wartet";
    if (currentFilter === "laeuft") return a.status === "aktiv" || a.status === "blockiert";
    if (currentFilter === "erledigt") return a.status === "erledigt";
    return true;
  }

  function renderAgents() {
    var grid = $("agentGrid");
    grid.innerHTML = "";
    var visible = lastData.agents.filter(filterMatches);
    $("teamCount").textContent = visible.length + " von " + lastData.agents.length + " Agenten";
    if (!visible.length) {
      grid.appendChild(make("p", "empty", "Keine Agenten in dieser Ansicht."));
      return;
    }
    visible.forEach(function (a) {
      var card = make("article", "agent-card");
      var top = make("div", "agent-top");
      top.appendChild(make("span", "agent-name", a.name));
      top.appendChild(make("span", "badge " + a.status, STATUS_LABEL[a.status] || a.status));
      card.appendChild(top);
      if (a.aufgabe) card.appendChild(make("p", "agent-task", a.aufgabe));
      if (a.frist) {
        var dl = make("div", "agent-deadline");
        dl.appendChild(make("span", "dl-label", "Frist"));
        dl.appendChild(make("span", "dl-value", a.frist));
        card.appendChild(dl);
      }
      grid.appendChild(card);
    });
  }

  function render(data) {
    lastData = data;
    renderStand(data);
    renderList($("needList"), $("needCount"), data.brauchtEntscheidung || [], buildNeed, "Nichts – du bist aktuell nicht gefragt.");
    renderList($("doneList"), $("doneCount"), data.erledigtHeute || [], buildDone, "Heute noch nichts erledigt.");
    renderList($("runList"), $("runCount"), data.laeuft || [], buildRun, "Nichts läuft gerade.");
    renderAgents();
  }

  async function load() {
    try {
      var res = await fetch("briefing.json?t=" + Date.now());
      if (!res.ok) throw new Error("HTTP " + res.status);
      render(await res.json());
    } catch (e) {
      $("stand").setAttribute("data-fresh", "stale");
      $("standText").textContent = "briefing.json nicht erreichbar – wird erneut geladen.";
    }
  }

  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem("ab-theme"); } catch (e) { /* ok */ }
    applyTheme(saved ? saved === "dark" : true);
  }

  function applyTheme(dark) {
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    $("themeIconMoon").style.display = dark ? "block" : "none";
    $("themeIconSun").style.display = dark ? "none" : "block";
    try { localStorage.setItem("ab-theme", dark ? "dark" : "light"); } catch (e) { /* ok */ }
  }

  document.querySelectorAll(".filter").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll(".filter").forEach(function (b) {
        b.classList.remove("is-active");
        b.setAttribute("aria-pressed", "false");
      });
      btn.classList.add("is-active");
      btn.setAttribute("aria-pressed", "true");
      currentFilter = btn.getAttribute("data-filter");
      renderAgents();
    });
  });

  $("themeToggle").addEventListener("click", function () {
    applyTheme(document.documentElement.getAttribute("data-theme") !== "dark");
  });

  initTheme();
  load();
  setInterval(load, 60000);
})();
