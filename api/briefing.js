// Öffentlicher Endpunkt: liefert den aktuellen Briefing-Stand für das Dashboard.
const { query } = require("../lib/db");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.status(405).json({ error: "Nur GET erlaubt" });
    return;
  }
  try {
    const b = await query(
      "SELECT id, updated_at, beispiel FROM briefing ORDER BY id DESC LIMIT 1"
    );
    if (!b.rowCount) {
      res.status(404).json({ error: "Noch kein Stand vorhanden" });
      return;
    }
    const row = b.rows[0];
    const [e, er, la, ag] = await Promise.all([
      query("SELECT agent, frage, prioritaet, frist FROM entscheidungen WHERE briefing_id=$1 ORDER BY CASE prioritaet WHEN 'hoch' THEN 0 WHEN 'mittel' THEN 1 ELSE 2 END", [row.id]),
      query("SELECT agent, ergebnis, uhrzeit FROM erledigt WHERE briefing_id=$1", [row.id]),
      query("SELECT agent, aufgabe, frist, blocker FROM laeuft WHERE briefing_id=$1", [row.id]),
      query("SELECT name, status, aufgabe, frist FROM agents WHERE briefing_id=$1", [row.id])
    ]);
    res.setHeader("Cache-Control", "no-store");
    res.json({
      updatedAt: row.updated_at,
      beispiel: row.beispiel,
      brauchtEntscheidung: e.rows,
      erledigtHeute: er.rows,
      laeuft: la.rows,
      agents: ag.rows
    });
  } catch (err) {
    res.status(500).json({ error: "Datenbankfehler" });
  }
};