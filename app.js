// frontend JS
const dateInput = document.getElementById('date');
const slotsSection = document.getElementById('slots-section');
const slotsDiv = document.getElementById('slots');
const formSection = document.getElementById('form-section');
const reserveForm = document.getElementById('reserve-form');
const selectedDateSpan = document.getElementById('selected-date');
const selectedTimeSpan = document.getElementById('selected-time');
const slotTimeInput = document.getElementById('slot-time');
const reserveMsg = document.getElementById('reserve-msg');
const cancelReserveBtn = document.getElementById('cancel-reserve');

function setMinDate() {
  const today = new Date();
  const iso = today.toISOString().slice(0,10);
  dateInput.min = iso;
  dateInput.value = iso;
}
setMinDate();

async function loadSlotsFor(date) {
  slotsDiv.innerHTML = 'Cargando...';
  try {
    const res = await fetch(`/api/slots?date=${date}`);
    if (!res.ok) {
      const err = await res.json();
      slotsDiv.innerHTML = `<p style="color:red">${err.error || 'Error'}</p>`;
      slotsSection.style.display = 'block';
      formSection.style.display = 'none';
      return;
    }
    const data = await res.json();
    if (data.slots.length === 0) {
      slotsDiv.innerHTML = '<p>No hay horario disponible (día cerrado).</p>';
      slotsSection.style.display = 'block';
      formSection.style.display = 'none';
      return;
    }
    slotsDiv.innerHTML = '';
    data.slots.forEach(s => {
      const el = document.createElement('div');
      el.className = 'slot' + (s.available === 0 ? ' full' : '');
      el.innerHTML = `<strong>${s.time}</strong><br/>${s.available} libres`;
      if (s.available > 0) {
        el.addEventListener('click', () => selectSlot(date, s.time));
      }
      slotsDiv.appendChild(el);
    });
    slotsSection.style.display = 'block';
    formSection.style.display = 'none';
  } catch (e) {
    slotsDiv.innerHTML = '<p style="color:red">Error de red</p>';
  }
}

function selectSlot(date, time) {
  selectedDateSpan.textContent = date;
  selectedTimeSpan.textContent = time;
  slotTimeInput.value = time;
  formSection.style.display = 'block';
  reserveMsg.textContent = '';
}

dateInput.addEventListener('change', () => {
  const d = dateInput.value;
  if (!d) return;
  loadSlotsFor(d);
});

// submit reservation
reserveForm.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const name = document.getElementById('name').value.trim();
  const contact = document.getElementById('contact').value.trim();
  const date = dateInput.value;
  const time = slotTimeInput.value;
  reserveMsg.textContent = 'Enviando...';
  try {
    const res = await fetch('/api/reservations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, contact, date, time })
    });
    const data = await res.json();
    if (!res.ok) {
      reserveMsg.innerHTML = `<span style="color:red">${data.error || 'Error'}</span>`;
      // recargar slots para actualizar disponibilidad
      loadSlotsFor(date);
      return;
    }
    // Mostrar logo y mensaje de éxito
    reserveMsg.innerHTML = `<div style="display:flex;align-items:center;gap:8px;"><img src="/images/logo.png" alt="Logo" class="res-logo-inline" /><span style="color:green">Reserva creada. ID: ${data.id}. Peluquero asignado: ${data.barber}</span></div>`;
    reserveForm.reset();
    formSection.style.display = 'none';
    loadSlotsFor(date);
  } catch (e) {
    reserveMsg.innerHTML = `<span style="color:red">Error de red</span>`;
  }
});

cancelReserveBtn.addEventListener('click', () => {
  formSection.style.display = 'none';
});