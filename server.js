// Endpoint admin: semana completa (Lunes → Sábado) con franjas y reservas por peluquero
app.get('/api/admin/weekly', basicAuth({
  users: { [ADMIN_USER]: ADMIN_PASS },
  challenge: true
}), (req, res) => {
  const date = req.query.date;
  if (!date) return res.status(400).json({ error: 'date required YYYY-MM-DD' });

  try {
    const dt = DateTime.fromISO(date, { zone: TIMEZONE });
    const monday = dt.minus({ days: dt.weekday - 1 }).startOf('day');
    const days = [];
    for (let i = 0; i < 6; i++) { // Lunes..Sábado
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

        // organizar por día → hora → barberId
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

        // devolver todas las franjas por día usando generateSlotsForDate
        const daysData = days.map(d => ({
          date: d,
          times: generateSlotsForDate(d),
          reservations: byDay[d] || {}
        }));

        res.json({
          weekStart: start,
          weekEnd: end,
          barbers: BARBERS, // array de nombres desde la configuración del servidor
          days: daysData
        });
      }
    );
  } catch (e) {
    res.status(500).json({ error: 'server error' });
  }
});