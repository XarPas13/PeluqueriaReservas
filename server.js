// server.js - API principal
require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const { DateTime, Interval } = require('luxon');
const basicAuth = require('express-basic-auth');

const db = require('./db');

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

const PORT = process.env.PORT || 3000;
const TIMEZONE = process.env.TIMEZONE || 'Europe/Madrid';
const SLOT_MINUTES = parseInt(process.env.SLOT_MINUTES || '30', 10);

// BARBERS: lista de nombres separados por coma. Ej: "Alicia,Beto,Carla,Diego,Elena"
const BARBERS = (process.env.BARBERS || 'Alicia,Beto,Carla,Diego,Elena')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

// Por compatibilidad con versiones antiguas, MAX_PER_SLOT por defecto será el número de peluqueros
const MAX_PER_SLOT = parseInt(process.env.MAX_PER_SLOT || String(BARBERS.length || 4), 10);

// Admin credentials
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASS || 'adminpass';

// Util: generar slots para una fecha
function generateSlotsForDate(dateISO) {
  // dateISO: YYYY-MM-DD
  const dt = DateTime.fromISO(dateISO, { zone: TIMEZONE });
  const weekday = dt.weekday; // 1=Mon .. 7=Sun

  if (weekday === 7) return []; // domingo cerrado

  let ranges = [];
  if (weekday >= 1 && weekday <= 5) {
    // Lunes a Viernes: 10:00-14:00 y 16:00-20:00
    ranges.push({ start: dt.set({ hour: 10, minute: 0 }), end: dt.set({ hour: 14, minute: 0 }) });
    ranges.push({ start: dt.set({ hour: 16, minute: 0 }), end: dt.set({ hour: 20, minute: 0 }) });
  } else if (weekday === 6) {
    // Sábado: 9:00-15:00
    ranges.push({ start: dt.set({ hour: 9, minute: 0 }), end: dt.set({ hour: 15, minute: 0 }) });
  }

  const slots = [];
  for (const r of ranges) {
    let cursor = r.start;
    while (cursor.plus({ minutes: SLOT_MINUTES }) <= r.end) {
      slots.push(cursor.toFormat('HH:mm'));
      cursor = cursor.plus({ minutes: SLOT_MINUTES });
    }
  }
  return slots;
}

// Util: comprobar si una fecha es pasada (comparando en TIMEZONE)
function isDateBeforeToday(dateISO) {
  const today = DateTime.now().setZone(TIMEZONE).startOf('day');
  const dt = DateTime.fromISO(dateISO, { zone: TIMEZONE }).startOf('day');
  return dt < today;
}

// Endpoint: obtener slots y ocupación para una fecha
app.get('/api/slots', (req, res) => {
  const date = req.query.date; // YYYY-MM-DD
  if (!date) return res.status(400).json({ error: 'date required YYYY-MM-DD' });

  try {
    if (isDateBeforeToday(date)) return res.status(400).json({ error: 'No se pueden seleccionar fechas pasadas' });
    const slots = generateSlotsForDate(date);

    // Contar reservas por slot
    db.all(
      `SELECT time, COUNT(*) AS count FROM reservations WHERE date = ? GROUP BY time`,
      [date],
      (err, rows) => {
        if (err) return res.status(500).json({ error: 'db error' });
        const counts = {};
        rows.forEach(r => (counts[r.time] = r.count));
        const result = slots.map(s => ({
          time: s,
          capacity: MAX_PER_SLOT,
          booked: counts[s] ? parseInt(counts[s], 10) : 0,
          available: Math.max(0, MAX_PER_SLOT - (counts[s] ? parseInt(counts[s], 10) : 0))
        }));
        res.json({ date, slots: result });
      }
    );
  } catch (e) {
    res.status(500).json({ error: 'server error' });
  }
});

// Endpoint: crear reserva
app.post('/api/reservations', (req, res) => {
  const { name, contact, date, time } = req.body;
  if (!name || !contact || !date || !time) return res.status(400).json({ error: 'name, contact, date, time son obligatorios' });

  try {
    if (isDateBeforeToday(date)) return res.status(400).json({ error: 'No se pueden seleccionar fechas pasadas' });

    const slots = generateSlotsForDate(date);
    if (!slots.includes(time)) return res.status(400).json({ error: 'Hora no válida para ese día' });

    // contar reservas en ese slot
    db.get(
      `SELECT COUNT(*) AS count FROM reservations WHERE date = ? AND time = ?`,
      [date, time],
      (err, row) => {
        if (err) return res.status(500).json({ error: 'db error' });
        const count = row.count;
        if (count >= MAX_PER_SLOT) return res.status(400).json({ error: 'Slot completo' });

        // evitar duplicados exactos (mismo nombre+contact en mismo slot)
        db.get(
          `SELECT * FROM reservations WHERE date = ? AND time = ? AND name = ? AND contact = ?`,
          [date, time, name, contact],
          (err2, existing) => {
            if (err2) return res.status(500).json({ error: 'db error' });
            if (existing) return res.status(400).json({ error: 'Ya existe una reserva igual en ese slot' });

            // asignar barber: buscar ID 1..N no usado en ese slot
            db.all(
              `SELECT barber FROM reservations WHERE date = ? AND time = ?`,
              [date, time],
              (err3, rows) => {
                if (err3) return res.status(500).json({ error: 'db error' });
                const used = new Set(rows.map(r => r.barber).filter(x => x));
                let assigned = null;
                const barberCount = Math.max(1, BARBERS.length);
                for (let b = 1; b <= barberCount; b++) {
                  if (!used.has(b)) { assigned = b; break; }
                }

                const duration = SLOT_MINUTES;
                const created_at = DateTime.now().setZone(TIMEZONE).toISO();

                db.run(
                  `INSERT INTO reservations (name, contact, date, time, duration, barber, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                  [name, contact, date, time, duration, assigned, created_at],
                  function (err4) {
                    if (err4) return res.status(500).json({ error: 'db error' });
                    const id = this.lastID;
                    res.json({
                      id,
                      name,
                      contact,
                      date,
                      time,
                      duration,
                      barber: assigned
                    });
                  }
                );
              }
            );
          }
        );
      }
    );
  } catch (e) {
    res.status(500).json({ error: 'server error' });
  }
});

// Admin: listar reservas (sin estructura)
app.get('/api/admin/reservations', basicAuth({
  users: { [ADMIN_USER]: ADMIN_PASS },
  challenge: true
}), (req, res) => {
  db.all(`SELECT * FROM reservations ORDER BY date ASC, time ASC, created_at ASC`, [], (err, rows) => {
    if (err) return res.status(500).json({ error: 'db error' });
    res.json({ reservations: rows });
  });
});

// Admin: weekly view (estructura para calendario semanal)
// Query: ?date=YYYY-MM-DD (cualquier día de la semana) — devuelve la semana (Lun..Sáb) donde está la fecha
// Ahora devuelve TODAS las franjas (times) generadas por generateSlotsForDate para cada día
app.get('/api/admin/weekly', basicAuth({
  users: { [ADMIN_USER]: ADMIN_PASS },
  challenge: true
}), (req, res) => {
  const dateParam = req.query.date || DateTime.now().setZone(TIMEZONE).toISODate();
  const dt = DateTime.fromISO(dateParam, { zone: TIMEZONE });
  // calcular lunes de la semana: weekday 1 = Monday
  const monday = dt.minus({ days: dt.weekday - 1 }).startOf('day');
  const days = [];
  for (let i = 0; i < 6; i++) { // Lunes (0) .. Sábado (5)
    const d = monday.plus({ days: i });
    days.push(d.toISODate());
  }
  const start = days[0];
  const end = days[days.length - 1];

  db.all(
    `SELECT * FROM reservations WHERE date BETWEEN ? AND ? ORDER BY date ASC, time ASC, barber ASC`,
    [start, end],
    (err, rows) => {
      if (err) return res.status(500).json({ error: 'db error' });
      // organizar por día y por hora y por barber
      const byDay = {};
      for (const d of days) byDay[d] = {};
      rows.forEach(r => {
        if (!byDay[r.date]) byDay[r.date] = {};
        if (!byDay[r.date][r.time]) byDay[r.date][r.time] = {};
        byDay[r.date][r.time][String(r.barber)] = {
          id: r.id,
          name: r.name,
          contact: r.contact,
          duration: r.duration,
          created_at: r.created_at
        };
      });

      // para cada día devolver TODAS las franjas usando generateSlotsForDate
      const daysData = days.map(d => {
        const times = generateSlotsForDate(d); // <-- todas las franjas del día
        return {
          date: d,
          times: times,
          reservations: byDay[d] || {}
        };
      });

      res.json({
        weekStart: start,
        weekEnd: end,
        barbers: BARBERS, // array de nombres
        days: daysData
      });
    }
  );
});

// Admin: borrar/cancelar reserva
app.delete('/api/admin/reservations/:id', basicAuth({
  users: { [ADMIN_USER]: ADMIN_PASS },
  challenge: true
}), (req, res) => {
  const id = req.params.id;
  db.run(`DELETE FROM reservations WHERE id = ?`, [id], function (err) {
    if (err) return res.status(500).json({ error: 'db error' });
    if (this.changes === 0) return res.status(404).json({ error: 'Reserva no encontrada' });
    res.json({ success: true });
  });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});