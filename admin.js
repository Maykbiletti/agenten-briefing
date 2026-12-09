(function () {
  "use strict";
  var token = null;

  var STATUS = ["aktiv", "wartet", "blockiert", "erledigt"];
  var PRIO = ["hoch", "mittel", "niedrig"];

  function $(id) { return document.getElementById(id); }
  function msg(text, ok) {
    $("msgBox").innerHTML = "<p class='msg " + (ok ? "ok" : "err") + "'>" + text + "</p>";
  }

  function api(url, opts) {
    opts = opts || {};
    opts.headers = opts.headers || {};
    if (token) opts.headers["Authorization"] = "Bearer " + token;
    if (opts.body && typeof opts.body !== "string") {
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(opts.body);
    }
    return fetch(url, opts).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok) throw new Error(j.error || "Fehler");
        return j;
      });
    });
  }

  function itemBox(data, build, save, remove) {
    var box = document.createElement("div");
    box.className = "item";
    build(box, data);
    var del = document.createElement("button");
    del.className = "del";
    del.textContent = "×";
    del.type = "button";
    del.addEventListener("click", function () { box.remove(); });
    box.appendChild(del);
    return box;
  }

  function addToList(container, data, build, save, remove) {
    var box = itemBox(data || {}, build, save, remove);
    container.appendChild(box);
  }

  function field(label, value, type) {
    var l = document.createElement("label");
    l.textContent = label;
    var inp = document.createElement(type === "select" ? "select" : "input");
    if (type === "select") {
      (value.options || []).forEach(function (o) {
        var opt = document.createElement("option");
        opt.value = o; opt.textContent = o;
        if (o === value.value) opt.selected = true;
        inp.appendChild(opt);
      });
    } else {
      inp.value = value.value || "";
    }
    l.appendChild(inp);
    return l;
  }

  // Sektionen aufbauen
  var need = $("needItems"), done = $("doneItems"), run = $("runItems"), agents = $("agentItems");

  function addNeedRow(d) {
    addToList(need, d, function (box, data) {
      box.appendChild(field("Agent", { value: data.agent }, "input"));
      box.appendChild(field("Frage", { value: data.frage }, "input"));
      box.appendChild(field("Priorität", { value: data.prioritaet, options: PRIO }, "select"));
      box.appendChild(field("Frist", { value: data.frist }, "input"));
    });
  }
  function addDoneRow(d) {
    addToList(done, d, function (box, data) {
      box.appendChild(field("Agent", { value: data.agent }, "input"));
      box.appendChild(field("Ergebnis", { value: data.ergebnis }, "input"));
      box.appendChild(field("Uhrzeit", { value: data.uhrzeit }, "input"));
    });
  }
  function addRunRow(d) {
    addToList(run, d, function (box, data) {
      box.appendChild(field("Agent", { value: data.agent }, "input"));
      box.appendChild(field("Aufgabe", { value: data.aufgabe }, "input"));
      box.appendChild(field("Frist", { value: data.frist }, "input"));
      box.appendChild(field("Blocker", { value: data.blocker }, "input"));
    });
  }
  function addAgentRow(d) {
    addToList(agents, d, function (box, data) {
      box.appendChild(field("Name", { value: data.name }, "input"));
      box.appendChild(field("Status", { value: data.status, options: STATUS }, "select"));
      box.appendChild(field("Aufgabe", { value: data.aufgabe }, "input"));
      box.appendChild(field("Frist", { value: data.frist }, "input"));
    });
  }

  $("addNeed").addEventListener("click", function () { addNeedRow({}); });
  $("addDone").addEventListener("click", function () { addDoneRow({}); });
  $("addRun").addEventListener("click", function () { addRunRow({}); });
  $("addAgent").addEventListener("click", function () { addAgentRow({}); });

  function collectRows(container) {
    return Array.prototype.map.call(container.querySelectorAll(".item"), function (item) {
      var out = {};
      item.querySelectorAll("input, select").forEach(function (inp) {
        if (inp.type === "checkbox") return;
        out[inp.previousSibling.textContent.replace(/:/, "")] = inp.value;
      });
      return out;
    });
  }

  $("loginBtn").addEventListener("click", function () {
    api("/api/admin/login", {
      method: "POST",
      body: { passwort: $("passwort").value }
    }).then(function () {
      token = $("passwort").value;
      $("loginBox").hidden = true;
      $("editBox").hidden = false;
      addNeedRow({}); addDoneRow({}); addRunRow({}); addAgentRow({});
    }).catch(function () {
      $("loginErr").hidden = false;
    });
  });

  $("saveBtn").addEventListener("click", function () {
    var payload = {
      updatedAt: new Date().toISOString(),
      beispiel: $("beispiel").checked,
      brauchtEntscheidung: collectRows(need),
      erledigtHeute: collectRows(done),
      laeuft: collectRows(run),
      agents: collectRows(agents)
    };
    api("/api/admin/stand", { method: "POST", body: payload })
      .then(function () { msg("Stand gespeichert.", true); })
      .catch(function (e) { msg(e.message, false); });
  });
})();