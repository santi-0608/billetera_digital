# Billetera Digital - Backend (API)

FastAPI + SQLAlchemy 2 + MySQL. Monolito modular en capas: `router → service → (repository)`.
Documentación interactiva al ejecutar: http://localhost:8000/docs

## Módulos y requerimientos

| Módulo (`app/modules/`) | Requerimientos | Endpoints principales (`/api`) |
|---|---|---|
| `auth` | RF-04, RF-05, RF-27 | `POST /auth/register` · `/auth/login` · `/auth/refresh` · `/auth/logout` · `GET /auth/me` |
| `users` | RF-01, RF-02 | `GET /usuarios` · `PATCH /usuarios/{id}/rol` · `/estado` |
| `audit` | RF-06, RNF-009 | `GET /auditoria` (solo inserción; filtros usuario, operación, fechas) |
| `asociados` | RF-07, RF-08 | `GET/PATCH /perfil` · `GET /asociados` · `PUT /asociados/{id}/datos` · `POST /asociados/{id}/afiliar` |
| `cuentas` | RF-09, RF-10 | `GET/POST /cuentas` · `GET /cuentas/{id}/extracto` (RF-16) |
| `movimientos` | RF-11, RF-12, RF-13, RF-14, RF-15, RNF-006 | `GET/POST /movimientos` · `POST /transferencias/validar` · `POST /transferencias` |
| `solicitudes` | RF-17 a RF-21 | `POST /solicitudes` · `GET /solicitudes/mias` · `GET /solicitudes` · `PATCH /solicitudes/{id}/estado` · `/responsable` |
| `notificaciones` | RF-22, RF-23 | `GET /notificaciones` · `PATCH /notificaciones/{id}/leida` · `POST /notificaciones/leer-todas` |
| `indicadores` | RF-26 | `GET /indicadores` |
| `parametrizacion` | RF-03 | `/tipos-producto` · `/parametros` · `/estados-solicitud` |
| `asistente` | RF-24, RF-25, RS-03/04/05, RNF-010 | `POST /asistente/consultar` · `GET /asistente/estado` |

Los clientes envían `Authorization: Bearer <token>` y `X-Canal: web | movil`. Un rol que llama a algo que no le corresponde recibe **403** (RS-02).

## Puesta en marcha

```bash
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env               # edite DATABASE_URL, JWT_SECRET y GEMINI_API_KEY
```

### Base de datos (RS-07: solo por migraciones)

```bash
# Con MySQL ya creado:  CREATE DATABASE billetera CHARACTER SET utf8mb4;
alembic revision --autogenerate -m "esquema inicial"   # una sola vez; suba el archivo generado al repo
alembic upgrade head
python -m app.scripts.crear_admin --usuario admin --correo admin@billetera.co \
       --nombres Admin --apellidos Sistema --documento 100000001
```

Al arrancar, la API siembra (si faltan) los datos de parametrización: tipos de producto (cuenta de ahorros, bolsillo), límites (por transferencia y diario) y los 4 estados de solicitud.

### Ejecutar y probar

```bash
uvicorn app.main:app --reload      # http://localhost:8000/docs
pytest                             # SQLite en memoria; no necesita MySQL ni Gemini
```

### Recuperación de contraseña y bloqueo de acceso

El login bloquea cualquier usuario, incluido el administrador, después de 5 contraseñas incorrectas consecutivas. El bloqueo persiste hasta completar la recuperación; un cambio de contraseña válido reinicia el contador y desbloquea la cuenta.

La recuperación envía por correo un código de un solo uso, válido por 10 minutos. Se limita a 5 intentos de verificación y a un reenvío por minuto. Para habilitarla, configura en `backend/.env` `SMTP_HOST`, `SMTP_PORT` (587), `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL` y `SMTP_USE_TLS=true`. El usuario SMTP y el remitente dependen del proveedor de correo; no guardes estas credenciales en el repositorio. Configura y prueba SMTP antes de probar el bloqueo de la cuenta administradora.

Si el proveedor SMTP falla durante un envío, el backend registra el error y conserva una respuesta genérica para no revelar si un correo está registrado.

## Asistente de IA con Gemini (RF-24, RF-25)

1. Entre a https://aistudio.google.com/apikey con una cuenta de Google y cree una clave de API.
2. Ponga la clave en `backend/.env`: `GEMINI_API_KEY=su_clave` (y, si quiere, `GEMINI_MODEL`). **Nunca** en el frontend ni en el repositorio (RS-05).
3. Reinicie la API. `GET /api/asistente/estado` devuelve `{"disponible": true}` y la pantalla "Asistente IA" deja de mostrar el aviso.
4. En Render (despliegue) agregue `GEMINI_API_KEY` y `GEMINI_MODEL` como *Environment Variables* del servicio.

Cómo funciona: el frontend envía solo el mensaje y el historial reciente; **el backend** arma el contexto autorizado del asociado (saldos y movimientos recientes, gastos por categoría), llama a la API REST real de Gemini (`generateContent`, con la clave en la cabecera `x-goog-api-key`) y devuelve la respuesta con el aviso de información orientativa que agrega el servidor.

- RS-03: la IA es de solo lectura; el backend no le da ninguna herramienta ni acceso a escritura.
- RNF-010: no se envían nombre, documento, correo, teléfono, dirección ni números completos de cuenta.
- RNF-005(c): tiempo máximo de espera de 10 s (`GEMINI_TIMEOUT`); si Gemini tarda, el cliente recibe un 504 claro.
- Sin clave configurada responde 503 con un mensaje claro; no hay respuestas simuladas (RS-04).

## Decisiones a tener en cuenta

- Contraseñas con **scrypt** (librería estándar). Token JWT de 30 min renovable mientras haya actividad.
- El rol y el estado se leen de la BD en cada petición: un usuario desactivado pierde el acceso al instante.
- **Dinero:** `NUMERIC(14,2)` en pesos colombianos (COP) y restricción `saldo >= 0` en BD. Las transferencias bloquean las dos filas de saldo (en orden de id) y se confirman en una sola transacción (RNF-006).
- Una transferencia rechazada (saldo, cuenta inválida, límite) queda registrada con su motivo.
- La auditoría bloquea UPDATE/DELETE desde la aplicación; en producción tampoco dé esos permisos al usuario de MySQL de la API.
- "Movimientos del período" (indicadores) cuenta los abonos, cargos y ajustes registrados por el personal; las transferencias no se cuentan.
- Aprobar (estado aprobatorio) una solicitud de bloqueo bloquea la cuenta indicada.
- Los días de filtros, límites diarios e indicadores usan la hora local (`TZ_OFFSET_HORAS`, por defecto Colombia).
- Pendiente: bloqueo por intentos fallidos de login y despliegue (Render + MySQL externo).
