(function () {
  "use strict";

  var STATUS = { aktiv: "aktiv", wartet: "wartet auf dich", blockiert: "blockiert", erledigt: "erledigt" };
  var PRIO = { hoch: "hoch", mittel: "mittel", niedrig: "niedrig" };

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
    return { d: d, minutes: Math.floor((Date.now() - d.getTime()) / 60000) };
  }

  function renderFresh() {
    var f = ageOf(data.updatedAt);
    var box = $("freshness");
    var txt = $("freshText");
    if (!f) {
      box.setAttribute("data-fresh", "stale");
      txt.textContent = "Stand unbekannt – updatedAt in briefing.json prüfen";
      return;
    }
    var date = f.d.toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" });
    var time = f.d.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
    var key = f.minutes <= 60 ? "ok" : (f.minutes <= 180 ? "warn" : "stale");
    var note = key === "ok" ? "aktuell" : (key === "warn" ? "älter als 1 Std." : "älter als 3 Std.");
    box.setAttribute("data-fresh", key);
    txt.textContent = "Stand " + date + " · " + time + " Uhr · " + note;
  }

  function renderFleet() {
    var strip = $("fleetStrip");
    strip.innerHTML = "";
    var counts = {};
    data.agents.forEach(function (a) {
      counts[a.status] = (counts[a.status] || 0) + 1;
      var sq = el("span", "fleet-sq " + a.status);
      sq.title = a.name + " – " + (STATUS[a.status] || a.status);
      strip.appendChild(sq);
    });
    var parts = [];
    ["erledigt", "aktiv", "wartet", "blockiert"].forEach(function (s) {
      if (counts[s]) parts.push(counts[s] + " " + STATUS[s]);
    });
    $("fleetMeta").textContent = data.agents.length + " Agenten · " + parts.join(" · ");
  }

  function renderNeed() {
    var items = data.brauchtEntscheidung || [];
    $("needCount").textContent = String(items.length);
    var list = $("needList");
    list.innerHTML = "";
    if (!items.length) {
      list.appendChild(el("li", "empty", "Nichts offen – du bist gerade nicht gefragt."));
      return;
    }
    items.forEach(function (it) {
      var li = el("li", "need-item");
      li.appendChild(el("div", "who", "von " + it.agent));
      li.appendChild(el("div", "question", it.frage));
      var meta = el("div", "meta");
      if (it.prioritaet) {
        meta.appendChild(el("span", "prio-sq " + (PRIO[it.prioritaet] ? it.prioritaet : "niedrig")));
        meta.appendChild(document.createTextNode("Priorität " + (PRIO[it.prioritaet] || it.prioritaet)));
      }
      if (it.frist) {
        meta.appendChild(el("span", "sep", "·"));
        meta.appendChild(document.createTextNode("bis " + it.frist));
      }
      li.appendChild(meta);
      list.appendChild(li);
    });
  }

  function renderDone() {
    var items = data.erledigtHeute || [];
    var list = $("doneList");
    list.innerHTML = "";
    if (!items.length) {
      list.appendChild(el("li", "empty", "Heute noch nichts erledigt."));
      return;
    }
    items.forEach(function (it) {
      var li = el("li", "row-item");
      if (it.uhrzeit) li.appendChild(el("span", "time", it.uhrzeit + " Uhr"));
      var body = el("div");
      body.appendChild(el("span", "who", it.agent));
      body.appendChild(document.createTextNode(" · " + it.ergebnis));
      li.appendChild(body);
      list.appendChild(li);
    });
  }

  function renderRun() {
    var items = data.laeuft || [];
    var list = $("runList");
    list.innerHTML = "";
    if (!items.length) {
      list.appendChild(el("li", "empty", "Nichts läuft gerade."));
      return;
    }
    items.forEach(function (it) {
      var li = el("li", "row-item");
      var body = el("div");
      body.appendChild(el("span", "who", it.agent));
      body.appendChild(document.createTextNode(" · " + it.aufgabe));
      if (it.frist || it.blocker) {
        var sub = el("div", "sub");
        if (it.frist) sub.appendChild(document.createTextNode("Frist " + it.frist));
        if (it.blocker) {
          if (it.frist) sub.appendChild(document.createTextNode(" · "));
          sub.appendChild(el("span", "blocker", "Blocker: " + it.blocker));
        }
        body.appendChild(sub);
      }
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

  function renderTeam() {
    var grid = $("agentGrid");
    grid.innerHTML = "";
    var visible = data.agents.filter(matches);
    $("teamCount").textContent = visible.length + " von " + data.agents.length + " Agenten";
    if (!visible.length) {
      grid.appendChild(el("p", "empty", "Keine Agenten in dieser Ansicht."));
      return;
    }
    visible.forEach(function (a) {
      var card = el("article", "agent");
      var top = el("div", "agent-top");
      top.appendChild(el("span", "agent-name", a.name));
      var st = el("span", "agent-status");
      st.appendChild(el("span", "sq " + a.status));
      st.appendChild(document.createTextNode(STATUS[a.status] || a.status));
      top.appendChild(st);
      card.appendChild(top);
      if (a.aufgabe) card.appendChild(el("p", "agent-task", a.aufgabe));
      if (a.frist) card.appendChild(el("p", "agent-frist", "Frist " + a.frist));
      grid.appendChild(card);
    });
  }

  function renderAll() {
    renderFresh();
    renderFleet();
    renderNeed();
    renderDone();
    renderRun();
    renderTeam();
  }

  async function load() {
    try {
      var res = await fetch("briefing.json?t=" + Date.now());
      if (!res.ok) throw new Error("HTTP " + res.status);
      data = await res.json();
      if (!data || !Array.isArray(data.agents)) throw new Error("Schema");
      renderAll();
    } catch (e) {
      $("freshness").setAttribute("data-fresh", "stale");
      $("freshText").textContent = "briefing.json nicht erreichbar – wird erneut geladen";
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
      renderTeam();
    });
  });

  function applyTheme(dark) {
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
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
