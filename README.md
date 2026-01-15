# Aplicación de reservas - Peluquería

Aplicación sencilla para reservar citas en una peluquería con 4 peluqueros.

Características principales
- Horario:
  - Lunes a Viernes: 10:00–14:00 y 16:00–20:00
  - Sábados: 9:00–15:00
  - Domingos: cerrado
- Duración por defecto: 30 minutos (configurable)
- Máximo 4 reservas por franja (equivalente a 4 peluqueros)
- No permite reservar fechas pasadas (validación cliente y servidor)
- Admin: listar y cancelar reservas (protegido por autenticación básica)

Instalación y ejecución
1. Clona/copia los archivos en una carpeta.
2. Crea un fichero `.env` a partir de `.env.example` si quieres cambiar configuraciones.
3. Instala dependencias:
   ```bash
   npm install
   ```
4. Ejecuta el servidor:
   ```bash
   npm start
   ```
   Accede a `http://localhost:3000/`

Rutas principales
- Frontend público: `/`
- API slots: `GET /api/slots?date=YYYY-MM-DD`
- Crear reserva: `POST /api/reservations` con JSON { name, contact, date (YYYY-MM-DD), time (HH:mm) }
- Admin listar: `GET /api/admin/reservations` (auth)
- Admin borrar: `DELETE /api/admin/reservations/:id` (auth)

Credenciales admin por defecto (puedes cambiarlas en .env):
- usuario: `admin`
- contraseña: `adminpass`

Notas técnicas
- Base de datos SQLite en `./data/reservas.db`.
- Zona horaria por defecto: `Europe/Madrid` (configurable con `TIMEZONE`).
- Cambia `SLOT_MINUTES` y `MAX_PER_SLOT` en `.env` si quieres otro comportamiento.

Si quieres, adapto:
- Duración de citas (30/45/60).
- Nombres de peluqueros y visualización en frontend.
- Añadir confirmación por email/SMS.
- Autenticación de clientes.