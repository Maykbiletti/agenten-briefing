const { Pool } = require("pg");

let pool;

function getPool() {
  if (!pool) {
    const conn = process.env.POSTGRES_URL || process.env.DATABASE_URL;
    if (!conn) {
      throw new Error("Keine Datenbank-URL konfiguriert (POSTGRES_URL / DATABASE_URL).");
    }
    pool = new Pool({ connectionString: conn });
  }
  return pool;
}

async function query(text, params) {
  return getPool().query(text, params);
}

module.exports = { query, getPool };