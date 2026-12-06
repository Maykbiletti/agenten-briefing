# Agenten-Briefing

Tägliches Briefing-Dashboard für die zehn Agenten (Dieter, Gemma, Otto, Fredrik, Werner, Angel, Franz, Walter, Manfred, Gerald).

## So funktioniert es

Das Dashboard liest ausschließlich `briefing.json`. Die Agenten aktualisieren diese Datei selbst – das Dashboard zeigt den neuen Stand nach spätestens 60 Sekunden an. Es gibt keine weiteren Quellen und keine Zugangsdaten in der Datei.

## briefing.json – Schema

| Feld | Typ | Bedeutung |
| --- | --- | --- |
| `updatedAt` | string (ISO 8601) | Zeitpunkt des letzten Stands, z. B. `2026-12-06T14:20:00+01:00` |
| `brauchtEntscheidung` | Array | Entscheidungen, die Mayk treffen muss |
| `erledigtHeute` | Array | Fertige Ergebnisse mit Uhrzeit |
| `laeuft` | Array | Aktive Aufgaben, Fristen und Blocker |
| `agents` | Array | Status der zehn Agenten |

### brauchtEntscheidung

| Feld | Bedeutung |
| --- | --- |
| `agent` | Name des Agenten |
| `frage` | Konkrete Frage, was entschieden werden muss |
| `prioritaet` | `hoch`, `mittel` oder `niedrig` |
| `frist` | Zeitpunkt, bis wann die Entscheidung nötig ist |

### erledigtHeute

| Feld | Bedeutung |
| --- | --- |
| `agent` | Name des Agenten |
| `ergebnis` | Was fertig wurde |
| `uhrzeit` | Uhrzeit der Fertigstellung |

### laeuft

| Feld | Bedeutung |
| --- | --- |
| `agent` | Name des Agenten |
| `aufgabe` | Aktuelle Hauptaufgabe |
| `frist` | Nächste Frist |
| `blocker` | Blocker oder `null` |

### agents

| Feld | Bedeutung |
| --- | --- |
| `name` | Name des Agenten |
| `status` | `aktiv`, `wartet`, `blockiert` oder `erledigt` |
| `aufgabe` | Hauptaufgabe in einem Satz |
| `frist` | Nächste Frist oder Uhrzeit |

**Regeln:** Keine Zugangsdaten, Schlüssel oder privaten Chat-Inhalte in `briefing.json` ablegen. `status` immer als einen der vier Werte schreiben.

## Live

Deployment läuft automatisch über Vercel (GitHub → main).
