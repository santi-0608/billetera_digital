from fastapi import APIRouter, Query

from app.core.deps import AsociadoDep, CanalDep, CurrentUser, DbDep, FuncionarioDep, PersonalDep
from app.core.enums import TipoSolicitud
from app.modules.solicitudes import service
from app.modules.solicitudes.schemas import (
    AdjuntoIn, CambioEstadoIn, ReasignarIn, SolicitudIn, SolicitudList, SolicitudOut,
)

router = APIRouter(prefix="/solicitudes", tags=["Solicitudes"])
funcionarios_router = APIRouter(tags=["Solicitudes"])


@router.post("", response_model=SolicitudOut, status_code=201)
def radicar(body: SolicitudIn, db: DbDep, user: AsociadoDep, canal: CanalDep):
    """RF-17/18: radicar (con soportes simulados opcionales). RF-21: se asigna un responsable."""
    return service.radicar(db, user, body, canal)


@router.get("/mias", response_model=SolicitudList)
def mias(db: DbDep, user: AsociadoDep, estado_id: int | None = None):
    """RF-19: historial y estado de mis solicitudes."""
    return service.mias(db, user, estado_id)


@router.get("", response_model=SolicitudList)
def listar(
    db: DbDep, _f: FuncionarioDep, estado_id: int | None = None, tipo: TipoSolicitud | None = None,
    responsable_id: int | None = None, q: str | None = None,
    limit: int = Query(20, ge=1, le=100), offset: int = Query(0, ge=0),
):
    return service.listar(db, estado_id, tipo.value if tipo else None, responsable_id, q, limit, offset)


@router.get("/{solicitud_id}", response_model=SolicitudOut)
def detalle(solicitud_id: int, db: DbDep, user: CurrentUser):
    return service.obtener(db, user, solicitud_id)


@router.post("/{solicitud_id}/adjuntos", response_model=SolicitudOut, status_code=201)
def adjuntar(solicitud_id: int, body: AdjuntoIn, db: DbDep, user: AsociadoDep, canal: CanalDep):
    return service.adjuntar(db, user, solicitud_id, body.nombre, body.tamano_kb, canal)


@router.patch("/{solicitud_id}/estado", response_model=SolicitudOut)
def cambiar_estado(solicitud_id: int, body: CambioEstadoIn, db: DbDep, f: FuncionarioDep, canal: CanalDep):
    """RF-20: atender (aprobar/rechazar) cambiando el estado, con trazabilidad."""
    return service.cambiar_estado(db, f, solicitud_id, body.estado_id, body.comentario, canal)


@router.patch("/{solicitud_id}/responsable", response_model=SolicitudOut)
def reasignar(solicitud_id: int, body: ReasignarIn, db: DbDep, f: FuncionarioDep, canal: CanalDep):
    return service.reasignar(db, f, solicitud_id, body.responsable_id, canal)


@funcionarios_router.get("/funcionarios")
def funcionarios(db: DbDep, _p: PersonalDep):
    return service.funcionarios(db)
