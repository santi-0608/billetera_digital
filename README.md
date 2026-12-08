# Billetera Digital Ficticia

Proyecto del Laboratorio de Software (UTP): web + API + asistente de IA.

```
billetera-digital/
  backend/    API FastAPI + MySQL + Gemini   (ver backend/README.md)
  frontend/   Web React + Vite + Tailwind    (ver frontend/README.md)
```

## Arranque rápido (dos terminales)

**1. Backend** (http://localhost:8000/docs)
```bash
cd backend
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env                                  # ponga DATABASE_URL, JWT_SECRET y GEMINI_API_KEY
alembic revision --autogenerate -m "esquema inicial"  # solo la primera vez; suba el archivo al repo
alembic upgrade head
python -m app.scripts.crear_admin --usuario admin --correo admin@billetera.co --nombres Admin --apellidos Sistema --documento 100000001
uvicorn app.main:app --reload
pytest                                                # recomendado: verifica todo el backend
```

**2. Frontend** (http://localhost:5173)
```bash
cd frontend
npm install
npm run dev
```

Flujo para probar: registrarse en `/registro` → entrar como admin y pasar a un usuario a *funcionario* →
el funcionario afilia al asociado (Asociados → Datos → Afiliar) y le registra un abono (Registrar movimiento) →
el asociado crea cuentas, transfiere, radica solicitudes y consulta al asistente.

## Gemini
Cree la clave en https://aistudio.google.com/apikey y póngala en `backend/.env` (`GEMINI_API_KEY`). Ver `backend/README.md`.
