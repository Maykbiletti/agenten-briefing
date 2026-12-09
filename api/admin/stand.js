// Admin-Schreibendpunkt: speichert einen kompletten Briefing-Stand.
const { query, getPool } = require("../../lib/db");

function auth(req) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  return token && token === process.env.ADMIN_PASSWORD;
}

function ins(client, sql, params) {
  return client.query(sql, params);
}

module.exports = async function handler(req, res) {
  if (!auth(req)) {
    res.status(401).json({ error: "Nicht angemeldet" });
    return;
  }
  if (req.method !== "POST") {
    res.status(405).json({ error: "Nur POST erlaubt" });
    return;
  }
  const body = req.body || {};
  const updatedAt = body.updatedAt || new Date().toISOString();
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const b = await client.query(
      "INSERT INTO briefing (key, updated_at, beispiel) VALUES ('current', $1, $2) RETURNING id",
      [updatedAt, body.beispiel === true]
    );
    const id = b.rows[0].id;

    for (const it of body.brauchtEntscheidung || []) {
      await ins(client, "INSERT INTO entscheidungen (briefing_id, agent, frage, prioritaet, frist) VALUES ($1,$2,$3,$4,$5)", [id, it.agent, it.frage, it.prioritaet, it.frist || null]);
    }
    for (const it of body.erledigtHeute || []) {
      await ins(client, "INSERT INTO erledigt (briefing_id, agent, ergebnis, uhrzeit) VALUES ($1,$2,$3,$4)", [id, it.agent, it.ergebnis, it.uhrzeit || null]);
    }
    for (const it of body.laeuft || []) {
      await ins(client, "INSERT INTO laeuft (briefing_id, agent, aufgabe, frist, blocker) VALUES ($1,$2,$3,$4,$5)", [id, it.agent, it.aufgabe, it.frist || null, it.blocker || null]);
    }
    for (const it of body.agents || []) {
      await ins(client, "INSERT INTO agents (briefing_id, name, status, aufgabe, frist) VALUES ($1,$2,$3,$4,$5)", [id, it.name, it.status, it.aufgabe || null, it.frist || null]);
    }

    await client.query("COMMIT");
    res.json({ ok: true, id });
  } catch (err) {
    await client.query("ROLLBACK");
    res.status(500).json({ error: "Datenbankfehler" });
  } finally {
    client.release();
  }
};