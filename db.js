// db.js - inicializa SQLite y exporta la conexión
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const DB_FILE = process.env.DB_FILE || path.join(__dirname, 'data', 'reservas.db');

// Asegurar carpeta data
const dir = path.dirname(DB_FILE);
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

const db = new sqlite3.Database(DB_FILE);

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS reservations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      contact TEXT NOT NULL,
      date TEXT NOT NULL,       -- YYYY-MM-DD
      time TEXT NOT NULL,       -- HH:mm (start)
      duration INTEGER NOT NULL,
      barber INTEGER,           -- 1..4, asignado automáticamente
      created_at TEXT NOT NULL
    )
  `);
});

module.exports = db;