"use strict";

const sections = {
  brauchtEntscheidung: {
    title: "Braucht meine Entscheidung", item: "Entscheidung",
    labels: { agent: "Name", frage: "Konkrete Frage", prioritaet: "Priorität", frist: "Frist" }
  },
  erledigtHeute: {
    title: "Heute erledigt", item: "Ergebnis",
    labels: { agent: "Name", ergebnis: "Fertiges Ergebnis", uhrzeit: "Uhrzeit" }
  },
  laeuft: {
    title: "Läuft gerade / klemmt", item: "Aufgabe",
    labels: { agent: "Name", aufgabe: "Aufgabe", frist: "Frist", blocker: "Blocker (optional)" }
  },
  agents: {
    title: "Team", item: "Teamkarte",
    labels: { name: "Name", status: "Status", aufgabe: "Hauptaufgabe", frist: "Frist oder Abschlusszeit" }
  }
};
const form = document.getElementById("briefingForm");
const statusLine = document.getElementById("editorStatus");
const publishPanel = document.getElementById("publishPanel");
const output = document.getElementById("editorOutput");
const copyStatus = document.getElementById("copyStatus");
const groups = new Map();

function element(tag, label, className) {
  const node = document.createElement(tag);
  if (label) node.textContent = label;
  if (className) node.className = className;
  return node;
}

function addRow(group, config, values = {}) {
  const row = element("fieldset", "", "editor-row");
  row.setAttribute("aria-label", config.item);
  const fields = element("div", "", "editor-fields");
  row.append(fields);
  for (const [field, rule] of Object.entries(group.fields)) {
    const label = element("label", config.labels[field], "editor-field");
    let input;
    if (rule.enum) {
      input = element("select");
      for (const value of rule.enum) {
        const option = element("option", value === "wartet" ? "wartet auf dich" : value);
        option.value = value;
        input.append(option);
      }
    } else {
      input = element(["frage", "ergebnis", "aufgabe", "blocker"].includes(field) ? "textarea" : "input");
      if (field === "uhrzeit") input.type = "time";
      if (input.tagName === "TEXTAREA") input.rows = 2;
    }
    input.name = field;
    input.required = !Array.isArray(rule.type);
    if (values[field] != null) input.value = values[field];
    if (input.tagName === "TEXTAREA") label.classList.add("editor-field-wide");
    label.append(input);
    fields.append(label);
  }

  if (config.item === "Teamkarte") {
    row.elements.namedItem("name").readOnly = true;
  } else {
    const remove = element("button", config.item + " entfernen", "filter");
    remove.type = "button";
    remove.addEventListener("click", () => {
      const next = row.nextElementSibling;
      row.remove();
      publishPanel.hidden = true;
      (next?.querySelector("input, textarea, select") || group.addButton).focus();
    });
    fields.append(remove);
  }
  group.rows.append(row);
  return row;
}

async function readJson(path) {
  const response = await fetch(path, { cache: "no-store" });
  if (!response.ok) throw new Error(path);
  return response.json();
}

async function loadEditor() {
  try {
    const [briefing, schema] = await Promise.all([readJson("briefing.json"), readJson("briefing.schema.json")]);
    document.getElementById("exampleData").checked = briefing.beispiel === true;
    const container = document.getElementById("editorSections");
    for (const [key, config] of Object.entries(sections)) {
      const panel = element("details", "", "focus-card editor-panel");
      panel.open = key === "brauchtEntscheidung";
      const heading = element("summary", config.title);
      const rows = element("div");
      const group = { rows, fields: schema.properties[key].items.properties };
      groups.set(key, group);
      panel.append(heading, rows);
      for (const item of briefing[key]) addRow(group, config, item);
      if (key !== "agents") {
        const add = element("button", config.item + " hinzufügen", "filter");
        add.type = "button";
        group.addButton = add;
        add.addEventListener("click", () => {
          publishPanel.hidden = true;
          addRow(group, config).querySelector("input, textarea, select").focus();
        });
        panel.append(add);
      }
      container.append(panel);
    }
    statusLine.hidden = true;
    form.hidden = false;
  } catch {
    statusLine.textContent = "Briefing oder Datenformat konnte nicht geladen werden. Lade die Seite erneut.";
  }
}

form.addEventListener("input", (event) => {
  publishPanel.hidden = true;
  event.target.setCustomValidity?.("");
});
form.addEventListener("invalid", (event) => {
  const panel = event.target.closest("details");
  if (panel) panel.open = true;
}, true);
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const next = {
    updatedAt: new Date().toISOString(),
    beispiel: document.getElementById("exampleData").checked
  };
  for (const [key, group] of groups) {
    next[key] = [];
    for (const row of group.rows.children) {
      const item = {};
      for (const [field, rule] of Object.entries(group.fields)) {
        const input = row.elements.namedItem(field);
        const value = input.value.trim();
        if ((!Array.isArray(rule.type) && !value) || (rule.pattern && !new RegExp(rule.pattern).test(value))) {
          row.closest("details").open = true;
          input.setCustomValidity("Bitte fülle dieses Feld im angegebenen Format aus.");
          input.reportValidity();
          return;
        }
        item[field] = value || null;
      }
      next[key].push(item);
    }
  }
  output.value = JSON.stringify(next, null, 2) + "\n";
  copyStatus.textContent = "";
  publishPanel.hidden = false;
  document.getElementById("publishTitle").focus();
});

document.getElementById("copyBriefing").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(output.value);
    copyStatus.textContent = "Inhalt kopiert.";
  } catch {
    output.focus();
    output.select();
    copyStatus.textContent = "Der Inhalt ist ausgewählt. Kopiere ihn über dein Gerät.";
  }
});

loadEditor();
