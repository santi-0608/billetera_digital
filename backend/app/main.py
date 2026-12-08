import logging
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.core.seed import sembrar
from app.modules.asistente.router import router as asistente_router
from app.modules.asociados.router import perfil_router
from app.modules.asociados.router import router as asociados_router
from app.modules.audit.router import router as audit_router
from app.modules.auth.router import router as auth_router
from app.modules.cuentas.router import router as cuentas_router
from app.modules.indicadores.router import router as indicadores_router
from app.modules.movimientos.router import router as movimientos_router
from app.modules.notificaciones.router import router as notificaciones_router
from app.modules.parametrizacion.router import router as parametrizacion_router
from app.modules.solicitudes.router import funcionarios_router
from app.modules.solicitudes.router import router as solicitudes_router
from app.modules.users.router import router as users_router

settings = get_settings()
log = logging.getLogger("billetera")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Datos iniciales de parametrización (idempotente). Requiere que las migraciones ya estén aplicadas.
    try:
        with SessionLocal() as db:
            sembrar(db)
    except Exception as exc:  # noqa: BLE001
        log.warning("No se pudieron sembrar los datos iniciales (¿falta 'alembic upgrade head'?): %s", exc)
    yield


app = FastAPI(
    title="Billetera Digital Ficticia - API",
    version="1.0.0",
    description="API central consumida por la web (React) y el móvil (React Native + Expo).",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

api = APIRouter(prefix="/api")
for r in (
    auth_router, users_router, audit_router, perfil_router, asociados_router, cuentas_router,
    movimientos_router, solicitudes_router, funcionarios_router, notificaciones_router,
    indicadores_router, parametrizacion_router, asistente_router,
):
    api.include_router(r)


@api.get("/health", tags=["Sistema"])
def health():
    return {"status": "ok"}


app.include_router(api)
