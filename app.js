async function loadBriefing() {
  try {
    const res = await fetch("briefing.json?t=" + Date.now());
    const data = await res.json();
    render(data);
  } catch (e) {
    document.getElementById("agentGrid").innerHTML =
      '<p class="empty">Keine Daten geladen – briefing.json prüfen.</p>';
  }
}

function render(data) {
  const dateEl = document.getElementById("dateLine");
  const today = new Date().toLocaleDateString("de-DE", {
    weekday: "long", day: "2-digit", month: "long", year: "numeric"
  });
  dateEl.textContent = today;

  document.getElementById("agentCount").textContent =
    "(" + data.agents.length + ")";
  document.getElementById("updatedAt").textContent =
    data.updatedAt + " Uhr";

  const lists = {
    doneList: data.wasLief,
    stuckList: data.wasHaengt,
    needsList: data.brauchtDich
  };
  for (const [id, items] of Object.entries(lists)) {
    const ul = document.getElementById(id);
    if (!items.length) {
      ul.innerHTML = '<li class="empty">Nichts – alles gut.</li>';
    } else {
      ul.innerHTML = items.map(function (it) {
        return "<li><b>" + it.agent + "</b>: " + it.text + "</li>";
      }).join("");
    }
  }

  const grid = document.getElementById("agentGrid");
  grid.innerHTML = data.agents.map(function (a) {
    return '<div class="agent">' +
      '<div class="name">' + a.name + "</div>" +
      '<span class="status ' + a.status + '">' + a.status + "</span>" +
      '<div class="detail">' + a.detail + "</div>" +
      "</div>";
  }).join("");
}

loadBriefing();
setInterval(loadBriefing, 60000);
