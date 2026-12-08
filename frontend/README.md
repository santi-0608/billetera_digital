# Billetera Digital - Frontend (prototipo)

Prototipo de interfaces del Sistema de Billetera Digital Ficticia (Universidad Tecnológica de Pereira, Laboratorio de Software).
React 19 + Vite + Tailwind CSS 4 + React Router. Es responsive: se ve como web en PC y como app en celular.

## Ejecutar (frontend + backend)

El frontend consume la API del backend (`../backend`). Deben estar corriendo los dos:

```bash
# Terminal 1 - backend (http://localhost:8000)
cd backend && source .venv/bin/activate && uvicorn app.main:app --reload

# Terminal 2 - frontend (http://localhost:5173)
cd frontend && npm install && npm run dev
```

Si el backend corre en otra dirección, copie `.env.example` como `.env.local` y cambie `VITE_API_URL`.

## Pantallas conectadas a la API

Todas las pantallas usan la API real (no hay datos de ejemplo):

| Rol | Pantallas |
|---|---|
| Visitante | Iniciar sesión, Crear cuenta |
| Asociado | Inicio, Mis cuentas, Transferir (con confirmación y rechazo con motivo), Historial, Extracto, Solicitudes (con soportes simulados), Notificaciones, Mi perfil, Asistente IA (Gemini) |
| Funcionario | Indicadores, Asociados (listado y afiliación, con productos, historial y extracto), Gestión de solicitudes, Registrar movimiento |
| Administrador | Usuarios y roles, Catálogo de productos, Parametrización (límites y estados), Auditoría |

Cada función que llama a la API está en `src/api/servicios.ts` (tipos en `src/api/tipos.ts`).

## Estructura

```
src/
  api/       Cliente HTTP, sesión y llamadas a la API
  auth/      Protección de rutas por rol
  layouts/   Root, WebLayout (menú lateral + barra superior)
  pages/     Login, asociado/, funcionario/, admin/
  routes.ts  Rutas
```
