// Login: prüft das Admin-Passwort. Stateless – jeder Schreibvorgang trägt das Token.
module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Nur POST erlaubt" });
    return;
  }
  const passwort = req.body && req.body.passwort;
  const ok = passwort && process.env.ADMIN_PASSWORD && passwort === process.env.ADMIN_PASSWORD;
  if (!ok) {
    res.status(401).json({ error: "Passwort falsch" });
    return;
  }
  res.json({ ok: true });
};