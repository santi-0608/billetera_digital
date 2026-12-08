from fastapi import APIRouter

from app.core.deps import AsociadoDep, CanalDep, DbDep
from app.modules.asistente import service
from app.modules.asistente.schemas import ConsultaIn, EstadoOut, RespuestaOut

router = APIRouter(prefix="/asistente", tags=["Asistente IA"])


@router.get("/estado", response_model=EstadoOut)
def estado(_user: AsociadoDep):
    return {"disponible": service.disponible()}


@router.post("/consultar", response_model=RespuestaOut)
def consultar(body: ConsultaIn, db: DbDep, user: AsociadoDep, canal: CanalDep):
    """RF-24/25: consulta en lenguaje natural a Gemini con el contexto autorizado del asociado."""
    return service.consultar(db, user, body, canal)
