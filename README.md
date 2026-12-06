# Agenten-Briefing

Tägliches Briefing-Dashboard für die zehn Agenten (Dieter, Gemma, Otto, Fredrik, Werner, Angel, Franz, Walter, Manfred, Gerald).

## So funktioniert es

Das Dashboard lädt `briefing.json` beim Öffnen und fragt die bereitgestellte Datei jede Minute erneut ab. Ein Update im Repository erscheint nach dem Deployment beim nächsten erfolgreichen Abruf. Bei einem Ladefehler bleibt der letzte gültige Stand mit einem Hinweis sichtbar. Die Uhrzeit in der Kopfzeile gilt für Wien. Ab mehr als 60 Minuten wird der Stand gelb, ab mehr als 180 Minuten rot.

Die mitgelieferte Datei enthält gekennzeichnete Beispieldaten. Beim Umstieg auf freigegebene Daten `beispiel` auf `false` setzen oder das Feld weglassen.

## Briefing befüllen

Über **Briefing bearbeiten** lassen sich Entscheidungen, Ergebnisse, laufende Aufgaben und die zehn Teamkarten bearbeiten. **Veröffentlichung vorbereiten** erzeugt die vollständige Datei samt Zeitstempel. Kopiere den Inhalt, öffne über **Datei auf GitHub öffnen** den GitHub-Editor und speichere ihn mit **Commit changes** auf `main`. Wenn zwischenzeitlich ein Bot veröffentlicht hat, prüfe seinen Stand vor dem Ersetzen der Datei.

## Datenformat

Vor dem Commit die gesamte Datei gegen [`briefing.schema.json`](briefing.schema.json) prüfen und `updatedAt` auf den tatsächlichen Zeitpunkt des veröffentlichten Stands setzen. `erledigtHeute` bei jedem Update für den aktuellen Kalendertag in Wien erzeugen. Das Statusfeld und die Fokuslisten aus demselben Stand ableiten.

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

**Regeln:** Das Repository ist öffentlich. Nur öffentlich freigegebene Inhalte in `briefing.json` ablegen. Zugangsdaten, Schlüssel und private Chat-Inhalte gehören nicht in die Datei. `status` immer als einen der vier Werte schreiben.

## Verlauf & Tagesarchiv

Beim Laden speichert das Dashboard automatisch einen Stand pro Kalendertag (Zeitzone Wien) im Browser des Geräts – die letzten 90 Tage. Die Seite **Verlauf** (`verlauf.html`) listet alle gespeicherten Tage mit Kurzübersicht und öffnet den vollständigen Stand des Tages (Fokus-Karten und Team). Einträge sind mit ihrer Quelle gekennzeichnet: „Dieses Gerät“ (Browser-Schnappschuss) oder „Tagesarchiv“ (Repository).

Für dauerhafte Archive können die Bots pro Tag eine Datei ins Repository legen:

- `archive/YYYY-MM-DD.json` – vollständiger Briefing-Stand des Tages (gleiches Schema wie `briefing.json`)
- `archive/index.json` – Liste der verfügbaren Tage: `[{"date":"2026-12-06","file":"2026-12-06.json"}]`

Repository-Einträge haben Vorrang vor gleichnamigen Geräte-Schnappschüssen. Es gelten dieselben Regeln wie bei `briefing.json`: nur öffentlich freigegebene Inhalte, keine Zugangsdaten, Schlüssel oder privaten Chat-Inhalte.

## Live

Deployment läuft automatisch über Vercel (GitHub → main).
